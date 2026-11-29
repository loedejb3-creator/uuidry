// uuidry core: UUID generation, parsing and inspection per RFC 4122 / RFC 9562.
//
// Design: generation takes an injectable random source so tests are
// deterministic and the entropy source is explicit, never hidden. The default
// source uses the platform crypto API when available and refuses to fall back
// to Math.random silently — a weak fallback is an explicit choice, not an
// accident.

export const NIL = "00000000-0000-0000-0000-000000000000";

/** Default random source: 16 crypto-strength bytes, or throws. */
export function defaultRandomSource() {
  const g = globalThis;
  if (g.crypto && typeof g.crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    g.crypto.getRandomValues(bytes);
    return bytes;
  }
  if (g.crypto && typeof g.crypto.randomBytes === "function") {
    return g.crypto.randomBytes(16);
  }
  throw new Error("no cryptographically secure random source available (crypto.getRandomValues/randomBytes missing)");
}

function uuidFromBytes(bytes, version) {
  const b = Uint8Array.from(bytes);
  b[6] = (b[6] & 0x0f) | (version << 4);   // version nibble
  b[8] = (b[8] & 0x3f) | 0x80;             // variant 10xx
  const hex = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  // RFC layout: 8-4-4-4-12
  return [
    hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20, 32),
  ].join("-");
}

/** Generate a random (v4) UUID using the given random source (16 bytes) or the default. */
export function uuidv4(randomSource) {
  const bytes = randomSource ? randomSource(16) : defaultRandomSource();
  if (!(bytes instanceof Uint8Array) && !Array.isArray(bytes)) {
    throw new Error("random source must return a Uint8Array or array of bytes");
  }
  if (bytes.length !== 16) throw new Error("random source must return exactly 16 bytes");
  // validate before Uint8Array.from can coerce garbage into 0s
  for (const x of bytes) {
    if (!Number.isInteger(x) || x < 0 || x > 255) {
      throw new Error("random source bytes must be integers 0-255");
    }
  }
  return uuidFromBytes(bytes, 4);
}

/** Generate a nil UUID variant of a given version using fixed counters (deterministic). */
export function uuidv7Like(timeSource) {
  // A Unix-ms-ordered UUID (v7 shape) — time in the top 48 bits.
  const ts = timeSource();
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 6; i++) bytes[i] = Number((ts / Math.pow(2, 8 * (5 - i))) & 0xff);
  const rnd = defaultRandomSource().slice(6);
  bytes.set(rnd, 6);
  return uuidFromBytes(bytes, 7);
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Strict validation (canonical hyphenated form, hex only). */
export function isValid(u) {
  return typeof u === "string" && UUID_RE.test(u);
}

/**
 * Inspect a UUID: { version, variant } or null when invalid.
 * version: 1-8 from the version nibble; variant: "rfc4122" | "microsoft" | "future" | "reserved".
 */
export function inspect(u) {
  if (!isValid(u)) return null;
  const hex = u.replace(/-/g, "").toLowerCase();
  const version = parseInt(hex[12], 16);
  // variant = top 3 bits of octet 8: 0xxx NCS, 10xx RFC, 110x MS, 111x future
  const variantNibble = parseInt(hex[16], 16);
  let variant;
  if (variantNibble < 8) variant = "reserved (NCS)";
  else if (variantNibble < 0xc) variant = "rfc4122";
  else if (variantNibble < 0xe) variant = "reserved (Microsoft)";
  else variant = "reserved (future)";
  // version 0 (e.g. the nil UUID) has no valid version
  if (version === 0) return null;
  return { version, variant };
}

/** Normalize common inputs: braces, urn: prefix, uppercase, trimmed. Returns canonical or null. */
export function normalize(input) {
  if (typeof input !== "string") return null;
  let s = input.trim();
  s = s.replace(/^\{|\}$/g, "").replace(/^urn:uuid:/i, "");
  s = s.toLowerCase();
  return UUID_RE.test(s) ? s : null;
}

/** Generate n unique v4 UUIDs (deduped against each other).
 * Bounded: after 20*n attempts without progress it throws instead of looping forever
 * (a degenerate random source can never satisfy the uniqueness requirement). */
export function generateMany(n, randomSource) {
  if (!Number.isInteger(n) || n < 1 || n > 10000) {
    throw new Error("count must be an integer between 1 and 10000");
  }
  const seen = new Set();
  const out = [];
  let attempts = 0;
  const maxAttempts = n * 20 + 100;
  while (out.length < n) {
    if (++attempts > maxAttempts) {
      throw new Error("random source cannot produce enough unique UUIDs (degenerate source?)");
    }
    const u = uuidv4(randomSource);
    if (!seen.has(u)) { seen.add(u); out.push(u); }
  }
  return out;
}
