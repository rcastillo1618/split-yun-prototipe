type CachedResponse = { status: number; body: unknown };

const globalKey = Symbol.for("souk.idempotency-cache");
type GlobalWithCache = typeof globalThis & { [globalKey]?: Map<string, CachedResponse> };
const g = globalThis as GlobalWithCache;

if (!g[globalKey]) {
  g[globalKey] = new Map();
}

const cache: Map<string, CachedResponse> = g[globalKey]!;

export interface IdempotentResult<T> {
  status: number;
  body: T;
  replayed: boolean;
}

export async function withIdempotency<T>(
  key: string,
  handler: () => Promise<{ status: number; body: T }>,
): Promise<IdempotentResult<T>> {
  const cached = cache.get(key);
  if (cached) {
    return { status: cached.status, body: cached.body as T, replayed: true };
  }
  const result = await handler();
  cache.set(key, { status: result.status, body: result.body });
  return { ...result, replayed: false };
}

export function clearIdempotencyCache(): void {
  cache.clear();
}
