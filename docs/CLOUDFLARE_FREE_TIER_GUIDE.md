# Cloudflare Free Tier: Hạ Tầng Zero-Cost cho Developer

> **Tóm tắt:** Xây dựng full-stack app (API + DB + Cache + Storage + AI + Cron) hoàn toàn **miễn phí**, **không cần thẻ tín dụng**, chạy trên **edge network 300+ location** của Cloudflare.

---

## 🎯 Tại sao chọn Cloudflare Free Tier?

| Ưu điểm | Chi tiết |
|---|---|
| **$0 thực sự** | Không trial, không giới hạn thời gian, không bắt thẻ |
| **Global edge** | Code chạy gần user nhất (Đà Nẵng → Singapore/HK edge) |
| **Serverless gốc** | Không quản lý server, auto-scale từ 0 đến triệu request |
| **Integrated stack** | Workers + D1 + KV + R2 + AI + Queues + Cron = all-in-one |
| **Developer experience** | `wrangler` CLI, TypeScript first, local dev với `wrangler dev` |
| **Vendor lock-in thấp** | Workers = WinterCG standard, D1 = SQLite, KV = Redis-like |

---

## 📦 Các Sản Phẩm Free Tier (No Credit Card)

### 1. **Cloudflare Workers** — Compute Edge
| Quota | Free Limit |
|---|---|
| Requests/day | 100,000 |
| CPU time/request | 10 ms (Bundled) / 50 ms (Unbound - paid) |
| Scripts | 30 scripts |
| KV/D1/R2 bindings | Unlimited |
| Cron Triggers | 100/day |
| WebSocket | 1000 concurrent connections |

**Use case:** API backend, webhook handler, edge middleware, SSR, GraphQL gateway.

---

### 2. **D1 (SQLite)** — Database
| Quota | Free Limit |
|---|---|
| Databases | 10 |
| Storage/database | 5 GB |
| Rows read/day | 5,000,000 |
| Rows written/day | 100,000 |
| Export/Import | Unlimited |

**Đặc điểm:** SQLite trên edge, ACID, hỗ trợ `json_each`, `vector` extension (coming), HTTP API.

**Use case:** User data, content, analytics, relational queries, migrations.

---

### 3. **Workers KV** — Key-Value Store
| Quota | Free Limit |
|---|---|
| Namespaces | 20 |
| Storage total | 1 GB |
| Reads/day | 100,000 |
| Writes/day | 1,000 |
| Key size | 25 MB |
| TTL / Expiration | Supported |

**Đặc điểm:** Eventually consistent (replication ~60s), read-heavy workload, edge-cached.

**Use case:** Session, cache, rate limit, config, small blobs (thumbnails), feature flags.

---

### 4. **R2 (S3-compatible)** — Object Storage
| Quota | Free Limit |
|---|---|
| Storage | 10 GB |
| Class A ops (write/list) | 1,000,000/month |
| Class B ops (read) | 10,000,000/month |
| Egress | **Free** (không tính bandwidth out) |

⚠️ **Yêu cầu:** Phải thêm **payment method** (thẻ) để kích hoạt — *free tier vẫn $0 nhưng cần verify*.

**Use case:** User uploads, large assets, backups, media, logs.

---

### 5. **Workers AI** — ML Inference
| Model | Free Limit (req/day) |
|---|---|
| Llama 3.2 1B/3B | 10,000 |
| Llama 3.1 8B | 1,000 |
| Whisper (STT) | 1,000 |
| BGE embeddings | 10,000 |
| Stable Diffusion | 100 |

**Use case:** Text gen, classification, embeddings, transcription, image gen — chạy trên GPU edge.

---

### 6. **Queues** — Message Queue
| Quota | Free Limit |
|---|---|
| Queues | 10 |
| Messages/day | 1,000,000 |
| Retention | 4 days |
| Batch/Dead letter | Supported |

**Use case:** Background jobs, webhook retry, email queue, analytics pipeline.

---

### 7. **Cron Triggers** — Scheduled Jobs
| Quota | Free Limit |
|---|---|
| Triggers | 100/day |
| Schedule | Standard cron (5 fields) |
| Timezone | UTC |

**Use case:** Daily cleanup, report generation, sync, notifications.

---

### 8. **Pages** — Static/SSR Hosting
| Quota | Free Limit |
|---|---|
| Projects | Unlimited |
| Builds/month | 500 |
| Requests/month | Unlimited |
| Bandwidth | Unlimited |
| Custom domains | Unlimited |
| Preview deployments | Unlimited |

