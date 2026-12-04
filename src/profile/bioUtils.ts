export const BIO_MAX_LENGTH = 300;
export const MAJOR_MAX_LENGTH = 80;
export const TAG_MAX_LENGTH = 24;
export const MAX_TAGS = 6;

const TAG_LINE_REGEX = /^#[^\s#]+(?:\s+#[^\s#]+)*$/;

/**
 * Parses comma-separated interests input (Arabic `،` or English `,`),
 * removes all `#` prefixes/characters, collapses internal spaces,
 * limits each interest to 24 chars, deduplicates, and caps at 6 items.
 */
export function parseInterestsInput(raw: string): string[] {
  if (!raw) return [];
  const parts = raw.split(/[,،]+/);
  const seen = new Set<string>();
  const result: string[] = [];

  for (const part of parts) {
    const cleaned = part
      .replace(/#+/g, "")
      .replace(/_/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, TAG_MAX_LENGTH)
      .trim();

    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(cleaned);
    if (result.length >= MAX_TAGS) break;
  }

  return result;
}

/**
 * Formats a tag list back into an editable comma-separated input string.
 */
export function formatTagsInput(tags: string[]): string {
  return tags.join("، ");
}

/**
 * Pure function: splits a stored bio string into displayable prose (`text`)
 * and standalone interest names (`tags`) extracted from the trailing hashtag line.
 */
export function splitBio(bio: string): { text: string; tags: string[] } {
  if (!bio || typeof bio !== "string") {
    return { text: "", tags: [] };
  }

  const normalized = bio.replace(/\r\n/g, "\n").trimEnd();
  if (!normalized.trim()) {
    return { text: "", tags: [] };
  }

  const lines = normalized.split("\n");
  const lastLine = lines[lines.length - 1].trim();

  if (lastLine && TAG_LINE_REGEX.test(lastLine)) {
    const seen = new Set<string>();
    const tags: string[] = [];

    for (const token of lastLine.split(/\s+/)) {
      const cleaned = token
        .replace(/^#+/, "")
        .replace(/_/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, TAG_MAX_LENGTH)
        .trim();

      if (!cleaned) continue;
      const key = cleaned.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      tags.push(cleaned);
      if (tags.length >= MAX_TAGS) break;
    }

    const text = lines.slice(0, -1).join("\n").trim();
    return { text, tags };
  }

  return { text: normalized.trim(), tags: [] };
}

/**
 * Pure function: combines prose bio (`text`) and interest list (`tags`) into
 * a single storable bio string where tags are appended as `#tag_with_underscores`
 * on the final line separated by spaces.
 */
export function joinBio(text: string, tags: string[]): string {
  const cleanText = (text || "").replace(/\r\n/g, "\n").trim();
  const seen = new Set<string>();
  const tokens: string[] = [];

  for (const rawTag of tags || []) {
    const cleaned = String(rawTag || "")
      .replace(/#+/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, TAG_MAX_LENGTH)
      .trim();
    if (!cleaned) continue;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tokens.push(`#${cleaned.replace(/\s+/g, "_")}`);
    if (tokens.length >= MAX_TAGS) break;
  }

  if (tokens.length === 0) return cleanText;
  if (!cleanText) return tokens.join(" ");
  return `${cleanText}\n${tokens.join(" ")}`;
}
