const clientCache = new Map<string, Promise<unknown>>();

/**
 * Tạo và dùng chung một Supabase client cho cả Auth và Cloud Sync (dynamic import để giữ bundle nhẹ).
 */
export function getSharedSupabaseClient(url: string, anonKey: string): Promise<unknown> {
  const key = `${url.trim()}::${anonKey.trim()}`;
  const existing = clientCache.get(key);
  if (existing) {
    return existing;
  }

  const created = import('@supabase/supabase-js').then(({ createClient }) =>
    createClient(url.trim(), anonKey.trim(), {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    }),
  );

  clientCache.set(key, created);
  return created;
}
