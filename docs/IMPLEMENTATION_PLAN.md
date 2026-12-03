# MealPilot Implementation Plan

**Stack:** Framework7 v9 (iOS) + Vite + Cloudflare Workers + D1 + KV + IndexedDB
**Target:** Free tier, no credit card, multi-user, offline-first PWA

---

## Phase 1: Foundation (Week 1)

### 1.1 Auth & Multi-user
- [ ] **D1 schema:** `users` table (id, email, password_hash, username, avatar_url, created_at)
- [ ] **Auth endpoints:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`
- [ ] **JWT:** HS256, 15min access + 7d refresh (HttpOnly cookies)
- [ ] **KV revoke list:** `revoked:{jti}` TTL = token expiry
- [ ] **Rate limit:** KV sliding window `rl:{ip}:{minute}`
- [ ] **Middleware:** `auth.ts` verify JWT, attach `userId` to context

### 1.2 Meals CRUD + Images (KV)
- [ ] **D1 schema:** `meals` table (see Phase 2 for full schema)
- [ ] **Endpoints:** `GET/POST /api/meals`, `GET/PUT/DELETE /api/meals/:id`
- [ ] **Image upload:** `PUT /api/meals/:id/image` → KV (`meal:{id}:img` JSON with thumb+full base64)
- [ ] **Image serve:** `GET /api/meals/:id/image?size=thumb|full`
- [ ] **Client:** Resize (200² thumb, 800² full) → WebP q=0.55 → base64 → upload

### 1.3 Day View & Navigation
- [ ] **Framework7 tabs:** Home (day), Calendar, Stats, Profile
- [ ] **Day picker:** Collapsible 7-day grid (Thứ 2–Chủ Nhật), 390px no overflow
- [ ] **Meal list:** MediaList with thumbnail, title, kcal, time, tags
- [ ] **Bottom tabbar:** 92px safe-area padding

### 1.4 Offline-First (IndexedDB + Background Sync)
- [ ] **IDB schema:** `meals`, `images`, `syncQueue` stores
- [ ] **Optimistic UI:** Instant add/edit/delete → queue to `syncQueue`
- [ ] **Service Worker:** `sync` event → flush queue → update local
- [ ] **Conflict resolution:** Server wins, merge strategy (last-write-wins + vector clock)

---

## Phase 2: Rich Meal Content (Week 2) ⭐ NEW

### 2.1 Extended Meal Schema
```sql
-- D1 meals table (extended)
CREATE TABLE meals (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT NOT NULL,
  kcal INTEGER,
  protein REAL, carb REAL, fat REAL,      -- macros (optional)
  tags TEXT,                               -- JSON array
  date TEXT NOT NULL,                      -- ISO8601 date
  meal_time TEXT,                          -- 'breakfast'|'lunch'|'dinner'|'snack'
  notes TEXT,                              -- cooking instructions (markdown)
  video_url TEXT,                          -- social media link
  video_provider TEXT,                     -- 'youtube'|'tiktok'|'instagram'|'facebook'
  video_id TEXT,                           -- extracted video ID
  has_image INTEGER DEFAULT 0,
  is_public INTEGER DEFAULT 0,             -- for sharing
  created_at TEXT DEFAULT (datetime('now')),
  updated_at TEXT DEFAULT (datetime('now')),
  synced_at TEXT
);
CREATE INDEX idx_meals_user_date ON meals(user_id, date DESC);
CREATE INDEX idx_meals_public ON meals(is_public) WHERE is_public = 1;
```

### 2.2 Cooking Instructions (Notes)
- [ ] **Field:** `notes` (markdown) — store recipe steps, ingredients, tips
- [ ] **Editor:** Simple textarea with markdown toolbar (bold, list, checkbox)
- [ ] **Viewer:** Render markdown → Framework7 card with sections:
  - **Ingredients** (checkbox list for shopping)
  - **Steps** (numbered, with timers)
  - **Tips/Notes**

### 2.3 Social Video Links
- [ ] **Supported platforms:**
  | Platform | URL Patterns | Embed Support |
  |---|---|---|
  | YouTube | `youtube.com/watch?v=`, `youtu.be/` | ✅ iframe |
  | TikTok | `tiktok.com/@user/video/` | ✅ iframe |
  | Instagram Reels | `instagram.com/reel/` | ✅ iframe |
  | Facebook | `facebook.com/watch/`, `fb.watch/` | ✅ iframe |
  | CapCut | `capcut.com/template/` | ⚠️ limited |

- [ ] **Link parser:** Extract `video_id` + `provider` from URL on save
- [ ] **Validation:** HEAD request to confirm public (no login wall)
- [ ] **Storage:** `video_url`, `video_provider`, `video_id` in D1

### 2.4 In-App Modal Video Player ⭐
- [ ] **Component:** `VideoModal.tsx` (Framework7 Popup/Sheet)
- [ ] **Player strategy by provider:**

  ```typescript
  // YouTube: iframe with enablejsapi=1
  <iframe src={`https://www.youtube.com/embed/${videoId}?enablejsapi=1&origin=${location.origin}&playsinline=1`} />

  // TikTok: embed iframe
  <iframe src={`https://www.tiktok.com/embed/v2/${videoId}`} />

  // Instagram: embed.js + blockquote → iframe
  <blockquote class="instagram-media" data-instgrm-permalink={url}></blockquote>
  <script async src="//www.instagram.com/embed.js"></script>

  // Facebook: embed plugin
  <div class="fb-video" data-href={url} data-width="100%" data-show-text="false"></div>
  ```

- [ ] **Unified API:** `playVideo(provider, videoId)` → returns embed HTML
- [ ] **Modal features:**
  - Fullscreen toggle
  - PiP (Picture-in-Picture) button
  - Close on backdrop click / swipe down (iOS)
  - Auto-pause on close
  - Remember position (sessionStorage)

### 2.5 Meal Detail Screen (Extended)
```
┌─────────────────────────────────┐
│  [Back]  Meal Name        [⋮]  │
├─────────────────────────────────┤
│  📷 Full-size image (KV)        │
│  450 kcal  •  30P 40C 20F      │
│  🏷️ #healthy #mealprep          │
├─────────────────────────────────┤
│  📝 Cooking Instructions        │
│  ┌───────────────────────────┐  │
│  │ Ingredients (checkboxes)  │  │
│  │  ☐ 200g chicken breast    │  │
│  │  ☐ 100g rice              │  │
│  │ Steps                     │  │
│  │  1. Cook rice (15min) ⏱️  │  │
│  │  2. Grill chicken...      │  │
│  └───────────────────────────┘  │
├─────────────────────────────────┤
│  ▶️  Watch Tutorial (YouTube)    │  ← Tap opens VideoModal
│  🔗  https://youtu.be/abc123    │
├─────────────────────────────────┤
│  [Edit]  [Delete]  [Share]      │
└─────────────────────────────────┘
```

---

## Phase 3: Analytics & Insights (Week 3)

### 3.1 Dashboard Charts (Chart.js + Framework7)
- [ ] **Daily kcal trend** (7/30/90 days)
- [ ] **Macro pie** (protein/carb/fat %)
- [ ] **Meal time heatmap** (hour vs day)
- [ ] **Tag frequency** (top 10 foods)
- [ ] **Streak calendar** (GitHub-style)

### 3.2 Smart Features
- [ ] **Workers AI:** Llama 3.2 Vision → analyze meal photo → suggest kcal/macros/tags
- [ ] **Time-based suggestions:** "Usually eat at 12:30" → push at 12:00
- [ ] **Barcode scanner:** QuaggaJS → OpenFoodFacts → auto-fill

---

## Phase 4: Social & Sharing (Week 4)

### 4.1 Public Profiles & Sharing
- [ ] **Public profile:** `/u/:username` (meals where `is_public=1`)
- [ ] **Share meal:** Generate OG image (KV canvas) + meta tags
- [ ] **Follow system:** `follows` table, feed query
- [ ] **Comments:** `comments` table + KV pub/sub for real-time

### 4.2 Export/Backup
- [ ] **JSON export:** All meals + images (base64) + metadata
- [ ] **CSV export:** For spreadsheet analysis
- [ ] **Import:** Validate → bulk insert D1 + KV

---

## Phase 5: Advanced (Week 5-6)

### 5.1 Groups & Meal Planning
- [ ] **Groups:** `groups`, `group_members`, `group_meals`
- [ ] **Weekly planner:** Drag-drop meals to calendar
- [ ] **Shopping list:** Aggregate ingredients → checkboxes

### 5.2 Health Tracking
- [ ] **Weight log:** `weight_log` table + trend chart
- [ ] **Water tracker:** Simple counter + reminders
- [ ] **Nutrition goals:** Daily targets + progress rings

### 5.3 Notifications & Automation
- [ ] **Web Push:** VAPID keys → Workers → Service Worker
- [ ] **Cron jobs:** Daily summary, weekly report, cleanup, streak check
- [ ] **iOS Shortcuts:** Webhook → quick log meal

---

## Technical Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                    Framework7 PWA (Client)                  │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌────────────────┐  │
│  │ Day View │ │ Meal Dtl │ │ Analytics│ │ Video Modal    │  │
│  └──────────┘ └──────────┘ └──────────┘ └────────────────┘  │
│  ┌────────────────────────────────────────────────────────┐  │
│  │ IndexedDB (offline) + Service Worker (sync + push)     │  │
│  └────────────────────────────────────────────────────────┘  │
└──────────────────────────┬──────────────────────────────────┘
                           │ HTTPS / WebSocket
┌──────────────────────────▼──────────────────────────────────┐
│                  Cloudflare Workers (Edge)                   │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐ ┌─────────┐           │
│  │ Auth    │ │ Meals   │ │ Images  │ │ Video   │           │
│  │ /auth/* │ │ /meals* │ │ /image* │ │ /video* │           │
│  └─────────┘ └─────────┘ └─────────┘ └─────────┘           │
│  ┌─────────┐ ┌─────────┐ ┌─────────┐                       │
│  │ Cron    │ │ AI      │ │ Push    │                       │
│  │ Triggers│ │ Vision  │ │ Webhook │                       │
│  └─────────┘ └─────────┘ └─────────┘                       │
└──────────────────────────┬──────────────────────────────────┘
                           │ Bindings
        ┌──────────────────┼──────────────────┐
        ▼                  ▼                  ▼
   ┌─────────┐        ┌─────────┐        ┌─────────┐
   │   D1    │        │   KV    │        │  R2*    │
   │ (SQL)   │        │ (Images)│        │ (Future)│
   └─────────┘        └─────────┘        └─────────┘
```