**Use case:** Frontend hosting (React, Vue, Svelte, Astro, Next.js), static sites.

---

### 9. **Vectorize** — Vector Database
| Quota | Free Limit |
|---|---|
| Indexes | 5 |
| Dimensions | ≤ 1536 |
| Vectors | 200,000 |
| Queries/month | 1,000,000 |

**Use case:** Semantic search, RAG, recommendations, similarity.

---

### 10. **Hyperdrive** — Database Acceleration
| Quota | Free Limit |
|---|---|
| Connections | 10 |
| Pooled connections | Unlimited |

**Use case:** Kết nối Postgres/MySQL existing → pool qua edge.

---

## 🏗️ Kiến Trúc Tham Khảo (Reference Architectures)

### A. **Full-Stack App (API + DB + Auth + Cache)**
```mermaid
flowchart LR
    FE[Frontend (Pages)] --> API[Cloudflare Workers API]
    API --> D1[(D1 SQLite)]
    API --> KV[(KV: Session/Cache)]
    API --> AI[Workers AI]
    API --> Cron[Cron Triggers]
    
    style FE fill:#e1f5fe
    style API fill:#fff3e0
    style D1 fill:#e8f5e9
    style KV fill:#fce4ec
    style AI fill:#f3e5f5
    style Cron fill:#fff8e1
```
**Dự án phù hợp:** SaaS, dashboard, CMS, e-commerce admin, internal tools.

---

### B. **Real-time / WebSocket App**
```mermaid
flowchart LR
    Client[Client] <-- WebSocket --> DO[Durable Objects]
    DO --> KV[(KV: Presence)]
    DO --> D1[(D1: History)]
    
    style Client fill:#e1f5fe
    style DO fill:#fff3e0
    style KV fill:#fce4ec
    style D1 fill:#e8f5e9
```
**Durable Objects** (free: 1M requests/day): WebSocket server, collaborative editing, game state, chat.

**Dự án phù hợp:** Chat, live dashboard, multiplayer game, collaborative editor.

---

### C. **AI-Powered App (RAG / Vision / Voice)**
```mermaid
flowchart LR
    Upload[Upload] --> Vision[Workers AI Vision]
    Vision --> Embed[Embeddings]
    Embed --> Vec[(Vectorize)]
    Vec --> Query[Query]
    Query --> LLM[LLM]
    LLM --> Response[Response]
    
    Vision --> KV[(KV Cache)]
    Embed --> D1[(D1 Metadata)]
    
    style Upload fill:#e1f5fe
    style Vision fill:#f3e5f5
    style Embed fill:#f3e5f5
    style Vec fill:#e8f5e9
    style LLM fill:#f3e5f5
    style KV fill:#fce4ec
    style D1 fill:#e8f5e9
```
**Dự án phù hợp:** Document Q&A, image classification, voice memo transcribe, content moderation.

---

### D. **Event-Driven / Webhook Processor**
```mermaid
flowchart LR
    Webhook[Webhook] --> Worker[Workers]
    Worker --> Queue[Queues]
    Queue --> Consumer[Consumer (Batch)]
    Consumer --> D1[(D1)]
    Consumer --> KV[(KV)]
    Consumer --> R2[(R2)]
    Consumer --> Notify[Notify]
    
    style Webhook fill:#e1f5fe
    style Worker fill:#fff3e0
    style Queue fill:#fff8e1
    style Consumer fill:#fff3e0
    style D1 fill:#e8f5e9
    style KV fill:#fce4ec
    style R2 fill:#e8f5e9
```
**Dự án phù hợp:** Stripe/GitHub/Slack webhook handler, analytics ingestion, email pipeline.

---

### E. **Static Site + Dynamic API (Jamstack)**
```mermaid
flowchart LR
    Pages[Pages Frontend] --> API[Workers API Dynamic]
    API --> D1[(D1)]
    API --> KV[(KV)]
    API --> R2[(R2)]
    
    Pages -.->|Build-time| AI[Workers AI]
    AI -.->|Generate| Static[Static JSON]
    
    style Pages fill:#e1f5fe
    style API fill:#fff3e0
    style D1 fill:#e8f5e9
    style KV fill:#fce4ec
    style R2 fill:#e8f5e9
    style AI fill:#f3e5f5
    style Static fill:#e8f5e9
```
**Dự án phù hợp:** Blog, documentation, portfolio, marketing site với dynamic features.

---

