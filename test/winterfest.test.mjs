import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import { createApp, createStorage } from "./app-harness.mjs";

const fixture = file => fs.readFileSync(new URL(`./fixtures/2026-12-17-pre-winterfest-${file}`, import.meta.url), "utf8");
const predecessor = fixture("index.txt");
const release = fs.readFileSync(new URL("./fixtures/2026-12-18-pre-frozen-nox-index.txt", import.meta.url), "utf8");
const priorIds = JSON.parse(fixture("ids.json"));
const read = (app, js) => JSON.parse(JSON.stringify(app.evaluate(js)));
const additions = [
  ["pepp-sprite", 362], ["infinite-pepp-sprite", 363],
  ["glitch-sprite", 364], ["infinite-glitch-sprite", 365],
  ["chiri-sprite", 373], ["infinite-chiri-sprite", 374],
  ["snowbud-sprite", 378], ["infinite-snowbud-sprite", 379]
];

test("appends only the eight released Winterfest identities and preserves the live predecessor", () => {
  const previous = read(createApp({ html: predecessor }), "sprites");
  const all = read(createApp({ html: release }), "sprites");
  const currentById = new Map(all.map(row => [row.id, row]));
  assert.equal(priorIds.length, 359);
  assert.deepEqual(previous.map(row => row.id), priorIds);
  assert.deepEqual(priorIds.map(id => currentById.get(id)), previous);
  assert.deepEqual(all.filter(row => !priorIds.includes(row.id)).map(row => [row.id, row.sourceId]), additions);
  assert.deepEqual(all.filter(row => priorIds.includes(row.id)).map(row => row.id), priorIds);
});

test("migrates the actual 359-card release and rejects stale saves in open and reopened tabs", async () => {
  const storage = createStorage();
  const old = createApp({ html: predecessor, storage });
  const original = Object.fromEntries(priorIds.map((id, i) => [id, ["found", "mastered", "not-found"][i % 3]]));
  original["cammo-sprite"] = "mastered";
  original["infinite-cammo-sprite"] = "found";
  original["water-sprite"] = "mastered";
  assert.equal(old.evaluate(`applyData({ version: 3, states: ${JSON.stringify(original)} }); saveLocal()`), true);
  const oldKey = old.evaluate("LS_KEY");
  const raw = storage.getItem(oldKey);
  let next = createApp({ html: release, storage });
  const key = next.evaluate("LS_KEY");
  assert.notEqual(key, oldKey);
  const expected = { ...original, ...Object.fromEntries(additions.map(([id]) => [id, "not-found"])) };
  assert.deepEqual(read(next, "currentData().states"), expected);
  assert.equal(old.evaluate("saveLocal()"), false);
  assert.equal(storage.getItem(oldKey), raw);

  await next.card("snowbud-sprite").dispatch("keydown", { key: "3" });
  expected["snowbud-sprite"] = "mastered";
  assert.deepEqual(read(next, "currentData().states"), expected);
  const protectedRaw = storage.getItem(key);
  const stale = JSON.parse(raw);
  stale.states["cammo-sprite"] = "not-found";
  stale.checked["cammo-sprite"] = false;
  storage.setItem(oldKey, JSON.stringify(stale));
  await next.dispatchWindow("storage", { key: oldKey, newValue: storage.getItem(oldKey), storageArea: storage });
  assert.deepEqual(read(next, "currentData().states"), expected);
  next = null;
  stale.states["water-sprite"] = "found";
  storage.setItem(oldKey, JSON.stringify(stale));
  assert.deepEqual(read(createApp({ html: release, storage }), "currentData().states"), expected);
  assert.equal(storage.getItem(key), protectedRaw);
});
