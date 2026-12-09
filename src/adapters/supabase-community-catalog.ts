import { CLOUD_SYNC_CONSTANTS, COMMUNITY_CATALOG_CONSTANTS, MEAL_IMAGE_CONSTANTS } from '../config/constants';
import { ENV, isSupabaseConfigured } from '../config/env';
import { isLikelyNetworkOfflineError } from '../core/cloud-sync';
import {
  buildCommunityFoodImageStoragePath,
  buildCommunityIngredientImageStoragePath,
  normalizeCommunityReportReason,
  validateCommunityDisplayName,
  type CommunityAdapterFailure,
  type CommunityCatalogAdapter,
  type CommunityFoodArchiveResult,
  type CommunityFoodItem,
  type CommunityFoodListResult,
  type CommunityFoodPayload,
  type CommunityFoodPublishResult,
  type CommunityFoodStatusesFetchResult,
  type CommunityFoodStatusSummary,
  type CommunityFoodVersionFetchResult,
  type CommunityImageUploadResult,
  type CommunityIngredientItem,
  type CommunityIngredientListResult,
  type CommunityIngredientPayload,
  type CommunityIngredientVersionFetchResult,
  type CommunityProfileFetchResult,
  type CommunityProfileUpsertResult,
  type CommunityReportResult,
  type CommunityReportedIdsFetchResult,
  type PublicProfile,
} from '../core/community-catalog';
import { getSharedSupabaseClient } from './supabase-client';

interface SupabaseProfileRow {
  user_id: string;
  display_name: string;
  avatar_url?: string | null;
}

interface SupabaseCommunityFoodRow {
  id: string;
  owner_id: string;
  status: 'active' | 'archived' | 'hidden' | 'removed';
  latest_version: number;
  updated_at: string;
}

interface SupabaseCommunityFoodVersionRow {
  community_id: string;
  version: number;
  payload: CommunityFoodPayload;
}

export interface SupabaseCommunityStorageBucketLike {
  upload: (
    path: string,
    fileBody: Blob,
    options?: { contentType?: string; cacheControl?: string; upsert?: boolean },
  ) => Promise<{ data: { path?: string } | null; error: { message: string } | null }>;
  getPublicUrl: (path: string) => { data: { publicUrl: string } };
}

export interface SupabaseCommunityClientLike {
  storage?: {
    from: (bucket: string) => SupabaseCommunityStorageBucketLike;
  };
  from: (table: string) => {
    select: (columns: string) => {
      eq: (column: string, value: string | number) => {
        maybeSingle: () => Promise<{ data: unknown; error: { message: string } | null }>;
        eq: (column2: string, value2: string | number) => {
          maybeSingle: () => Promise<{ data: unknown; error: { message: string; code?: string } | null }>;
          then?: Promise<{ data: unknown[] | null; error: { message: string; code?: string } | null }>['then'];
        };
        order: (
          column: string,
          opts: { ascending: boolean },
        ) => {
          limit: (n: number) => Promise<{ data: unknown[] | null; error: { message: string } | null }>;
        };
      };
      in: (
        column: string,
        values: string[],
      ) => Promise<{ data: unknown[] | null; error: { message: string } | null }>;
    };
    upsert: (
      values: Record<string, unknown>,
      options?: { onConflict?: string },
    ) => {
      select: (columns: string) => {
        single: () => Promise<{ data: unknown; error: { message: string } | null }>;
      };
    };
    insert: (values: Record<string, unknown>) =>
      | Promise<{ error: { message: string; code?: string } | null }>
      | {
          select: (columns: string) => {
            single: () => Promise<{ data: unknown; error: { message: string; code?: string } | null }>;
          };
        };
    update: (values: Record<string, unknown>) => {
      eq: (col1: string, val1: string) => {
        eq: (col2: string, val2: string) => {
          select: (columns: string) => {
            single: () => Promise<{ data: unknown; error: { message: string } | null }>;
          };
        };
      };
    };
  };
}

export interface SupabaseCommunityCatalogAdapterOptions {
  url?: string;
  anonKey?: string;
  isOnline?: () => boolean;
  clientFactory?: (url: string, anonKey: string) => Promise<SupabaseCommunityClientLike>;
}

function defaultIsOnline(): boolean {
  if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
    return navigator.onLine;
  }
  return true;
}

async function defaultCommunityClientFactory(
  url: string,
  anonKey: string,
): Promise<SupabaseCommunityClientLike> {
  return (await getSharedSupabaseClient(url, anonKey)) as SupabaseCommunityClientLike;
}

