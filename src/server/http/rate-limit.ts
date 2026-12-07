// Process-local protection only; production requires a shared atomic limiter.
export function createRateLimiter(max: number, windowMs: number) {
  const buckets = new Map<string, { count: number; expires: number }>();
  return (key: string): boolean => {
    const now = Date.now();
    const current = buckets.get(key);
    if (current && current.expires > now) {
      if (current.count >= max) return false;
      current.count += 1;
      return true;
    }
    if (buckets.size >= 10000) {
      for (const [id, bucket] of buckets) if (bucket.expires <= now) buckets.delete(id);
      if (buckets.size >= 10000 && !buckets.has(key)) return false;
    }
    buckets.set(key, { count: 1, expires: now + windowMs });
    return true;
  };
}
