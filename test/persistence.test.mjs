import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import { createApp, createStorage } from "./app-harness.mjs";

const LEGACY_KEY = "fortnite-sprite-checklist:v1";
const PREFIX = "fortnite-sprite-checklist:protected:";
const INITIALIZED_KEY = `${PREFIX}initialized`;
// Actual deployed 314-card bundle from commit 34c4d3483f95ae58aab14f98269024a50714effb.
// The .txt extension keeps this historical executable page from being served as HTML.
const priorBundles = [
  { count: 314, html: fs.readFileSync(new URL("./fixtures/2026-11-14-index.txt", import.meta.url), "utf8") },
  // Actual deployed 321-card bundle from commit 60cabce1cba58fafb5efcc9561586f1c474df4e8.
  { count: 321, html: fs.readFileSync(new URL("./fixtures/2026-11-15-index.txt", import.meta.url), "utf8") }
];
// Actual protected-storage release from commit 7e6ddcdf0c358bfdea0cdccc790a6a27510d2ef7.
const protectedPriorHtml = fs.readFileSync(new URL("./fixtures/2026-11-16-index.txt", import.meta.url), "utf8");

function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

function catalogIds(app = createApp()) {
  return Array.from(app.evaluate("sprites.map(sprite => sprite.id)"));
}

function fingerprint(ids) {
  let hash = 0xcbf29ce484222325n;
  for (const byte of new TextEncoder().encode([...ids].sort().join("\n"))) {
    hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 0x100000001b3n);
  }
  return hash.toString(16).padStart(16, "0");
}

function keyFor(ids) {
  return `${PREFIX}v1:${fingerprint(ids)}`;
}

function record(ids, overrides = {}) {
  const sortedIds = [...ids].sort();
  const states = Object.fromEntries(sortedIds.map(id => [id, overrides[id] ?? "not-found"]));
  return {
    version: 3,
    savedAt: "2026-11-16T00:00:00.000Z",
    total: sortedIds.length,
    states,
    checked: Object.fromEntries(sortedIds.map(id => [id, states[id] !== "not-found"])),
    storageVersion: 1,
    catalogIds: sortedIds
  };
}

function markAndSave(app, id, state = "mastered") {
  app.evaluate(`updateSpriteState(document.getElementById(${JSON.stringify(id)}), ${JSON.stringify(state)})`);
  assert.equal(app.evaluate("saveLocal()"), true);
}

function assertBlocked(app) {
  assert.equal(app.evaluate("protectedStorageBlocked"), true);
  assert.equal(app.card("zee-sprite").disabled, true);
  assert.equal(app.document.getElementById("resetAll").disabled, true);
  assert.equal(app.document.getElementById("importFileButton").disabled, true);
  assert.notEqual(app.document.getElementById("status").innerHTML, "");
}

test("writes a complete protected snapshot under the sorted catalog fingerprint", async () => {
  const app = createApp();
  const ids = catalogIds(app);
  const key = app.evaluate("LS_KEY");
  const stored = JSON.parse(app.localStorage.getItem(key));

  assert.equal(key, keyFor(ids));
  assert.equal(app.evaluate("LEGACY_LS_KEY"), LEGACY_KEY);
  assert.equal(app.localStorage.getItem(LEGACY_KEY), null);
  assert.notEqual(app.localStorage.getItem(INITIALIZED_KEY), null);
  assert.notEqual(app.localStorage.getItem(`${INITIALIZED_KEY}:${fingerprint(ids)}`), null);
  assert.equal(stored.storageVersion, 1);
  assert.equal(stored.version, 3);
  assert.equal(stored.total, ids.length);
  assert.deepEqual(stored.catalogIds, [...ids].sort());
  assert.deepEqual(Object.keys(stored.states).sort(), [...ids].sort());
  assert.deepEqual(Object.keys(stored.checked).sort(), [...ids].sort());
  assert.equal(Object.values(stored.states).every(state => state === "not-found"), true);
  assert.equal(Object.values(stored.checked).every(checked => checked === false), true);

  await app.document.getElementById("exportFile").dispatch("click");
  const exported = JSON.parse(await app.exportedBlobs[0].text());
  assert.equal(exported.version, 3);
  assert.equal(exported.total, ids.length);
});

