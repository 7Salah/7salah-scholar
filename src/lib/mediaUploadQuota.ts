// Daily media-upload quota per verified account (ported from PR #1,
// adapted to sit behind the existing mediaUploadSecurity checks).
// Pure helpers so the limits can be unit-tested without a Firebase token.

export interface MediaUploadUsage {
  day: string;
  count: number;
  bytes: number;
}

export const MEDIA_DAILY_UPLOAD_LIMIT = 20;
export const MEDIA_DAILY_BYTE_LIMIT = 100 * 1024 * 1024;

export function mediaUploadDay(now: Date = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function currentMediaUsage(
  previous: MediaUploadUsage | undefined,
  day: string
): MediaUploadUsage {
  return previous && previous.day === day
    ? previous
    : { day, count: 0, bytes: 0 };
}

export function checkMediaUploadQuota(
  usage: MediaUploadUsage,
  incomingBytes: number
): { allowed: boolean; uploadsRemaining: number; bytesRemaining: number } {
  const uploadsRemaining = Math.max(0, MEDIA_DAILY_UPLOAD_LIMIT - usage.count);
  const bytesRemaining = Math.max(0, MEDIA_DAILY_BYTE_LIMIT - usage.bytes);
  return {
    allowed:
      usage.count < MEDIA_DAILY_UPLOAD_LIMIT &&
      usage.bytes + incomingBytes <= MEDIA_DAILY_BYTE_LIMIT,
    uploadsRemaining,
    bytesRemaining
  };
}

export function recordMediaUpload(
  usage: MediaUploadUsage,
  incomingBytes: number
): MediaUploadUsage {
  return {
    day: usage.day,
    count: usage.count + 1,
    bytes: usage.bytes + incomingBytes
  };
}