### F. **Image/Media Processing Pipeline**
```mermaid
flowchart LR
    Client[Client] --> Presigned[Presigned URL]
    Presigned --> R2_Upload[(R2 Upload)]
    R2_Upload --> Queue[Queues]
    Queue --> Transform[Workers AI Transform]
    Transform --> R2_Variants[(R2 Variants)]
    R2_Variants --> CDN[CDN]
    
    style Client fill:#e1f5fe
    style Presigned fill:#fff3e0
    style R2_Upload fill:#e8f5e9
    style Queue fill:#fff8e1
    style Transform fill:#f3e5f5
    style R2_Variants fill:#e8f5e9
    style CDN fill:#e1f5fe
```
**Dự án phù hợp:** Photo app, user-generated content, thumbnail generation, format conversion.

---

## 💡 Ví Dụ Dự Án Cụ Thể (Có Thể Build Ngay)

### 1. **Personal Finance Tracker**
- **Stack:** Pages (React) + Workers API + D1 (transactions, budgets) + KV (session, cache)
- **Features:** Expense/income, categories, monthly reports, CSV import, PWA offline
- **Free tier fit:** ✅ 100% free, no card

### 2. **Habit Tracker / Streak App**
- **Stack:** Workers + D1 + KV + Cron
- **Features:** Daily habits, streak calendar, reminders (Push API), export data
- **Free tier fit:** ✅ Cron daily check, KV streak cache

### 3. **Recipe / Meal Planner** (MealPilot style)
- **Stack:** Pages + Workers + D1 + KV (images) + AI (vision)
- **Features:** Meals, photos, cooking steps, video links, nutrition, shopping list
- **Free tier fit:** ✅ KV cho ảnh thumbnail, AI nhận diện món ăn

### 4. **URL Shortener / Link Bio**
- **Stack:** Workers + KV + D1 (analytics)
- **Features:** Short links, custom slugs, click analytics, QR codes, link-in-bio page
- **Free tier fit:** ✅ KV read-heavy, 100k reads/day đủ lớn

### 5. **Documentation / Knowledge Base**
- **Stack:** Pages (Astro/Next) + Workers (search) + Vectorize + D1
- **Features:** MDX content, full-text + semantic search, versioning, analytics
- **Free tier fit:** ✅ Vectorize 200k vectors, AI embeddings free

### 6. **Event RSVP / Check-in System**
- **Stack:** Workers + D1 + KV + Queues + Email (Resend/SendGrid free tier)
- **Features:** Event page, RSVP form, QR check-in, waitlist, reminders
- **Free tier fit:** ✅ Queue cho email, Cron nhắc lịch

### 7. **Image Gallery / Portfolio**
- **Stack:** Pages + R2* + Workers AI (thumbnails) + KV (metadata)
- **Features:** Upload, auto-thumbnail, tags, EXIF, public/private, share links
- **Free tier fit:** ⚠️ Cần card cho R2, hoặc dùng KV base64 cho ảnh nhỏ

### 8. **Chat / Support Widget**
- **Stack:** Workers + Durable Objects + KV + D1
- **Features:** Real-time chat, agent dashboard, history, canned responses
- **Free tier fit:** ✅ Durable Objects 1M req/day

### 9. **Form Backend / Survey Tool**
- **Stack:** Workers + D1 + KV + Queues → Email/Slack/Sheets
- **Features:** Form builder, validation, file upload, webhook, analytics
- **Free tier fit:** ✅ Queue xử lý submission async

### 10. **IoT / Sensor Data Logger**
- **Stack:** Workers + D1 + KV + Cron + Queues
- **Features:** Device auth, time-series data, alerts, dashboard, retention policy
- **Free tier fit:** ✅ D1 5M reads/day, Cron cleanup old data

---

## 📊 So Sánh Free Tier: Cloudflare vs Đối Thủ

| Feature | Cloudflare | Vercel | Netlify | AWS (Free Tier) | Fly.io |
|---|---|---|---|---|---|
| **Compute** | 100k req/day | 100 GB-hours | 125k invocations | 1M Lambda (12 tháng) | 3 shared VMs |
| **Database** | D1 (5 GB SQLite) | ❌ | ❌ | RDS (750h t2.micro) | Postgres (1 GB) |
| **KV/Cache** | 1 GB / 100k reads | Edge Config (8 KB) | Edge Functions | ElastiCache (t2.micro) | ❌ |
| **Object Storage** | R2 (10 GB)* | Blob (1 GB) | ❌ | S3 (5 GB) | ❌ |
| **AI/ML** | Workers AI (GPU) | ❌ | ❌ | Bedrock (trial) | ❌ |
| **Queues** | 1M msg/day | ❌ | ❌ | SQS (1M) | ❌ |
| **Cron** | 100/day | Cron Jobs | Scheduled Functions | EventBridge | ❌ |
| **Bandwidth** | Unlimited | 100 GB | 100 GB | 15 GB | 160 GB |
| **Custom Domain** | Unlimited | Unlimited | Unlimited | ✅ | ✅ |
| **Credit Card** | ❌ (Trừ R2) | ❌ | ❌ | ✅ | ✅ |