for (const [label, legacy, expected] of [
  ["states", { version: 3, states: { "zee-sprite": "mastered", "water-sprite": "found" } }, { "zee-sprite": "mastered", "water-sprite": "found" }],
  ["checked", { version: 2, checked: { "zee-sprite": true, "water-sprite": false } }, { "zee-sprite": "found", "water-sprite": "not-found" }],
  ["overlay IDs", { "water-sprites-cyan": true, "zee-sprite": "mastered" }, { "zee-sprite": "mastered", "water-sprite": "found" }]
]) {
  test(`migrates valid legacy ${label} once without changing the legacy record`, () => {
    const legacyRaw = JSON.stringify(legacy);
    const storage = createStorage({ [LEGACY_KEY]: legacyRaw });
    const app = createApp({ storage });
    const key = app.evaluate("LS_KEY");
    for (const [id, state] of Object.entries(expected)) assert.equal(app.card(id).dataset.state, state);
    assert.equal(storage.getItem(LEGACY_KEY), legacyRaw);
    assert.equal(JSON.parse(storage.getItem(key)).total, catalogIds(app).length);

    storage.setItem(LEGACY_KEY, JSON.stringify({ version: 3, states: { "zee-sprite": "not-found" } }));
    const reopened = createApp({ storage });
    assert.equal(reopened.card("zee-sprite").dataset.state, expected["zee-sprite"]);
  });
}

for (const priorBundle of priorBundles.flatMap(bundle => [false, true].map(closed => ({ ...bundle, closed })))) {
  const { closed } = priorBundle;
  test(`the actual prior ${priorBundle.count}-card serializer cannot erase Zee while the protected app is ${closed ? "closed then reopened" : "open"}`, async () => {
    const storage = createStorage({ [LEGACY_KEY]: JSON.stringify({ version: 3, states: { "zee-sprite": "mastered" } }) });
    let patched = createApp({ storage });
    const key = patched.evaluate("LS_KEY");
    const protectedRaw = storage.getItem(key);
    assert.equal(patched.card("zee-sprite").dataset.state, "mastered");
    if (closed) patched = null;

    const prior = createApp({ storage, html: priorBundle.html });
    assert.equal(prior.evaluate("LS_KEY"), LEGACY_KEY);
    assert.equal(prior.evaluate("sprites.length"), priorBundle.count);
    if (priorBundle.count === 321) await prior.card("zee-sprite").dispatch("keydown", { key: "1" });
    await prior.card("water-sprite").dispatch("keydown", { key: "2" });
    const overwrittenLegacyRaw = storage.getItem(LEGACY_KEY);
    const overwrittenLegacy = JSON.parse(overwrittenLegacyRaw);
    assert.equal(Object.keys(overwrittenLegacy.states).length, priorBundle.count);
    assert.equal(overwrittenLegacy.states["water-sprite"], "found");
    if (priorBundle.count === 314) assert.equal(Object.hasOwn(overwrittenLegacy.states, "zee-sprite"), false);
    else assert.equal(overwrittenLegacy.states["zee-sprite"], "not-found");

    if (closed) patched = createApp({ storage });
    else await patched.dispatchWindow("storage", { key: LEGACY_KEY, newValue: storage.getItem(LEGACY_KEY), storageArea: storage });
    assert.equal(patched.card("zee-sprite").dataset.state, "mastered");
    assert.equal(patched.card("water-sprite").dataset.state, "not-found");
    assert.equal(storage.getItem(key), protectedRaw);
    markAndSave(patched, "gold-water-sprite", "found");
    assert.equal(JSON.parse(storage.getItem(key)).states["zee-sprite"], "mastered");
    assert.equal(storage.getItem(LEGACY_KEY), overwrittenLegacyRaw);
  });
}

