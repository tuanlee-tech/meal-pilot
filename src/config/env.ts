import { z } from 'zod';

/**
 * LỚP KIỂM DUYỆT BIẾN MÔI TRƯỜNG (TYPE-SAFE ENV)
 * Mọi biến cấu hình triển khai (Supabase, Feature Flags) phải đi qua file này.
 */
const EnvSchema = z.object({
  VITE_APP_ENV: z.enum(['development', 'staging', 'production']).default('development'),
  VITE_SUPABASE_URL: z.string().url().optional().or(z.literal('')),
  VITE_SUPABASE_ANON_KEY: z.string().optional().or(z.literal('')),
  VITE_ENABLE_ADS: z
    .string()
    .optional()
    .default('false')
    .transform((v) => v === 'true'),
  VITE_EARLY_BIRD_FREE_MODE: z
    .string()
    .optional()
    .default('true')
    .transform((v) => v === 'true'),
});

const rawEnv = typeof import.meta !== 'undefined' && import.meta.env ? import.meta.env : {};
const parsedEnv = EnvSchema.safeParse(rawEnv);

export const ENV = parsedEnv.success
  ? parsedEnv.data
  : {
      VITE_APP_ENV: 'development' as const,
      VITE_SUPABASE_URL: '',
      VITE_SUPABASE_ANON_KEY: '',
      VITE_ENABLE_ADS: false,
      VITE_EARLY_BIRD_FREE_MODE: true,
    };

export function isSupabaseConfigured(
  env: Pick<typeof ENV, 'VITE_SUPABASE_URL' | 'VITE_SUPABASE_ANON_KEY'> = ENV,
): boolean {
  return Boolean(env.VITE_SUPABASE_URL?.trim() && env.VITE_SUPABASE_ANON_KEY?.trim());
}