*R2 only when free tier exceeded + card added

---

## File Structure

```
/workers/
  wrangler.toml
  src/
    index.ts                    # Hono router
    middleware/
      auth.ts                   # JWT verify
      rateLimit.ts              # KV sliding window
    routes/
      auth.ts                   # register/login/refresh/logout
      meals.ts                  # CRUD + image + video
      video.ts                  # embed helper, oembed proxy
      analytics.ts              # aggregated queries
      social.ts                 # profile, follow, share
      webhooks.ts               # shortcuts, push
    utils/
      jwt.ts                    # sign/verify
      video.ts                  # parse/embed helpers
      markdown.ts               # render notes
    db/
      schema.sql                # D1 migrations
      queries.ts                # prepared statements

/client/
  src/
    app.ts                      # Framework7 init
    store/
      auth.ts                   # Pinia: user, tokens
      meals.ts                  # Pinia: meals, sync queue
      ui.ts                     # modals, toasts
    features/
      auth/
        LoginPage.tsx
        RegisterPage.tsx
      meals/
        DayView.tsx             # Tab 1: day picker + list
        MealDetailPage.tsx      # Detail with notes + video
        MealForm.tsx            # Add/edit with image/video
        MealImage.tsx           # KV thumb/full display
        VideoModal.tsx          # In-app player
        useImageUpload.ts       # resize + upload hook
        useVideoParser.ts       # extract ID from URL
      analytics/
        ChartsPage.tsx
        useAnalytics.ts
      social/
        ProfilePage.tsx
        ShareSheet.tsx
      settings/
        SettingsPage.tsx
    components/
      MarkdownRenderer.tsx      # notes display
      VideoEmbed.tsx            # provider-specific iframe
      MealCard.tsx              # list item
    services/
      idb.ts                    # IndexedDB wrapper
      sync.ts                   # background sync queue
      push.ts                   # Web Push registration
    styles/
      app-ios.css               # Framework7 iOS theme
```

