# uuidry

Generate RFC 4122/9562 v4 UUIDs with genuine cryptographic randomness, inspect
any UUID's version and variant, and normalize sloppy input (braces, `urn:uuid:`
prefix, mixed case). Zero dependencies, fully offline.

## Run the site

Open `index.html` in a browser, or serve the folder:

```bash
python3 -m http.server 8080   # or: npx serve .
```

## Run the tests

```bash
npm install
npm test
```

## What it does

- **Generate**: 1–10 000 unique v4 UUIDs per click, copy one or copy all
- **Inspect**: version nibble (1–8 with human names) and variant
  (`rfc4122`, `reserved (Microsoft)`, `reserved (future)`, `reserved (NCS)`)
- **Normalize**: `{…}`, `urn:uuid:…`, whitespace and case are all accepted and
  canonicalized — or rejected with a clear "not a valid UUID"
- **Time-ordered option**: v7-shaped UUIDs (unix-ms prefix, version 7) for
  sort-friendly IDs

## Security notes

- Randomness comes only from the platform crypto API. There is **no silent
  fallback to `Math.random`**: if no secure source exists, generation throws.
  Weak entropy should fail loudly, not quietly produce predictable IDs.
- The v4 core takes an injectable random source, so tests run deterministically
  (fixed bytes, all-zero bytes, all-ff bytes) and prove the version/variant
  masking works regardless of what the RNG returns.

## Design notes

- `src/core.js` is pure logic (no DOM); 16 Node tests cover masking, format,
  inspection across versions 1/2/4/7/8, variant boundaries, normalization and
  the loud-failure behavior of the default random source.

## License

MIT