for (const closed of [false, true]) {
  test(`the actual protected321 release cannot erase added-sprite mastery while the candidate is ${closed ? "closed then reopened" : "open"}`, async () => {
    const storage = createStorage();
    let prior = createApp({ storage, html: protectedPriorHtml });
    const priorCatalog = plain(prior.evaluate("sprites"));
    const priorIds = new Set(priorCatalog.map(sprite => sprite.id));
    const priorKey = prior.evaluate("LS_KEY");
    assert.equal(priorCatalog.length, 321);
    markAndSave(prior, "zee-sprite");
    const priorRaw = storage.getItem(priorKey);
    if (closed) prior = null;

    let candidate = createApp({ storage });
    const candidateCatalog = plain(candidate.evaluate("sprites"));
    assert.deepEqual(candidateCatalog.filter(sprite => priorIds.has(sprite.id)), priorCatalog);
    const addedIds = candidateCatalog.filter(sprite => !priorIds.has(sprite.id)).map(sprite => sprite.id);
    assert.ok(addedIds.length > 0, "the candidate must extend the actual protected321 catalog");
    const candidateKey = candidate.evaluate("LS_KEY");
    assert.notEqual(candidateKey, priorKey);
    markAndSave(candidate, addedIds[0]);
    const candidateRaw = storage.getItem(candidateKey);
    if (closed) {
      candidate = null;
      prior = createApp({ storage, html: protectedPriorHtml });
    }

    // No storage event is delivered: the shipped older writer must recheck at edit/save time.
    const before = prior.card("water-sprite").dataset.state;
    await prior.card("water-sprite").dispatch("keydown", { key: "2" });
    assert.equal(prior.evaluate("saveLocal()"), false);
    assert.equal(prior.evaluate("protectedStorageBlocked"), true);
    assert.equal(prior.card("water-sprite").dataset.state, before);
    assert.equal(storage.getItem(priorKey), priorRaw);
    assert.equal(storage.getItem(candidateKey), candidateRaw);

    candidate = createApp({ storage });
    assert.equal(candidate.card(addedIds[0]).dataset.state, "mastered");
    assert.equal(candidate.card("zee-sprite").dataset.state, "mastered");
    assert.equal(candidate.card("water-sprite").dataset.state, "not-found");
    assert.equal(storage.getItem(candidateKey), candidateRaw);
  });
}

for (const [label, legacy] of [
  ["states", { version: 3, states: { "zee-sprite": "mastered", "future-sprite": "mastered" } }],
  ["checked", { version: 2, checked: { "zee-sprite": true, "future-sprite": true } }],
  ["overlay", { "water-sprites-cyan": true, "future-sprite": true }]
]) {
  test(`legacy ${label} containing an unknown future ID remains untouched and exports raw`, async () => {
    const raw = JSON.stringify(legacy);
    const storage = createStorage({ [LEGACY_KEY]: raw });
    const app = createApp({ storage });

    assertBlocked(app);
    assert.equal(storage.getItem(LEGACY_KEY), raw);
    assert.equal(storage.getItem(app.evaluate("LS_KEY")), null);
    assert.equal(app.card("zee-sprite").dataset.state, "not-found");
    await app.document.getElementById("exportFile").dispatch("click");
    assert.equal(await app.exportedBlobs[0].text(), raw);
    assert.equal(storage.getItem(LEGACY_KEY), raw);
  });
}

const invalidRecords = [
  ["empty", () => ""],
  ["malformed JSON", () => "{"],
  ["null", () => "null"],
  ["array", () => "[]"],
  ["missing envelope", () => JSON.stringify({ version: 3, states: { "zee-sprite": "mastered" } })],
  ["invalid state", ids => { const data = record(ids); data.states["zee-sprite"] = "complete"; return JSON.stringify(data); }],
  ["missing state", ids => { const data = record(ids); delete data.states["zee-sprite"]; return JSON.stringify(data); }],
  ["extra state", ids => { const data = record(ids); data.states["future-sprite"] = "mastered"; return JSON.stringify(data); }],
  ["wrong total", ids => { const data = record(ids); data.total -= 1; return JSON.stringify(data); }],
  ["inconsistent checked map", ids => { const data = record(ids); data.checked["zee-sprite"] = true; return JSON.stringify(data); }],
  ["newer storage schema", ids => { const data = record(ids); data.storageVersion = 2; return JSON.stringify(data); }],
  ["newer backup schema", ids => { const data = record(ids); data.version = 99; return JSON.stringify(data); }]
];