---

## Video Implementation Details

### URL Parsing (client + server)
```typescript
// utils/video.ts
export function parseVideoUrl(url: string): { provider: string; id: string } | null {
  const patterns = {
    youtube: [
      /youtube\.com\/watch\?v=([^&]+)/,
      /youtu\.be\/([^?]+)/,
      /youtube\.com\/shorts\/([^?]+)/,
    ],
    tiktok: [
      /tiktok\.com\/@[\w.-]+\/video\/(\d+)/,
      /vm\.tiktok\.com\/([^?]+)/,
    ],
    instagram: [
      /instagram\.com\/reel\/([^/?]+)/,
      /instagram\.com\/p\/([^/?]+)/,
    ],
    facebook: [
      /facebook\.com\/watch\/\?v=(\d+)/,
      /fb\.watch\/([^/?]+)/,
    ],
  };

  for (const [provider, regexes] of Object.entries(patterns)) {
    for (const re of regexes) {
      const match = url.match(re);
      if (match) return { provider, id: match[1] };
    }
  }
  return null;
}
```

### Embed Rendering
```tsx
// components/VideoEmbed.tsx
export function VideoEmbed({ provider, videoId, width = '100%', aspectRatio = 16/9 }) {
  const src = useMemo(() => {
    switch (provider) {
      case 'youtube':
        return `https://www.youtube.com/embed/${videoId}?enablejsapi=1&playsinline=1&rel=0`;
      case 'tiktok':
        return `https://www.tiktok.com/embed/v2/${videoId}`;
      case 'instagram':
        return `https://www.instagram.com/reel/${videoId}/embed/`;
      case 'facebook':
        return `https://www.facebook.com/plugins/video.php?href=${encodeURIComponent(`https://www.facebook.com/watch/?v=${videoId}`)}&show_text=0`;
      default:
        return null;
    }
  }, [provider, videoId]);

  if (!src) return null;

  return (
    <div style={{ width, aspectRatio, borderRadius: 12, overflow: 'hidden' }}>
      <iframe
        src={src}
        frameBorder={0}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        allowFullScreen
        style={{ width: '100%', height: '100%', border: 0 }}
      />
    </div>
  );
}
```

### VideoModal (Framework7 Sheet)
```tsx
// features/meals/VideoModal.tsx
import { Sheet, Toolbar, Icon } from 'framework7-react';
import { VideoEmbed } from '@/components/VideoEmbed';

