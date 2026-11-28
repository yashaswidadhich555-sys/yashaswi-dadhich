const userBuckets = new Map<string, number[]>();

export function checkRateLimit(
  userUid: string,
  limitPerMinute: number
): { allowed: boolean; retryAfterSeconds: number } {
  const now = Date.now();
  const windowStart = now - 60_000;
  const existing = userBuckets.get(userUid) || [];
  const recent = existing.filter((ts) => ts > windowStart);

  if (recent.length >= limitPerMinute) {
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((oldest + 60_000 - now) / 1000)
    );
    userBuckets.set(userUid, recent);
    return { allowed: false, retryAfterSeconds };
  }

  recent.push(now);
  userBuckets.set(userUid, recent);
  return { allowed: true, retryAfterSeconds: 0 };
}