for (const [label, makeRaw] of invalidRecords) {
  test(`an existing protected record with ${label} never falls back to legacy or overwrites the raw data`, () => {
    const ids = catalogIds();
    const key = keyFor(ids);
    const raw = makeRaw(ids);
    const legacyRaw = JSON.stringify({ version: 3, states: { "zee-sprite": "mastered" } });
    const storage = createStorage({ [LEGACY_KEY]: legacyRaw, [key]: raw });
    const app = createApp({ storage });

    assertBlocked(app);
    assert.equal(app.card("zee-sprite").dataset.state, "not-found");
    assert.equal(app.evaluate("saveLocal()"), false);
    assert.equal(storage.getItem(key), raw);
    assert.equal(storage.getItem(LEGACY_KEY), legacyRaw);
  });
}

test("a protected key with the wrong manifest fingerprint blocks legacy fallback", () => {
  const ids = catalogIds();
  const wrongKey = `${PREFIX}v1:0000000000000000`;
  const raw = JSON.stringify(record(ids));
  const storage = createStorage({ [wrongKey]: raw, [LEGACY_KEY]: JSON.stringify({ "zee-sprite": true }) });
  const app = createApp({ storage });
  assertBlocked(app);
  assert.equal(storage.getItem(wrongKey), raw);
  assert.equal(storage.getItem(app.evaluate("LS_KEY")), null);
});

test("only a dominating older protected catalog migrates, with full replacement and no union", () => {
  const ids = catalogIds();
  const historicalIds = Array.from(createApp().evaluate('sprites.filter(sprite => sprite.seasons.includes("c7ms")).map(sprite => sprite.id)'));
  const olderIds = historicalIds.slice(0, 10);
  const newerIds = historicalIds.slice(0, 15);
  const olderRaw = JSON.stringify(record(olderIds, { "zee-sprite": "mastered" }));
  const newerRaw = JSON.stringify(record(newerIds, { "squiplash-sprite": "found" }));
  const storage = createStorage({ [keyFor(olderIds)]: olderRaw, [keyFor(newerIds)]: newerRaw });
  const app = createApp({ storage });

  assert.equal(app.evaluate("protectedStorageBlocked"), false);
  assert.equal(app.card("squiplash-sprite").dataset.state, "found");
  assert.equal(app.card("zee-sprite").dataset.state, "not-found");
  assert.equal(storage.getItem(keyFor(olderIds)), olderRaw);
  assert.equal(storage.getItem(keyFor(newerIds)), newerRaw);
  assert.equal(JSON.parse(storage.getItem(app.evaluate("LS_KEY"))).total, ids.length);
});

test("incomparable older protected catalogs block instead of choosing the larger count", () => {
  const ids = catalogIds();
  const leftIds = ids.slice(0, 10);
  const rightIds = ids.slice(10, 30);
  const leftRaw = JSON.stringify(record(leftIds));
  const rightRaw = JSON.stringify(record(rightIds));
  const storage = createStorage({ [keyFor(leftIds)]: leftRaw, [keyFor(rightIds)]: rightRaw });
  const app = createApp({ storage });
  assertBlocked(app);
  assert.equal(storage.getItem(app.evaluate("LS_KEY")), null);
  assert.equal(storage.getItem(keyFor(leftIds)), leftRaw);
  assert.equal(storage.getItem(keyFor(rightIds)), rightRaw);
});

test("an initialized catalog with its own record missing never remigrates an older subset", () => {
  const ids = catalogIds();
  const subsetIds = ids.slice(0, 15);
  const storage = createStorage({
    [INITIALIZED_KEY]: "1",
    [`${INITIALIZED_KEY}:${fingerprint(ids)}`]: "1",
    [keyFor(subsetIds)]: JSON.stringify(record(subsetIds, { "zee-sprite": "mastered" })),
    [LEGACY_KEY]: JSON.stringify({ "zee-sprite": true })
  });
  const app = createApp({ storage });
  assertBlocked(app);
  assert.equal(storage.getItem(keyFor(ids)), null);
});