function mapFailure(
  error: unknown,
  isOnline: () => boolean,
  fallbackMessage: string,
): CommunityAdapterFailure {
  const message =
    typeof error === 'object' && error !== null && 'message' in error
      ? String((error as { message: unknown }).message)
      : error instanceof Error
        ? error.message
        : String(error ?? '');
  if (isLikelyNetworkOfflineError(message) || !isOnline()) {
    return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
  }
  return { ok: false, reason: 'error', error: message || fallbackMessage };
}

function isUniqueConstraintError(error: { message?: string; code?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === '23505') return true;
  const msg = error.message ?? '';
  return /duplicate key|unique constraint/i.test(msg);
}

function sanitizeContributorName(rawName: string | undefined | null): string {
  const validated = validateCommunityDisplayName(rawName ?? '');
  return validated.ok ? validated.displayName : 'Người đóng góp';
}

export function createSupabaseCommunityCatalogAdapter(
  options?: SupabaseCommunityCatalogAdapterOptions,
): CommunityCatalogAdapter {
  const url = (options?.url ?? ENV.VITE_SUPABASE_URL ?? '').trim();
  const anonKey = (options?.anonKey ?? ENV.VITE_SUPABASE_ANON_KEY ?? '').trim();
  const isOnline = options?.isOnline ?? defaultIsOnline;
  const clientFactory = options?.clientFactory ?? defaultCommunityClientFactory;

  let cachedClientPromise: Promise<SupabaseCommunityClientLike> | null = null;

  const isConfigured = () =>
    isSupabaseConfigured({
      VITE_SUPABASE_URL: url,
      VITE_SUPABASE_ANON_KEY: anonKey,
    });

  const getClient = async (): Promise<SupabaseCommunityClientLike | null> => {
    if (!isConfigured()) return null;
    if (!cachedClientPromise) {
      cachedClientPromise = clientFactory(url, anonKey);
    }
    return cachedClientPromise;
  };

  return {
    isConfigured,

    async getPublicProfile(userId: string): Promise<CommunityProfileFetchResult> {
      if (!isConfigured()) {
        return {
          ok: false,
          reason: 'unconfigured',
          error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
        };
      }
      if (!isOnline()) {
        return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
      }

      try {
        const client = await getClient();
        if (!client) {
          return {
            ok: false,
            reason: 'unconfigured',
            error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
          };
        }
        const { data, error } = await client
          .from(COMMUNITY_CATALOG_CONSTANTS.PROFILES_TABLE)
          .select('user_id, display_name, avatar_url')
          .eq('user_id', userId)
          .maybeSingle();

        if (error) {
          return mapFailure(error, isOnline, 'Không thể tải hồ sơ công khai.');
        }

        const row = data as SupabaseProfileRow | null;
        if (!row) {
          return { ok: true, profile: null };
        }
        const validated = validateCommunityDisplayName(row.display_name ?? '');
        if (!validated.ok) {
          return { ok: true, profile: null };
        }
        const avatarUrl = row.avatar_url?.trim() || undefined;
        return {
          ok: true,
          profile: {
            displayName: validated.displayName,
            ...(avatarUrl ? { avatarUrl } : {}),
          },
        };
      } catch (err) {
        return mapFailure(err, isOnline, 'Không thể tải hồ sơ công khai.');
      }
    },

    async upsertPublicProfile(
      userId: string,
      profile: PublicProfile,
    ): Promise<CommunityProfileUpsertResult> {
      const validated = validateCommunityDisplayName(profile.displayName);
      if (!validated.ok) {
        return { ok: false, reason: 'error', error: validated.error };
      }
      if (!isConfigured()) {
        return {
          ok: false,
          reason: 'unconfigured',
          error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
        };
      }
      if (!isOnline()) {
        return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
      }

      try {
        const client = await getClient();
        if (!client) {
          return {
            ok: false,
            reason: 'unconfigured',
            error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
          };
        }
        const avatarUrl = profile.avatarUrl?.trim() || null;
        const { error } = await client
          .from(COMMUNITY_CATALOG_CONSTANTS.PROFILES_TABLE)
          .upsert(
            {
              user_id: userId,
              display_name: validated.displayName,
              avatar_url: avatarUrl,
              updated_at: new Date().toISOString(),
            },
            { onConflict: 'user_id' },
          )
          .select('user_id, display_name, avatar_url')
          .single();

        if (error) {
          return mapFailure(error, isOnline, 'Không thể lưu hồ sơ công khai.');
        }

        return {
          ok: true,
          profile: {
            displayName: validated.displayName,
            ...(avatarUrl ? { avatarUrl } : {}),
          },
        };
      } catch (err) {
        return mapFailure(err, isOnline, 'Không thể lưu hồ sơ công khai.');
      }
    },

    async publishCommunityFood(params): Promise<CommunityFoodPublishResult> {
      if (!isConfigured()) {
        return {
          ok: false,
          reason: 'unconfigured',
          error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
        };
      }
      if (!isOnline()) {
        return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
      }

      const nowIso = new Date().toISOString();
      try {
        const client = await getClient();
        if (!client) {
          return {
            ok: false,
            reason: 'unconfigured',
            error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
          };
        }

        const existingRes = await client
          .from(COMMUNITY_CATALOG_CONSTANTS.FOODS_TABLE)
          .select('id, owner_id, status, latest_version, updated_at')
          .eq('id', params.communityId)
          .maybeSingle();

        if (existingRes.error) {
          return mapFailure(existingRes.error, isOnline, 'Không thể kiểm tra món cộng đồng.');
        }

        const existing = existingRes.data as SupabaseCommunityFoodRow | null;
        if (!existing) {
          const insertFoodQuery = client
            .from(COMMUNITY_CATALOG_CONSTANTS.FOODS_TABLE)
            .insert({
              id: params.communityId,
              owner_id: params.ownerId,
              status: 'active',
              latest_version: 1,
              updated_at: nowIso,
            });
          const insertedFood =
            'select' in insertFoodQuery
              ? await insertFoodQuery.select('id, latest_version, updated_at').single()
              : await insertFoodQuery;
          if (insertedFood.error) {
            return mapFailure(insertedFood.error, isOnline, 'Không thể đăng món lên cộng đồng.');
          }

          const insertedVer = await (client
            .from(COMMUNITY_CATALOG_CONSTANTS.FOOD_VERSIONS_TABLE)
            .insert({
              community_id: params.communityId,
              version: 1,
              payload: params.payload,
            }) as Promise<{ error: { message: string } | null }>);
          if (insertedVer.error) {
            return mapFailure(insertedVer.error, isOnline, 'Không thể lưu chi tiết món cộng đồng.');
          }

          return {
            ok: true,
            communityId: params.communityId,
            version: 1,
            updatedAt: nowIso,
          };
        }

        const nextVersion = existing.latest_version + 1;
        const insertedVer = await (client
          .from(COMMUNITY_CATALOG_CONSTANTS.FOOD_VERSIONS_TABLE)
          .insert({
            community_id: params.communityId,
            version: nextVersion,
            payload: params.payload,
          }) as Promise<{ error: { message: string } | null }>);
        if (insertedVer.error) {
          return mapFailure(insertedVer.error, isOnline, 'Không thể cập nhật chi tiết món cộng đồng.');
        }

        const updatedFood = await client
          .from(COMMUNITY_CATALOG_CONSTANTS.FOODS_TABLE)
          .update({
            status: 'active',
            latest_version: nextVersion,
            updated_at: nowIso,
          })
          .eq('id', params.communityId)
          .eq('owner_id', params.ownerId)
          .select('id, latest_version, updated_at')
          .single();

        if (updatedFood.error) {
          return mapFailure(updatedFood.error, isOnline, 'Không thể cập nhật món cộng đồng.');
        }

        return {
          ok: true,
          communityId: params.communityId,
          version: nextVersion,
          updatedAt: nowIso,
        };
      } catch (err) {
        return mapFailure(err, isOnline, 'Không thể chia sẻ món lên cộng đồng.');
      }
    },

    async archiveCommunityFood(params): Promise<CommunityFoodArchiveResult> {
      if (!isConfigured()) {
        return {
          ok: false,
          reason: 'unconfigured',
          error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
        };
      }
      if (!isOnline()) {
        return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
      }

      const nowIso = new Date().toISOString();
      try {
        const client = await getClient();
        if (!client) {
          return {
            ok: false,
            reason: 'unconfigured',
            error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
          };
        }

        const { error } = await client
          .from(COMMUNITY_CATALOG_CONSTANTS.FOODS_TABLE)
          .update({
            status: 'archived',
            updated_at: nowIso,
          })
          .eq('id', params.communityId)
          .eq('owner_id', params.ownerId)
          .select('id, updated_at')
          .single();

        if (error) {
          return mapFailure(error, isOnline, 'Không thể gỡ món khỏi cộng đồng.');
        }

        return { ok: true, communityId: params.communityId, updatedAt: nowIso };
      } catch (err) {
        return mapFailure(err, isOnline, 'Không thể gỡ món khỏi cộng đồng.');
      }
    },

    async listCommunityFoods(opts): Promise<CommunityFoodListResult> {
      if (!isConfigured()) {
        return {
          ok: false,
          reason: 'unconfigured',
          error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
        };
      }
      if (!isOnline()) {
        return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
      }

      try {
        const client = await getClient();
        if (!client) {
          return {
            ok: false,
            reason: 'unconfigured',
            error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
          };
        }

        const limit = opts?.limit ?? COMMUNITY_CATALOG_CONSTANTS.DEFAULT_LIST_LIMIT;
        const foodsRes = await client
          .from(COMMUNITY_CATALOG_CONSTANTS.FOODS_TABLE)
          .select('id, owner_id, status, latest_version, updated_at')
          .eq('status', 'active')
          .order('updated_at', { ascending: false })
          .limit(limit);

        if (foodsRes.error) {
          return mapFailure(foodsRes.error, isOnline, 'Không thể tải danh sách cộng đồng.');
        }

        const foodRows = (foodsRes.data ?? []) as SupabaseCommunityFoodRow[];
        if (foodRows.length === 0) {
          return { ok: true, items: [] };
        }

        const ownerIds = Array.from(new Set(foodRows.map((r) => r.owner_id)));
        const foodIds = foodRows.map((r) => r.id);

        const [profilesRes, versionsRes] = await Promise.all([
          client
            .from(COMMUNITY_CATALOG_CONSTANTS.PROFILES_TABLE)
            .select('user_id, display_name, avatar_url')
            .in('user_id', ownerIds),
          client
            .from(COMMUNITY_CATALOG_CONSTANTS.FOOD_VERSIONS_TABLE)
            .select('community_id, version, payload')
            .in('community_id', foodIds),
        ]);

        if (profilesRes.error) {
          return mapFailure(profilesRes.error, isOnline, 'Không thể tải hồ sơ người đóng góp.');
        }
        if (versionsRes.error) {
          return mapFailure(versionsRes.error, isOnline, 'Không thể tải chi tiết món cộng đồng.');
        }

        const profileByUserId = new Map<string, SupabaseProfileRow>();
        for (const row of (profilesRes.data ?? []) as SupabaseProfileRow[]) {
          profileByUserId.set(row.user_id, row);
        }

        const versionMap = new Map<string, SupabaseCommunityFoodVersionRow>();
        for (const row of (versionsRes.data ?? []) as SupabaseCommunityFoodVersionRow[]) {
          versionMap.set(`${row.community_id}::${row.version}`, row);
        }

        const items: CommunityFoodItem[] = [];
        for (const row of foodRows) {
          const ver = versionMap.get(`${row.id}::${row.latest_version}`);
          if (!ver?.payload) continue;
          const profile = profileByUserId.get(row.owner_id);
          const avatarUrl = profile?.avatar_url?.trim() || undefined;
          items.push({
            communityId: row.id,
            ownerId: row.owner_id,
            status: row.status,
            latestVersion: row.latest_version,
            contributorName: sanitizeContributorName(profile?.display_name),
            ...(avatarUrl ? { contributorAvatarUrl: avatarUrl } : {}),
            updatedAt: row.updated_at,
            payload: ver.payload,
          });
        }

        return { ok: true, items };
      } catch (err) {
        return mapFailure(err, isOnline, 'Không thể tải danh sách cộng đồng.');
      }
    },

    async getCommunityFoodVersion(params): Promise<CommunityFoodVersionFetchResult> {
      if (!isConfigured()) {
        return {
          ok: false,
          reason: 'unconfigured',
          error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
        };
      }
      if (!isOnline()) {
        return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
      }

      try {
        const client = await getClient();
        if (!client) {
          return {
            ok: false,
            reason: 'unconfigured',
            error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
          };
        }

        const { data, error } = await client
          .from(COMMUNITY_CATALOG_CONSTANTS.FOOD_VERSIONS_TABLE)
          .select('community_id, version, payload')
          .eq('community_id', params.communityId)
          .eq('version', params.version)
          .maybeSingle();

        if (error) {
          return mapFailure(error, isOnline, 'Không thể tải chi tiết món cộng đồng.');
        }

        const row = data as SupabaseCommunityFoodVersionRow | null;
        if (!row?.payload) {
          return { ok: true, item: null };
        }
        return {
          ok: true,
          item: {
            communityId: row.community_id,
            version: row.version,
            payload: row.payload,
          },
        };
      } catch (err) {
        return mapFailure(err, isOnline, 'Không thể tải chi tiết món cộng đồng.');
      }
    },

    async getCommunityFoodStatuses(
      communityIds: readonly string[],
    ): Promise<CommunityFoodStatusesFetchResult> {
      const uniqueIds = Array.from(
        new Set(communityIds.map((id) => id.trim()).filter((id) => id.length > 0)),
      );
      if (uniqueIds.length === 0) {
        return { ok: true, statuses: {} };
      }
      if (!isConfigured()) {
        return {
          ok: false,
          reason: 'unconfigured',
          error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
        };
      }
      if (!isOnline()) {
        return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
      }

      try {
        const client = await getClient();
        if (!client) {
          return {
            ok: false,
            reason: 'unconfigured',
            error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
          };
        }

        const { data, error } = await client
          .from(COMMUNITY_CATALOG_CONSTANTS.FOODS_TABLE)
          .select('id, status, latest_version, updated_at')
          .in('id', uniqueIds);

        if (error) {
          return mapFailure(error, isOnline, 'Không thể kiểm tra cập nhật món cộng đồng.');
        }

        const statuses: Record<string, CommunityFoodStatusSummary> = {};
        for (const row of (data ?? []) as SupabaseCommunityFoodRow[]) {
          statuses[row.id] = {
            communityId: row.id,
            status: row.status,
            latestVersion: row.latest_version,
            updatedAt: row.updated_at,
          };
        }

        return { ok: true, statuses };
      } catch (err) {
        return mapFailure(err, isOnline, 'Không thể kiểm tra cập nhật món cộng đồng.');
      }
    },

    async uploadCommunityFoodImage(params): Promise<CommunityImageUploadResult> {
      if (!isConfigured()) {
        return {
          ok: false,
          reason: 'unconfigured',
          error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
        };
      }
      if (!isOnline()) {
        return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
      }

      try {
        const storagePath = buildCommunityFoodImageStoragePath(
          params.ownerId,
          params.communityId,
          params.version,
        );
        const client = await getClient();
        if (!client?.storage) {
          return {
            ok: false,
            reason: 'unconfigured',
            error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
          };
        }

        const bucket = client.storage.from(COMMUNITY_CATALOG_CONSTANTS.IMAGES_BUCKET_NAME);
        const { data, error } = await bucket.upload(storagePath, params.blob, {
          contentType: MEAL_IMAGE_CONSTANTS.CUSTOM_WEBP_MIME,
          cacheControl: COMMUNITY_CATALOG_CONSTANTS.IMAGES_CACHE_CONTROL_SECONDS,
          upsert: true,
        });

        if (error) {
          return mapFailure(error, isOnline, 'Không thể tải ảnh món cộng đồng lên đám mây.');
        }

        const resolvedPath = data?.path ?? storagePath;
        const publicUrl = bucket.getPublicUrl(resolvedPath).data.publicUrl?.trim();
        if (!publicUrl) {
          return { ok: false, reason: 'error', error: 'Không thể lấy đường dẫn ảnh công khai.' };
        }
        return {
          ok: true,
          path: resolvedPath,
          publicUrl,
        };
      } catch (err) {
        return mapFailure(err, isOnline, 'Không thể tải ảnh món cộng đồng lên đám mây.');
      }
    },

    async publishCommunityIngredient(params): Promise<CommunityFoodPublishResult> {
      if (!isConfigured()) {
        return {
          ok: false,
          reason: 'unconfigured',
          error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
        };
      }
      if (!isOnline()) {
        return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
      }

      const nowIso = new Date().toISOString();
      try {
        const client = await getClient();
        if (!client) {
          return {
            ok: false,
            reason: 'unconfigured',
            error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
          };
        }

        const existingRes = await client
          .from(COMMUNITY_CATALOG_CONSTANTS.INGREDIENTS_TABLE)
          .select('id, owner_id, status, latest_version, updated_at')
          .eq('id', params.communityId)
          .maybeSingle();

        if (existingRes.error) {
          return mapFailure(existingRes.error, isOnline, 'Không thể kiểm tra nguyên liệu cộng đồng.');
        }

        const existing = existingRes.data as SupabaseCommunityFoodRow | null;
        if (!existing) {
          const insertQuery = client
            .from(COMMUNITY_CATALOG_CONSTANTS.INGREDIENTS_TABLE)
            .insert({
              id: params.communityId,
              owner_id: params.ownerId,
              status: 'active',
              latest_version: 1,
              updated_at: nowIso,
            });
          const inserted =
            'select' in insertQuery
              ? await insertQuery.select('id, latest_version, updated_at').single()
              : await insertQuery;
          if (inserted.error) {
            return mapFailure(inserted.error, isOnline, 'Không thể đăng nguyên liệu lên cộng đồng.');
          }

          const insertedVer = await (client
            .from(COMMUNITY_CATALOG_CONSTANTS.INGREDIENT_VERSIONS_TABLE)
            .insert({
              community_id: params.communityId,
              version: 1,
              payload: params.payload,
            }) as Promise<{ error: { message: string } | null }>);
          if (insertedVer.error) {
            return mapFailure(
              insertedVer.error,
              isOnline,
              'Không thể lưu chi tiết nguyên liệu cộng đồng.',
            );
          }

          return {
            ok: true,
            communityId: params.communityId,
            version: 1,
            updatedAt: nowIso,
          };
        }

        const nextVersion = existing.latest_version + 1;
        const insertedVer = await (client
          .from(COMMUNITY_CATALOG_CONSTANTS.INGREDIENT_VERSIONS_TABLE)
          .insert({
            community_id: params.communityId,
            version: nextVersion,
            payload: params.payload,
          }) as Promise<{ error: { message: string } | null }>);
        if (insertedVer.error) {
          return mapFailure(
            insertedVer.error,
            isOnline,
            'Không thể cập nhật chi tiết nguyên liệu cộng đồng.',
          );
        }

        const updated = await client
          .from(COMMUNITY_CATALOG_CONSTANTS.INGREDIENTS_TABLE)
          .update({
            status: 'active',
            latest_version: nextVersion,
            updated_at: nowIso,
          })
          .eq('id', params.communityId)
          .eq('owner_id', params.ownerId)
          .select('id, latest_version, updated_at')
          .single();

        if (updated.error) {
          return mapFailure(updated.error, isOnline, 'Không thể cập nhật nguyên liệu cộng đồng.');
        }

        return {
          ok: true,
          communityId: params.communityId,
          version: nextVersion,
          updatedAt: nowIso,
        };
      } catch (err) {
        return mapFailure(err, isOnline, 'Không thể chia sẻ nguyên liệu lên cộng đồng.');
      }
    },

    async archiveCommunityIngredient(params): Promise<CommunityFoodArchiveResult> {
      if (!isConfigured()) {
        return {
          ok: false,
          reason: 'unconfigured',
          error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
        };
      }
      if (!isOnline()) {
        return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
      }

      const nowIso = new Date().toISOString();
      try {
        const client = await getClient();
        if (!client) {
          return {
            ok: false,
            reason: 'unconfigured',
            error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
          };
        }

        const { error } = await client
          .from(COMMUNITY_CATALOG_CONSTANTS.INGREDIENTS_TABLE)
          .update({
            status: 'archived',
            updated_at: nowIso,
          })
          .eq('id', params.communityId)
          .eq('owner_id', params.ownerId)
          .select('id, updated_at')
          .single();

        if (error) {
          return mapFailure(error, isOnline, 'Không thể gỡ nguyên liệu khỏi cộng đồng.');
        }

        return { ok: true, communityId: params.communityId, updatedAt: nowIso };
      } catch (err) {
        return mapFailure(err, isOnline, 'Không thể gỡ nguyên liệu khỏi cộng đồng.');
      }
    },

    async listCommunityIngredients(opts): Promise<CommunityIngredientListResult> {
      if (!isConfigured()) {
        return {
          ok: false,
          reason: 'unconfigured',
          error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
        };
      }
      if (!isOnline()) {
        return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
      }

      try {
        const client = await getClient();
        if (!client) {
          return {
            ok: false,
            reason: 'unconfigured',
            error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
          };
        }

        const limit = opts?.limit ?? COMMUNITY_CATALOG_CONSTANTS.DEFAULT_LIST_LIMIT;
        const rowsRes = await client
          .from(COMMUNITY_CATALOG_CONSTANTS.INGREDIENTS_TABLE)
          .select('id, owner_id, status, latest_version, updated_at')
          .eq('status', 'active')
          .order('updated_at', { ascending: false })
          .limit(limit);

        if (rowsRes.error) {
          return mapFailure(rowsRes.error, isOnline, 'Không thể tải danh sách nguyên liệu cộng đồng.');
        }

        const ingRows = (rowsRes.data ?? []) as SupabaseCommunityFoodRow[];
        if (ingRows.length === 0) {
          return { ok: true, items: [] };
        }

        const ownerIds = Array.from(new Set(ingRows.map((r) => r.owner_id)));
        const ingIds = ingRows.map((r) => r.id);

        const [profilesRes, versionsRes] = await Promise.all([
          client
            .from(COMMUNITY_CATALOG_CONSTANTS.PROFILES_TABLE)
            .select('user_id, display_name, avatar_url')
            .in('user_id', ownerIds),
          client
            .from(COMMUNITY_CATALOG_CONSTANTS.INGREDIENT_VERSIONS_TABLE)
            .select('community_id, version, payload')
            .in('community_id', ingIds),
        ]);

        if (profilesRes.error) {
          return mapFailure(profilesRes.error, isOnline, 'Không thể tải hồ sơ người đóng góp.');
        }
        if (versionsRes.error) {
          return mapFailure(
            versionsRes.error,
            isOnline,
            'Không thể tải chi tiết nguyên liệu cộng đồng.',
          );
        }

        const profileByUserId = new Map<string, SupabaseProfileRow>();
        for (const row of (profilesRes.data ?? []) as SupabaseProfileRow[]) {
          profileByUserId.set(row.user_id, row);
        }

        const versionMap = new Map<
          string,
          { community_id: string; version: number; payload: CommunityIngredientPayload }
        >();
        for (const row of (versionsRes.data ?? []) as Array<{
          community_id: string;
          version: number;
          payload: CommunityIngredientPayload;
        }>) {
          versionMap.set(`${row.community_id}::${row.version}`, row);
        }

        const items: CommunityIngredientItem[] = [];
        for (const row of ingRows) {
          const ver = versionMap.get(`${row.id}::${row.latest_version}`);
          if (!ver?.payload) continue;
          const profile = profileByUserId.get(row.owner_id);
          const avatarUrl = profile?.avatar_url?.trim() || undefined;
          items.push({
            communityId: row.id,
            ownerId: row.owner_id,
            status: row.status,
            latestVersion: row.latest_version,
            contributorName: sanitizeContributorName(profile?.display_name),
            ...(avatarUrl ? { contributorAvatarUrl: avatarUrl } : {}),
            updatedAt: row.updated_at,
            payload: ver.payload,
          });
        }

        return { ok: true, items };
      } catch (err) {
        return mapFailure(err, isOnline, 'Không thể tải danh sách nguyên liệu cộng đồng.');
      }
    },

    async getCommunityIngredientVersion(params): Promise<CommunityIngredientVersionFetchResult> {
      if (!isConfigured()) {
        return {
          ok: false,
          reason: 'unconfigured',
          error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
        };
      }
      if (!isOnline()) {
        return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
      }

      try {
        const client = await getClient();
        if (!client) {
          return {
            ok: false,
            reason: 'unconfigured',
            error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
          };
        }

        const { data, error } = await client
          .from(COMMUNITY_CATALOG_CONSTANTS.INGREDIENT_VERSIONS_TABLE)
          .select('community_id, version, payload')
          .eq('community_id', params.communityId)
          .eq('version', params.version)
          .maybeSingle();

        if (error) {
          return mapFailure(error, isOnline, 'Không thể tải chi tiết nguyên liệu cộng đồng.');
        }

        const row = data as {
          community_id: string;
          version: number;
          payload: CommunityIngredientPayload;
        } | null;
        if (!row?.payload) {
          return { ok: true, item: null };
        }
        return {
          ok: true,
          item: {
            communityId: row.community_id,
            version: row.version,
            payload: row.payload,
          },
        };
      } catch (err) {
        return mapFailure(err, isOnline, 'Không thể tải chi tiết nguyên liệu cộng đồng.');
      }
    },

    async getCommunityIngredientStatuses(
      communityIds: readonly string[],
    ): Promise<CommunityFoodStatusesFetchResult> {
      const uniqueIds = Array.from(
        new Set(communityIds.map((id) => id.trim()).filter((id) => id.length > 0)),
      );
      if (uniqueIds.length === 0) {
        return { ok: true, statuses: {} };
      }
      if (!isConfigured()) {
        return {
          ok: false,
          reason: 'unconfigured',
          error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
        };
      }
      if (!isOnline()) {
        return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
      }

      try {
        const client = await getClient();
        if (!client) {
          return {
            ok: false,
            reason: 'unconfigured',
            error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
          };
        }

        const { data, error } = await client
          .from(COMMUNITY_CATALOG_CONSTANTS.INGREDIENTS_TABLE)
          .select('id, status, latest_version, updated_at')
          .in('id', uniqueIds);

        if (error) {
          return mapFailure(
            error,
            isOnline,
            'Không thể kiểm tra cập nhật nguyên liệu cộng đồng.',
          );
        }

        const statuses: Record<string, CommunityFoodStatusSummary> = {};
        for (const row of (data ?? []) as SupabaseCommunityFoodRow[]) {
          statuses[row.id] = {
            communityId: row.id,
            status: row.status,
            latestVersion: row.latest_version,
            updatedAt: row.updated_at,
          };
        }

        return { ok: true, statuses };
      } catch (err) {
        return mapFailure(err, isOnline, 'Không thể kiểm tra cập nhật nguyên liệu cộng đồng.');
      }
    },

    async uploadCommunityIngredientImage(params): Promise<CommunityImageUploadResult> {
      if (!isConfigured()) {
        return {
          ok: false,
          reason: 'unconfigured',
          error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
        };
      }
      if (!isOnline()) {
        return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
      }

      try {
        const storagePath = buildCommunityIngredientImageStoragePath(
          params.ownerId,
          params.communityId,
          params.version,
        );
        const client = await getClient();
        if (!client?.storage) {
          return {
            ok: false,
            reason: 'unconfigured',
            error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
          };
        }

        const bucket = client.storage.from(COMMUNITY_CATALOG_CONSTANTS.IMAGES_BUCKET_NAME);
        const { data, error } = await bucket.upload(storagePath, params.blob, {
          contentType: MEAL_IMAGE_CONSTANTS.CUSTOM_WEBP_MIME,
          cacheControl: COMMUNITY_CATALOG_CONSTANTS.IMAGES_CACHE_CONTROL_SECONDS,
          upsert: true,
        });

        if (error) {
          return mapFailure(
            error,
            isOnline,
            'Không thể tải ảnh nguyên liệu cộng đồng lên đám mây.',
          );
        }

        const resolvedPath = data?.path ?? storagePath;
        const publicUrl = bucket.getPublicUrl(resolvedPath).data.publicUrl?.trim();
        if (!publicUrl) {
          return { ok: false, reason: 'error', error: 'Không thể lấy đường dẫn ảnh công khai.' };
        }
        return {
          ok: true,
          path: resolvedPath,
          publicUrl,
        };
      } catch (err) {
        return mapFailure(err, isOnline, 'Không thể tải ảnh nguyên liệu cộng đồng lên đám mây.');
      }
    },

    async reportCommunityItem(params): Promise<CommunityReportResult> {
      if (!isConfigured()) {
        return {
          ok: false,
          reason: 'unconfigured',
          error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
        };
      }
      if (!isOnline()) {
        return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
      }

      try {
        const client = await getClient();
        if (!client) {
          return {
            ok: false,
            reason: 'unconfigured',
            error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
          };
        }

        const cleanReason = normalizeCommunityReportReason(params.reason) ?? null;
        const { error } = await (client
          .from(COMMUNITY_CATALOG_CONSTANTS.REPORTS_TABLE)
          .insert({
            target_type: params.targetType,
            target_id: params.targetId,
            reporter_id: params.reporterId,
            reason: cleanReason,
          }) as Promise<{ error: { message: string; code?: string } | null }>);

        if (error) {
          if (isUniqueConstraintError(error)) {
            return { ok: true, alreadyReported: true };
          }
          return mapFailure(error, isOnline, 'Không thể gửi báo cáo lúc này.');
        }

        return { ok: true };
      } catch (err) {
        return mapFailure(err, isOnline, 'Không thể gửi báo cáo lúc này.');
      }
    },

    async listMyCommunityReports(params): Promise<CommunityReportedIdsFetchResult> {
      if (!isConfigured()) {
        return {
          ok: false,
          reason: 'unconfigured',
          error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
        };
      }
      if (!isOnline()) {
        return { ok: false, reason: 'offline', error: CLOUD_SYNC_CONSTANTS.OFFLINE_MESSAGE };
      }

      try {
        const client = await getClient();
        if (!client) {
          return {
            ok: false,
            reason: 'unconfigured',
            error: COMMUNITY_CATALOG_CONSTANTS.UNCONFIGURED_MESSAGE,
          };
        }

        const { data, error } = await (client
          .from(COMMUNITY_CATALOG_CONSTANTS.REPORTS_TABLE)
          .select('target_id')
          .eq('reporter_id', params.reporterId)
          .eq('target_type', params.targetType) as unknown as Promise<{
          data: Array<{ target_id?: string }> | null;
          error: { message: string; code?: string } | null;
        }>);

        if (error) {
          return mapFailure(error, isOnline, 'Không thể tải danh sách báo cáo.');
        }

        const targetIds = Array.from(
          new Set(
            (data ?? [])
              .map((row) => (typeof row.target_id === 'string' ? row.target_id.trim() : ''))
              .filter((id) => id.length > 0),
          ),
        );
        return { ok: true, targetIds };
      } catch (err) {
        return mapFailure(err, isOnline, 'Không thể tải danh sách báo cáo.');
      }
    },
  };
}

let defaultCommunityCatalogAdapter: CommunityCatalogAdapter | null = null;

export function getDefaultSupabaseCommunityCatalogAdapter(): CommunityCatalogAdapter {
  if (!defaultCommunityCatalogAdapter) {
    defaultCommunityCatalogAdapter = createSupabaseCommunityCatalogAdapter();
  }
  return defaultCommunityCatalogAdapter;
}