*R2 cần payment method để kích hoạt.

---

## 🚀 Getting Started (5 phút)

```bash
# 1. Cài Wrangler
npm install -g wrangler

# 2. Login (mở browser, không cần thẻ)
wrangler login

# 3. Tạo project Workers
wrangler init my-app --type=worker

# 4. Tạo D1 database
wrangler d1 create my-db

# 5. Tạo KV namespace
wrangler kv namespace create MY_KV

# 6. Config wrangler.toml
# name = "my-app"
# main = "src/index.ts"
# compatibility_date = "2024-01-01"
#
# [[d1_databases]]
# binding = "DB"
# database_name = "my-db"
# database_id = "<id-from-step-4>"
#
# [[kv_namespaces]]
# binding = "MY_KV"
# id = "<id-from-step-5>"

# 7. Local dev
wrangler dev

# 8. Deploy
wrangler deploy
```

---

## ⚠️ Lưu Ý & Best Practices

### Giới hạn cần theo dõi
| Metric | Cảnh báo ở | Hành động |
|---|---|---|
| KV writes/day | 800/1000 | Batch writes, reduce frequency |
| KV storage | 800 MB/1 GB | TTL cleanup, compress values |
| D1 rows write | 80k/100k | Batch inserts, avoid logging every req |
| Workers CPU | 8ms/10ms | Optimize, move heavy work to Queue/AI |
| R2 Class A ops | 800k/1M | Batch uploads, use presigned URLs |

### Patterns tối ưu free tier
1. **Read-heavy → KV** (cache, session, config)
2. **Write-heavy → D1** (batch, transactions)
3. **Large blobs → R2** (presigned URL, client direct upload)
4. **Background work → Queues + Cron** (offload main request)
5. **AI inference → Workers AI** (cache embeddings in KV/Vectorize)
6. **Static assets → Pages** (unlimited bandwidth)

### Anti-patterns (tránh)
- ❌ Lưu file lớn (>1MB) vào KV
- ❌ Ghi KV trên mọi request (rate limit 1k/day)
- ❌ D1 full-table scan (không index)
- ❌ Workers gọi Workers lồng nhau (CPU nhân đôi)
- ❌ Không set TTL cho KV (storage leak)

---

## 📚 Tài Nguyên Học Thêm

| Resource | Link |
|---|---|
| **Workers Docs** | https://developers.cloudflare.com/workers/ |
| **D1 Docs** | https://developers.cloudflare.com/d1/ |
| **KV Docs** | https://developers.cloudflare.com/kv/ |
| **Workers AI Docs** | https://developers.cloudflare.com/workers-ai/ |
| **Queues Docs** | https://developers.cloudflare.com/queues/ |
| **Wrangler CLI** | https://developers.cloudflare.com/workers/wrangler/ |
| **Examples Repo** | https://github.com/cloudflare/workers-sdk/tree/main/templates |
| **Discord Community** | https://discord.gg/cloudflaredev |
| **Pricing Calculator** | https://www.cloudflare.com/plans/developer-platform/ |

---

## 🎓 Kết Luận

**Cloudflare Free Tier** là **hạ tầng serverless toàn diện nhất** cho developer independent:
- **Zero cost** để bắt đầu, scale to millions
- **Integrated stack** giảm complexity (không cần stitch 5 services)
- **Edge-first** = low latency global
- **Standards-based** = dễ migrate nếu cần

**Phù hợp nhất cho:**
- Side projects, MVP, SaaS early stage
- Internal tools, dashboards, admin panels
- AI-enhanced apps (vision, text, embeddings)
- Real-time, event-driven, webhook-heavy apps
- Jamstack sites cần dynamic features

**Khi nào cần trả tiền / thêm card:**
- R2 storage > 10 GB hoặc production media
- Workers Unbound (CPU > 10ms, > 100k req/day)
- Enterprise features (WAF, DDoS custom, SLA)
- Team collaboration (Workers for Platforms)

---

> **"Build first, scale later. Cloudflare free tier cho bạn đủ runway để tìm product-market fit mà không lo infrastructure bill."**

---

*Document version: 1.0 | Updated: 2024 | License: MIT - Share freely*