test("a missing initialized intermediate catalog blocks older fallback until its snapshot arrives", async () => {
  const currentIds = catalogIds();
  const olderIds = JSON.parse(fs.readFileSync(new URL("./fixtures/2026-11-05-sprite-ids.json", import.meta.url), "utf8"));
  const intermediateIds = JSON.parse(fs.readFileSync(new URL("./fixtures/2026-11-14-sprite-ids.json", import.meta.url), "utf8"));
  const currentKey = keyFor(currentIds);
  const olderKey = keyFor(olderIds);
  const intermediateKey = keyFor(intermediateIds);
  const olderRaw = JSON.stringify(record(olderIds, { "water-sprite": "mastered" }));
  const storage = createStorage({
    [INITIALIZED_KEY]: "1",
    [`${INITIALIZED_KEY}:${fingerprint(olderIds)}`]: "1",
    [`${INITIALIZED_KEY}:${fingerprint(intermediateIds)}`]: "1",
    [olderKey]: olderRaw
  });
  const app = createApp({ storage });

  assert.equal(olderIds.length, 301);
  assert.equal(intermediateIds.length, 314);
  assertBlocked(app);
  assert.equal(app.card("water-sprite").dataset.state, "not-found");
  assert.equal(app.evaluate("saveLocal()"), false);
  assert.equal(storage.getItem(currentKey), null);
  assert.equal(storage.getItem(intermediateKey), null);
  assert.equal(storage.getItem(olderKey), olderRaw);
  await app.document.getElementById("exportFile").dispatch("click");
  assert.equal(await app.exportedBlobs[0].text(), olderRaw);

  const intermediateRaw = JSON.stringify(record(intermediateIds, { "halfpeel-d-sprite": "found" }));
  storage.setItem(intermediateKey, intermediateRaw);
  await app.dispatchWindow("storage", { key: intermediateKey, newValue: intermediateRaw, storageArea: storage });

  assert.equal(app.evaluate("protectedStorageBlocked"), false);
  assert.equal(app.card("water-sprite").dataset.state, "not-found");
  assert.equal(app.card("halfpeel-d-sprite").dataset.state, "found");
  assert.equal(app.card("zee-sprite").dataset.state, "not-found");
  const migrated = JSON.parse(storage.getItem(currentKey));
  assert.equal(migrated.total, currentIds.length);
  assert.equal(migrated.states["water-sprite"], "not-found");
  assert.equal(migrated.states["halfpeel-d-sprite"], "found");
  assert.equal(storage.getItem(olderKey), olderRaw);
  assert.equal(storage.getItem(intermediateKey), intermediateRaw);
});

test("an exact current snapshot stays authoritative when an older initialized generation is missing", () => {
  const currentIds = catalogIds();
  const olderIds = JSON.parse(fs.readFileSync(new URL("./fixtures/2026-11-05-sprite-ids.json", import.meta.url), "utf8"));
  const intermediateIds = JSON.parse(fs.readFileSync(new URL("./fixtures/2026-11-14-sprite-ids.json", import.meta.url), "utf8"));
  const currentKey = keyFor(currentIds);
  const olderKey = keyFor(olderIds);
  const currentRaw = JSON.stringify(record(currentIds, { "zee-sprite": "mastered" }));
  const olderRaw = JSON.stringify(record(olderIds, { "water-sprite": "mastered" }));
  const storage = createStorage({
    [INITIALIZED_KEY]: "1",
    [`${INITIALIZED_KEY}:${fingerprint(currentIds)}`]: "1",
    [`${INITIALIZED_KEY}:${fingerprint(intermediateIds)}`]: "1",
    [currentKey]: currentRaw,
    [olderKey]: olderRaw
  });
  const app = createApp({ storage });

  assert.equal(app.evaluate("protectedStorageBlocked"), false);
  assert.equal(app.card("zee-sprite").dataset.state, "mastered");
  assert.equal(app.card("water-sprite").dataset.state, "not-found");
  assert.equal(storage.getItem(currentKey), currentRaw);
  markAndSave(app, "water-sprite", "found");
  assert.equal(JSON.parse(storage.getItem(currentKey)).states["zee-sprite"], "mastered");
  assert.equal(storage.getItem(olderKey), olderRaw);
  assert.equal(storage.getItem(keyFor(intermediateIds)), null);
});

