import { test } from "node:test";
import assert from "node:assert/strict";
import {
  uuidv4, uuidv7Like, isValid, inspect, normalize, generateMany,
  defaultRandomSource, NIL,
} from "../src/core.js";

/** Deterministic 16-byte source: 0x01..0x10, wrapped as Uint8Array. */
function fixedSource() {
  return () => Uint8Array.from(Array.from({ length: 16 }, (_, i) => i + 1));
}

test("v4 has correct version and variant bits", () => {
  const u = uuidv4(fixedSource());
  const info = inspect(u);
  assert.equal(info.version, 4);
  assert.equal(info.variant, "rfc4122");
});

test("v4 canonical format", () => {
  const u = uuidv4(fixedSource());
  assert.match(u, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

test("v4 applies version/variant masking even with wild random bytes", () => {
  const wild = () => Uint8Array.from({ length: 16 }, () => 0xff);
  const info = inspect(uuidv4(wild));
  assert.equal(info.version, 4);
  assert.equal(info.variant, "rfc4122");
  const allZero = () => new Uint8Array(16);
  const u2 = inspect(uuidv4(allZero));
  assert.equal(u2.version, 4);
  assert.equal(u2.variant, "rfc4122");
});

test("v4 is never nil even with a zero source", () => {
  const u = uuidv4(() => new Uint8Array(16));
  assert.notEqual(u, NIL);
});

test("random source errors surface clearly", () => {
  assert.throws(() => uuidv4(() => new Uint8Array(8)), /exactly 16 bytes/);
  assert.throws(() => uuidv4(() => "not bytes"), /Uint8Array or array/);
  assert.throws(() => uuidv4(() => Array.from({ length: 16 }, () => 7).map(String)), /integers 0-255/);
});

test("array-of-bytes sources are accepted", () => {
  const u = uuidv4(() => Array.from({ length: 16 }, (_, i) => i + 1));
  assert.ok(isValid(u));
});

test("defaultRandomSource throws without crypto (no silent Math.random)", () => {
  const saved = globalThis.crypto;
  const withRandom = { Math: undefined };
  delete globalThis.crypto;
  try {
    assert.throws(() => defaultRandomSource(), /no cryptographically secure/);
  } finally {
    Object.defineProperty(globalThis, "crypto", { value: saved, configurable: true, writable: true });
    void withRandom;
  }
});

test("v7-like UUIDs are time-ordered and version 7", () => {
  let t = 1700000000000;
  const a = uuidv7Like(() => t);
  const b = uuidv7Like(() => t + 1);
  assert.equal(inspect(a).version, 7);
  assert.ok(a < b, "monotonic ordering: " + a + " < " + b);
});

test("validation", () => {
  assert.equal(isValid(NIL), true);
  assert.equal(isValid("6ba7b810-9dad-11d1-80b4-00c04fd430c8"), true);
  assert.equal(isValid("6BA7B810-9DAD-11D1-80B4-00C04FD430C8"), true);
  assert.equal(isValid("6ba7b81 0-9dad-11d1-80b4-00c04fd430c8"), false);
  assert.equal(isValid("6ba7b810-9dad-11d1-80b4-00c04fd430c"), false);
  assert.equal(isValid(NIL.replace(/-/g, "")), false);   // no hyphens
  assert.equal(isValid(""), false);
  assert.equal(isValid(null), false);
  assert.equal(isValid(42), false);
});

test("inspect versions across the space", () => {
  assert.equal(inspect("c232bf00-0000-1000-8000-000000000000").version, 1);
  assert.equal(inspect("00000000-0000-2000-8000-000000000000").version, 2);
  assert.equal(inspect("00000000-0000-8000-8000-000000000000").version, 8);
  assert.equal(inspect(NIL), null); // nil is variant nibble 0 -> reserved
  assert.equal(inspect("not-a-uuid"), null);
});

test("inspect variants", () => {
  assert.equal(inspect("00000000-0000-4000-c000-000000000000").variant, "reserved (Microsoft)");
  assert.equal(inspect("00000000-0000-4000-e000-000000000000").variant, "reserved (future)");
  assert.equal(inspect("00000000-0000-4000-8000-000000000000").variant, "rfc4122");
  assert.equal(inspect("00000000-0000-4000-7000-000000000000").variant, "reserved (NCS)");
  assert.equal(inspect(NIL), null); // version nibble 0 is not a valid versioned UUID
});

test("normalize cleans braces, urn prefix, case and whitespace", () => {
  assert.equal(normalize("  {6BA7B810-9DAD-11D1-80B4-00C04FD430C8}  "), "6ba7b810-9dad-11d1-80b4-00c04fd430c8");
  assert.equal(normalize("urn:uuid:6ba7b810-9dad-11d1-80b4-00c04fd430c8"), "6ba7b810-9dad-11d1-80b4-00c04fd430c8");
  assert.equal(normalize("nope"), null);
  assert.equal(normalize(123), null);
});

test("generateMany returns unique, valid UUIDs", () => {
  const list = generateMany(50);
  assert.equal(list.length, 50);
  assert.equal(new Set(list).size, 50);
  for (const u of list) assert.equal(inspect(u).version, 4);
});

test("generateMany with a degenerate source throws instead of hanging", () => {
  // fixedSource always returns the same 16 bytes -> uniqueness is impossible
  assert.throws(() => generateMany(3, fixedSource()), /degenerate source/);
});

test("generateMany validates its count", () => {
  assert.throws(() => generateMany(0));
  assert.throws(() => generateMany(10001));
  assert.throws(() => generateMany(2.5));
  assert.throws(() => generateMany(10001, fixedSource()));
});
