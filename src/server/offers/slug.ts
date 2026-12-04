const MAX_BASE_LENGTH = 60;
const SUFFIX_ALPHABET = "abcdefghjkmnpqrstuvwxyz23456789";
const SUFFIX_LENGTH = 4;

// "Make 5 short videos!" -> "make-5-short-videos". ASCII only; never empty.
export function slugify(title: string, fallback = "offer"): string {
  const base = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, MAX_BASE_LENGTH)
    .replace(/-+$/g, "");
  return base === "" ? fallback : base;
}

// Four unguessable-enough characters so two offers with the same title do not collide,
// as in the PRD example "make-5-short-videos-x7k2". Collisions are retried by the caller.
export function randomSlugSuffix(randomByte: () => number = () => crypto.getRandomValues(new Uint8Array(1))[0] ?? 0): string {
  let out = "";
  for (let i = 0; i < SUFFIX_LENGTH; i += 1) {
    out += SUFFIX_ALPHABET[randomByte() % SUFFIX_ALPHABET.length];
  }
  return out;
}

export function buildSlug(title: string, suffix: string): string {
  return `${slugify(title)}-${suffix}`;
}