test("a failed migration writes markers first and preserves legacy progress for backup", async () => {
  const ids = catalogIds();
  const key = keyFor(ids);
  const legacyRaw = JSON.stringify({ version: 3, states: { "zee-sprite": "mastered" } });
  const storage = createStorage({ [LEGACY_KEY]: legacyRaw });
  const writes = [];
  const setItem = storage.setItem.bind(storage);
  storage.setItem = (name, value) => {
    writes.push(name);
    if (name === key) throw new Error("Test storage quota failure");
    setItem(name, value);
  };
  const app = createApp({ storage });

  assert.equal(storage.getItem(key), null);
  assert.equal(storage.getItem(LEGACY_KEY), legacyRaw);
  assert.ok(writes.indexOf(INITIALIZED_KEY) >= 0);
  assert.ok(writes.indexOf(`${INITIALIZED_KEY}:${fingerprint(ids)}`) >= 0);
  assert.ok(writes.indexOf(INITIALIZED_KEY) < writes.indexOf(key));
  assert.ok(writes.indexOf(`${INITIALIZED_KEY}:${fingerprint(ids)}`) < writes.indexOf(key));
  assert.equal(app.card("zee-sprite").dataset.state, "mastered");
  assert.match(app.document.getElementById("status").innerHTML, /Autosave failed/);
  assert.doesNotMatch(app.document.getElementById("status").innerHTML, /Loaded browser autosave|Migration completed|Migrated successfully/);
  await app.card("zee-sprite").dispatch("click");
  assertBlocked(app);
  assert.equal(app.card("zee-sprite").dataset.state, "mastered");
  await app.document.getElementById("exportFile").dispatch("click");
  assert.match(await app.exportedBlobs[0].text(), /zee-sprite/);
  assert.equal(storage.getItem(LEGACY_KEY), legacyRaw);
});

for (const operation of ["edit", "reset", "import", "saveLocal"]) {
  test(`a future catalog inserted without an event blocks ${operation} before replacing progress`, async () => {
    const storage = createStorage();
    const app = createApp({ storage });
    const ids = catalogIds(app);
    const key = app.evaluate("LS_KEY");
    markAndSave(app, "zee-sprite");
    const ownRaw = storage.getItem(key);
    const futureIds = [...ids, "future-sprite"];
    const futureKey = keyFor(futureIds);
    const futureRaw = JSON.stringify(record(futureIds, { "future-sprite": "mastered" }));
    storage.setItem(futureKey, futureRaw);

    if (operation === "edit") await app.card("zee-sprite").dispatch("click");
    if (operation === "reset") await app.document.getElementById("resetAll").dispatch("click");
    if (operation === "import") {
      const input = app.document.getElementById("importFile");
      input.files = [{ name: "replacement.json", text: async () => JSON.stringify({ version: 3, states: { "zee-sprite": "not-found" } }) }];
      await input.dispatch("change");
    }
    if (operation === "saveLocal") assert.equal(app.evaluate("saveLocal()"), false);

    assertBlocked(app);
    assert.equal(app.card("zee-sprite").dataset.state, "mastered");
    assert.equal(storage.getItem(key), ownRaw);
    assert.equal(storage.getItem(futureKey), futureRaw);
    await app.document.getElementById("exportFile").dispatch("click");
    assert.equal(app.exportedBlobs.length, 1);
    assert.match(await app.exportedBlobs[0].text(), /future-sprite/);
    assert.match(app.document.getElementById("status").innerHTML, /before editing|read.only|newer|protect/i);
    assert.equal(storage.getItem(futureKey), futureRaw);
  });
}

