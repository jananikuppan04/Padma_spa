import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const clients = new Map<string, SupabaseClient>();

export const isSupabaseConfigured = Boolean(
  process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
);

export function getSupabaseClient(storageKey = "padma-spa-auth"): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  const existing = clients.get(storageKey);
  if (existing) return existing;

  const created = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        storageKey,
      },
    },
  );
  clients.set(storageKey, created);
  return created;
}

let reachabilityCache: { checkedAt: number; reachable: boolean } | null = null;

export async function isSupabaseReachable(): Promise<boolean> {
  if (!isSupabaseConfigured) return false;
  const now = Date.now();
  if (reachabilityCache && now - reachabilityCache.checkedAt < 15000) {
    return reachabilityCache.reachable;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2200);

  try {
    const res = await fetch(`${url}/rest/v1/services?select=code&limit=1`, {
      method: "GET",
      headers: {
        apikey: key,
        Authorization: `Bearer ${key}`,
      },
      signal: controller.signal,
    });
    const ok = res.ok || res.status === 401 || res.status === 403;
    reachabilityCache = { checkedAt: now, reachable: ok };
    return ok;
  } catch {
    reachabilityCache = { checkedAt: now, reachable: false };
    return false;
  } finally {
    clearTimeout(timeout);
  }
}

export function resetSupabaseReachabilityCache() {
  reachabilityCache = null;
}
