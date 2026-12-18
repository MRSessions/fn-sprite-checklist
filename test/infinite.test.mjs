import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import { createApp, createStorage } from "./app-harness.mjs";

const predecessor = fs.readFileSync(new URL("./fixtures/2026-12-05-index.txt", import.meta.url), "utf8");
const historicalIds = JSON.parse(fs.readFileSync(new URL("./fixtures/2026-12-05-sprite-ids.json", import.meta.url), "utf8"));
const snapshot = app => JSON.parse(JSON.stringify(app.evaluate("currentData().states")));
const catalog = app => JSON.parse(JSON.stringify(app.evaluate("sprites")));
const newReleaseIds = Array.from({ length: 21 }, (_, index) => 340 + index).concat([362, 363, 364, 365, 367, 373, 374, 378, 379]);

test("adds the 30 verified Infinite identities and retains the complete historical catalog", () => {
  const previous = catalog(createApp({ html: predecessor }));
  const all = catalog(createApp());
  const added = all.filter(sprite => sprite.seasons.includes("c8s1"));

  assert.deepEqual(previous.map(sprite => sprite.id), historicalIds);
  assert.deepEqual(all.filter(sprite => !sprite.seasons.includes("c8s1")), previous);
  assert.deepEqual(added.map(sprite => sprite.sourceId).sort((a, b) => a - b), newReleaseIds);
  assert.equal(new Set(all.map(sprite => sprite.id)).size, 368);
  assert.equal(new Set(added.map(sprite => sprite.src)).size, 30);
  assert.equal(added.find(sprite => sprite.sourceId === 358).name, "Nox (Out of Time)");
  assert.equal(added.find(sprite => sprite.sourceId === 346).name, "Infinite Nox");
  assert.equal(added.find(sprite => sprite.sourceId === 353).family, "Burdie");
  for (const entry of added) {
    const image = fs.readFileSync(new URL("../" + entry.src, import.meta.url));
    assert.equal(image.subarray(0, 4).toString(), "RIFF", entry.id);
    assert.equal(image.subarray(8, 12).toString(), "WEBP", entry.id);
  }
});

test("migrates the deployed 338-sprite save and rejects stale edits before and after new marks", async () => {
  const storage = createStorage();
  const previous = createApp({ html: predecessor, storage });
  const original = Object.fromEntries(historicalIds.map((id, index) => [
    id, ["found", "mastered", "not-found"][index % 3]
  ]));
  assert.equal(previous.evaluate(`applyData({ version: 3, states: ${JSON.stringify(original)} }); saveLocal()`), true);
  const previousKey = previous.evaluate("LS_KEY");
  const preserved = storage.getItem(previousKey);
  let current = createApp({ storage });
  const key = current.evaluate("LS_KEY");
  assert.notEqual(previousKey, key);
  const additions = catalog(current).filter(sprite => sprite.seasons.includes("c8s1"));
  const before = snapshot(current);
  for (const [id, state] of Object.entries(original)) assert.equal(before[id], state, id);
  for (const { id } of additions) assert.equal(before[id], "not-found", id);

  // Simply opening the new release must block an old tab from writing, even before a new mark.
  assert.equal(previous.evaluate("saveLocal()"), false);
  assert.equal(storage.getItem(previousKey), preserved);

  await current.card("nox-sprite").dispatch("keydown", { key: "3" });
  await current.card("infinite-nox-sprite").dispatch("keydown", { key: "2" });
  const desired = snapshot(current);
  const newerRaw = storage.getItem(key);
  const olderRaw = JSON.parse(preserved);
  const stale = historicalIds[0];
  olderRaw.states[stale] = "not-found";
  olderRaw.checked[stale] = false;
  storage.setItem(previousKey, JSON.stringify(olderRaw));
  await current.dispatchWindow("storage", { key: previousKey, newValue: storage.getItem(previousKey), storageArea: storage });
  assert.deepEqual(snapshot(current), desired);
  assert.equal(storage.getItem(key), newerRaw);

  // Simulate a different older write while there is no new page to process a storage event.
  current = null;
  olderRaw.states[stale] = "mastered";
  olderRaw.checked[stale] = true;
  storage.setItem(previousKey, JSON.stringify(olderRaw));
  const reopened = createApp({ storage });
  assert.deepEqual(snapshot(reopened), desired);
  assert.equal(storage.getItem(key), newerRaw);
  assert.equal(reopened.card("nox-sprite").dataset.state, "mastered");
  assert.equal(reopened.card("infinite-nox-sprite").dataset.state, "found");
});