test("a newer protected namespace blocks persistence even without a storage event", () => {
  const app = createApp();
  const ids = catalogIds(app);
  const key = app.evaluate("LS_KEY");
  const ownRaw = app.localStorage.getItem(key);
  const futureKey = `${PREFIX}v2:${fingerprint(ids)}`;
  const future = record(ids);
  future.storageVersion = 2;
  const raw = JSON.stringify(future);
  app.localStorage.setItem(futureKey, raw);

  assert.equal(app.evaluate("saveLocal()"), false);
  assertBlocked(app);
  assert.equal(app.localStorage.getItem(key), ownRaw);
  assert.equal(app.localStorage.getItem(futureKey), raw);
});

test("blocked export retains a cached future snapshot after deletion and prefers newer raw bytes per key", async () => {
  const storage = createStorage();
  const app = createApp({ storage });
  markAndSave(app, "zee-sprite");
  const ownKey = app.evaluate("LS_KEY");
  const ownRaw = storage.getItem(ownKey);
  const currentIds = catalogIds(app);
  const futureIds = [...currentIds, "future-sprite"];
  const futureKey = keyFor(futureIds);
  const futureRaw = JSON.stringify(record(futureIds, { "zee-sprite": "mastered", "future-sprite": "mastered" }));
  storage.setItem(`${INITIALIZED_KEY}:${fingerprint(futureIds)}`, "1");
  storage.setItem(futureKey, futureRaw);
  await app.dispatchWindow("storage", { key: futureKey, newValue: futureRaw, storageArea: storage });
  assertBlocked(app);

  storage.removeItem(futureKey);
  await app.document.getElementById("exportFile").dispatch("click");
  const cachedExportRaw = await app.exportedBlobs[0].text();
  const cachedExport = JSON.parse(cachedExportRaw);
  assert.equal(cachedExportRaw, futureRaw);
  assert.deepEqual(cachedExport.catalogIds, [...futureIds].sort());
  assert.equal(cachedExport.states["future-sprite"], "mastered");
  assert.equal(cachedExport.total, futureIds.length);
  assert.equal(storage.getItem(futureKey), null);
  assert.equal(storage.getItem(ownKey), ownRaw);
  assertBlocked(app);

  const latestRaw = JSON.stringify(record(futureIds, { "zee-sprite": "mastered", "future-sprite": "not-found" }));
  storage.setItem(futureKey, latestRaw);
  await app.document.getElementById("exportFile").dispatch("click");
  assert.equal(await app.exportedBlobs[1].text(), latestRaw);
  assert.equal(storage.getItem(futureKey), latestRaw);
  assert.equal(storage.getItem(ownKey), ownRaw);
  assertBlocked(app);
});

test("a corrected exact-catalog snapshot recovers a blocked tab using the disk value", async () => {
  const ids = catalogIds();
  const key = keyFor(ids);
  const storage = createStorage({ [key]: "{" });
  const app = createApp({ storage });
  assertBlocked(app);
  const raw = JSON.stringify(record(ids, { "zee-sprite": "mastered" }));
  storage.setItem(key, raw);
  await app.dispatchWindow("storage", { key, newValue: "stale event payload", storageArea: storage });

  assert.equal(app.evaluate("protectedStorageBlocked"), false);
  assert.equal(app.card("zee-sprite").disabled, false);
  assert.equal(app.card("zee-sprite").dataset.state, "mastered");
  assert.equal(storage.getItem(key), raw);
});

test("marker hints during initialization do not block a tab before the complete snapshot arrives", async () => {
  const storage = createStorage();
  const app = createApp({ storage });
  const ids = catalogIds(app);
  const key = app.evaluate("LS_KEY");
  const catalogMarker = `${INITIALIZED_KEY}:${fingerprint(ids)}`;
  storage.clear();

  for (const marker of [INITIALIZED_KEY, catalogMarker]) {
    storage.setItem(marker, "1");
    await app.dispatchWindow("storage", { key: marker, newValue: "1", storageArea: storage });
    assert.equal(app.evaluate("protectedStorageBlocked"), false);
    assert.equal(app.card("zee-sprite").disabled, false);
    assert.equal(storage.getItem(key), null);
  }

  const raw = JSON.stringify(record(ids, { "zee-sprite": "mastered" }));
  storage.setItem(key, raw);
  await app.dispatchWindow("storage", { key, newValue: raw, storageArea: storage });
  assert.equal(app.evaluate("protectedStorageBlocked"), false);
  assert.equal(app.card("zee-sprite").dataset.state, "mastered");
  assert.equal(storage.getItem(key), raw);
});