export function VideoModal({ provider, videoId, url, onClose }) {
  const [isOpen, setIsOpen] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const handleEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, []);

  const close = () => {
    setIsOpen(false);
    onClose?.();
  };

  const toggleFullscreen = async () => {
    const el = document.querySelector('.video-modal-content');
    if (!el) return;
    if (!document.fullscreenElement) {
      await el.requestFullscreen();
      setIsFullscreen(true);
    } else {
      await document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const enterPiP = async () => {
    const video = document.querySelector('.video-modal-content iframe') as HTMLIFrameElement;
    if (video && document.pictureInPictureEnabled) {
      try {
        await video.requestPictureInPicture();
      } catch (e) {
        console.warn('PiP failed', e);
      }
    }
  };

  if (!isOpen) return null;

  return (
    <Sheet
      opened={true}
      onSheetClose={close}
      backdrop={true}
      closeByBackdropClick={true}
      swipeToClose={true}
      push={false}
      className="video-modal"
    >
      <Toolbar className="video-modal-toolbar">
        <div className="left" />
        <div className="center">Video Tutorial</div>
        <div className="right">
          <Icon icon="pip_fill" className="button" onClick={enterPiP} title="Picture in Picture" />
          <Icon icon={isFullscreen ? 'arrows_collapse' : 'arrows_expand'} className="button" onClick={toggleFullscreen} />
          <Icon icon="xmark" className="button" onClick={close} />
        </div>
      </Toolbar>
      <div className="video-modal-content" style={{ aspectRatio: 16/9 }}>
        <VideoEmbed provider={provider} videoId={videoId} />
      </div>
      <div className="video-modal-footer" style={{ padding: 12 }}>
        <a href={url} target="_blank" rel="noopener noreferrer" className="link">
          Open in {provider.charAt(0).toUpperCase() + provider.slice(1)} →
        </a>
      </div>
    </Sheet>
  );
}
```

---

## KV Image Storage Format

```json
// Key: meal:{mealId}:img
// TTL: 90 days (7,776,000 seconds)
{
  "thumb": "data:image/webp;base64,UklGR...",
  "full": "data:image/webp;base64,UklGR...",
  "mime": "image/webp",
  "width": 800,
  "height": 800,
  "size": 72451,
  "uploadedAt": 1733227200000
}
```

---

## API Endpoints Summary

| Method | Path | Description |
|---|---|---|
| POST | /api/auth/register | Register user |
| POST | /api/auth/login | Login → set cookies |
| POST | /api/auth/refresh | Refresh access token |
| POST | /api/auth/logout | Revoke refresh token |
| GET | /api/meals | List meals (query: date, user) |
| POST | /api/meals | Create meal |
| GET | /api/meals/:id | Get meal detail |
| PUT | /api/meals/:id | Update meal |
| DELETE | /api/meals/:id | Delete meal |
| PUT | /api/meals/:id/image | Upload image (JSON base64) |
| GET | /api/meals/:id/image | Serve image (query: size=thumb\|full) |
| GET | /api/video/embed | Get embed HTML (query: url) |
| GET | /api/video/oembed | oEmbed proxy (no-cors) |
| GET | /api/analytics/summary | Daily/weekly stats |
| GET | /api/analytics/charts | Chart data |
| GET | /api/users/:username | Public profile |
| POST | /api/meals/:id/share | Generate share card |

---

## Free Tier Budget Tracking

| Resource | Limit | Phase 1-2 Usage | Headroom |
|---|---|---|---|
| Workers req/day | 100,000 | ~5,000 | 95% |
| KV reads/day | 100,000 | ~10,000 | 90% |
| KV writes/day | 1,000 | ~200 | 80% |
| KV storage | 1 GB | ~50 MB | 95% |
| D1 rows read/day | 5,000,000 | ~50,000 | 99% |
| D1 rows write/day | 100,000 | ~1,000 | 99% |
| D1 storage | 5 GB | ~10 MB | 99.8% |
| Cron triggers/day | 100 | 4 | 96% |

---

## Next Actions

1. **Start Phase 1.1:** Scaffold Workers project with Hono + D1 + KV bindings
2. **Run migrations:** Apply `schema.sql` to D1
3. **Implement auth endpoints** + JWT middleware
4. **Build client auth flow** (login/register pages, token storage)
5. **Add meals CRUD** with KV image upload
6. **Phase 2:** Extend schema → notes + video fields → VideoModal

---

**Estimated effort:** 4-6 weeks part-time for full feature set
**Priority order:** Auth → Meals + Images → Day View → Offline → Notes → Video → Analytics → Social