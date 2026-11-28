/**
 * Public Supabase settings. NEXT_PUBLIC_ values are read as literals so Next.js can inline them.
 * Returns null when the project has not been connected yet.
 */
export function getSupabaseEnv() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return null;
  return { url, anonKey };
}