test("a future family migrates the prior protected catalog without letting old tabs erase it", async () => {
  const storage = createStorage();
  const current = createApp({ storage });
  markAndSave(current, "zee-sprite");
  markAndSave(current, "water-sprite", "found");
  const oldKey = current.evaluate("LS_KEY");
  const oldRaw = storage.getItem(oldKey);
  const oldStates = JSON.parse(oldRaw).states;
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const futureHtml = html.replace("const MINI_SEASON_FAMILIES = [", 'const MINI_SEASON_FAMILIES = [\n      "Future Test",');
  const future = createApp({ storage, html: futureHtml });
  const futureKey = future.evaluate("LS_KEY");
  const futureIds = ["future-test-sprite", "fortune-future-test-sprite", "cursed-future-test-sprite"];

  assert.equal(future.evaluate("sprites.length"), catalogIds(current).length + 3);
  assert.notEqual(futureKey, oldKey);
  assert.equal(futureKey, keyFor(catalogIds(future)));
  for (const [id, state] of Object.entries(oldStates)) assert.equal(future.card(id).dataset.state, state);
  for (const id of futureIds) assert.equal(future.card(id).dataset.state, "not-found");
  assert.equal(storage.getItem(oldKey), oldRaw);
  markAndSave(future, "future-test-sprite");
  const futureRaw = storage.getItem(futureKey);

  await current.card("water-sprite").dispatch("click");
  assertBlocked(current);
  assert.equal(current.card("water-sprite").dataset.state, "found");
  assert.equal(storage.getItem(oldKey), oldRaw);
  assert.equal(storage.getItem(futureKey), futureRaw);
  const reopened = createApp({ storage, html: futureHtml });
  assert.equal(reopened.card("zee-sprite").dataset.state, "mastered");
  assert.equal(reopened.card("future-test-sprite").dataset.state, "mastered");
});

test("an older patched catalog cannot overwrite a newer namespace when it appears between read and write", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");
  const frozenCatalog = plain(createApp({ html: priorBundles[0].html }).evaluate("sprites"));
  const olderHtml = html.replace(/const sprites = \[[\s\S]*?\n    \];(?=\n    const spriteFamilies)/,
    `const sprites = ${JSON.stringify(frozenCatalog)};`);
  assert.notEqual(olderHtml, html);
  const storage = createStorage();
  const older = createApp({ storage, html: olderHtml });
  const olderIds = catalogIds(older);
  assert.equal(olderIds.length, 314);
  const olderKey = older.evaluate("LS_KEY");
  const newerIds = catalogIds();
  const newerKey = keyFor(newerIds);
  const newerRaw = JSON.stringify(record(newerIds, { "zee-sprite": "mastered" }));
  const setItem = storage.setItem.bind(storage);
  let inserted = false;
  storage.setItem = (key, value) => {
    if (key === olderKey && !inserted) {
      inserted = true;
      setItem(INITIALIZED_KEY, "1");
      setItem(`${INITIALIZED_KEY}:${fingerprint(newerIds)}`, "1");
      setItem(newerKey, newerRaw);
    }
    setItem(key, value);
  };

  assert.equal(older.evaluate("saveLocal()"), true);
  assert.equal(inserted, true);
  assert.notEqual(olderKey, newerKey);
  assert.equal(storage.getItem(newerKey), newerRaw);
  const current = createApp({ storage });
  assert.equal(current.card("zee-sprite").dataset.state, "mastered");
  assert.equal(current.evaluate("LS_KEY"), newerKey);
});
