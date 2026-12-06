import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import { createApp, createStorage } from "./app-harness.mjs";

const catalogCount = app => app.evaluate("sprites.length");
const miniSeasonCount = app => app.evaluate('sprites.filter(sprite => sprite.seasons.includes("c7ms")).length');

test("rejects empty and unrelated backup objects", () => {
  const app = createApp();
  assert.throws(() => app.evaluate("validateImportData({})"), /recognized sprites/);
  assert.throws(() => app.evaluate('validateImportData({ unrelated: "data" })'), /recognized sprites/);
});

test("rejects malformed and unsupported backup data", () => {
  const app = createApp();
  assert.throws(
    () => app.evaluate('validateImportData({ version: 3, states: { "water-sprite": "complete" } })'),
    /invalid state/
  );
  assert.throws(
    () => app.evaluate('validateImportData({ version: 99, states: { "water-sprite": "found" } })'),
    /not supported/
  );
});

test("rejects an unknown sprite atomically before confirming a public v3 import", async () => {
  let confirmations = 0;
  const app = createApp({ confirm: () => { confirmations += 1; return true; } });
  await app.card("zee-sprite").dispatch("keydown", { key: "3" });
  const key = app.evaluate("LS_KEY");
  const rawBefore = app.localStorage.getItem(key);
  const statesBefore = JSON.parse(JSON.stringify(app.evaluate("currentData().states")));
  assert.notEqual(rawBefore, null);
  assert.equal(statesBefore["zee-sprite"], "mastered");

  const input = app.document.getElementById("importFile");
  input.files = [{
    name: "newer-catalog-backup.json",
    text: async () => JSON.stringify({
      version: 3,
      states: { "zee-sprite": "not-found", "future-sprite": "mastered" }
    })
  }];
  await input.dispatch("change");

  assert.equal(confirmations, 0);
  assert.equal(app.card("zee-sprite").dataset.state, "mastered");
  assert.deepEqual(JSON.parse(JSON.stringify(app.evaluate("currentData().states"))), statesBefore);
  assert.equal(app.localStorage.getItem(key), rawBefore);
  assert.match(app.document.getElementById("status").innerHTML, /Import failed:.*sprites absent from this tab/);
});

test("rejects a future protected storage version atomically despite public backup version 3", async () => {
  let confirmations = 0;
  const app = createApp({ confirm: () => { confirmations += 1; return true; } });
  await app.card("zee-sprite").dispatch("keydown", { key: "3" });
  const key = app.evaluate("LS_KEY");
  const rawBefore = app.localStorage.getItem(key);
  const statesBefore = JSON.parse(JSON.stringify(app.evaluate("currentData().states")));
  const envelope = JSON.parse(JSON.stringify(app.evaluate("storageData()")));
  envelope.storageVersion = 2;
  envelope.states["zee-sprite"] = "not-found";
  envelope.checked["zee-sprite"] = false;
  assert.equal(envelope.version, 3);

  const input = app.document.getElementById("importFile");
  input.files = [{ name: "future-protected.json", text: async () => JSON.stringify(envelope) }];
  await input.dispatch("change");

  assert.equal(confirmations, 0);
  assert.equal(app.card("zee-sprite").dataset.state, "mastered");
  assert.deepEqual(JSON.parse(JSON.stringify(app.evaluate("currentData().states"))), statesBefore);
  assert.equal(app.localStorage.getItem(key), rawBefore);
  assert.match(app.document.getElementById("status").innerHTML, /Import failed:.*newer checklist version/);
});

test("imports a complete supported protected envelope as an intentional full replacement", async () => {
  let confirmations = 0;
  const app = createApp({ confirm: () => { confirmations += 1; return true; } });
  await app.card("zee-sprite").dispatch("keydown", { key: "3" });
  const envelope = JSON.parse(JSON.stringify(app.evaluate("storageData()")));
  envelope.states["zee-sprite"] = "not-found";
  envelope.checked["zee-sprite"] = false;
  envelope.states["water-sprite"] = "found";
  envelope.checked["water-sprite"] = true;
  const input = app.document.getElementById("importFile");
  input.files = [{ name: "supported-protected.json", text: async () => JSON.stringify(envelope) }];

  await input.dispatch("change");

  assert.equal(confirmations, 1);
  assert.equal(app.card("zee-sprite").dataset.state, "not-found");
  assert.equal(app.card("water-sprite").dataset.state, "found");
  assert.deepEqual(JSON.parse(JSON.stringify(app.evaluate("currentData().states"))), envelope.states);
  const saved = JSON.parse(app.localStorage.getItem(app.evaluate("LS_KEY")));
  assert.equal(saved.version, 3);
  assert.equal(saved.storageVersion, 1);
  assert.equal(saved.total, envelope.catalogIds.length);
  assert.deepEqual(saved.catalogIds, envelope.catalogIds);
  assert.deepEqual(saved.states, envelope.states);
  assert.deepEqual(saved.checked, envelope.checked);
  assert.doesNotThrow(() => app.evaluate("readProtectedData(LS_KEY, localStorage.getItem(LS_KEY))"));
});

test("rejects an incomplete protected envelope atomically instead of treating it as a partial public backup", async () => {
  let confirmations = 0;
  const app = createApp({ confirm: () => { confirmations += 1; return true; } });
  await app.card("zee-sprite").dispatch("keydown", { key: "3" });
  const key = app.evaluate("LS_KEY");
  const rawBefore = app.localStorage.getItem(key);
  const statesBefore = JSON.parse(JSON.stringify(app.evaluate("currentData().states")));
  const envelope = JSON.parse(JSON.stringify(app.evaluate("storageData()")));
  envelope.states = { "zee-sprite": "not-found" };
  delete envelope.checked;
  assert.equal(envelope.storageVersion, 1);
  assert.equal(envelope.catalogIds.length, app.evaluate("sprites.length"));

  const input = app.document.getElementById("importFile");
  input.files = [{ name: "partial-protected.json", text: async () => JSON.stringify(envelope) }];
  await input.dispatch("change");

  assert.equal(confirmations, 0);
  assert.equal(app.card("zee-sprite").dataset.state, "mastered");
  assert.deepEqual(JSON.parse(JSON.stringify(app.evaluate("currentData().states"))), statesBefore);
  assert.equal(app.localStorage.getItem(key), rawBefore);
  assert.match(app.document.getElementById("status").innerHTML, /Import failed:.*incomplete or invalid states/);
});

test("accepts current and legacy backups and calculates replacement totals", () => {
  const app = createApp();
  assert.doesNotThrow(() => app.evaluate(`validateImportData({
    version: 3,
    states: { "water-sprite": "found", "gold-water-sprite": "mastered" }
  })`));
  assert.deepEqual(
    { ...app.evaluate(`importedProgressCounts({
      version: 3,
      states: { "water-sprite": "found", "gold-water-sprite": "mastered" }
    })`) },
    { collected: 2, mastered: 1 }
  );
  assert.doesNotThrow(() => app.evaluate('validateImportData({ "water-sprites-cyan": true })'));
});

test("canceling a valid import leaves current progress unchanged", async () => {
  const app = createApp({ confirm: () => false });
  app.evaluate('updateSpriteState(document.getElementById("water-sprite"), "mastered")');
  const input = app.document.getElementById("importFile");
  input.files = [{
    name: "replacement.json",
    text: async () => JSON.stringify({ version: 3, states: { "water-sprite": "not-found" } })
  }];

  await input.dispatch("change");

  assert.equal(app.card("water-sprite").dataset.state, "mastered");
  assert.match(app.document.getElementById("status").innerHTML, /Import canceled/);
});

test("confirming a valid import applies and saves the replacement", async () => {
  const app = createApp();
  const input = app.document.getElementById("importFile");
  input.files = [{
    name: "replacement.json",
    text: async () => JSON.stringify({
      version: 3,
      states: { "water-sprite": "found", "gold-water-sprite": "mastered" }
    })
  }];

  await input.dispatch("change");

  assert.equal(app.card("water-sprite").dataset.state, "found");
  assert.equal(app.card("gold-water-sprite").dataset.state, "mastered");
  const saved = JSON.parse(app.localStorage.getItem(app.evaluate("LS_KEY")));
  assert.equal(saved.states["water-sprite"], "found");
  assert.equal(saved.states["gold-water-sprite"], "mastered");
});

test("imports and exports all 279 prior states while new-season sprites start uncollected", async () => {
  const previousIds = JSON.parse(fs.readFileSync(
    new URL("./fixtures/2026-10-15-sprite-ids.json", import.meta.url), "utf8"
  ));
  const states = Object.fromEntries(previousIds.map((id, index) => [
    id, ["not-found", "found", "mastered"][index % 3]
  ]));
  const app = createApp();
  app.document.getElementById("seasonFilter").value = "c7ms";
  const currentCards = app.document.querySelectorAll(".sprite-card")
    .filter(card => card.dataset.seasons.split(/\s+/).includes("c7ms"));
  assert.equal(previousIds.length, 279);
  assert.equal(currentCards.length, miniSeasonCount(app));
  app.evaluate(`updateSpriteState(document.getElementById(${JSON.stringify(currentCards[0].id)}), "mastered")`);

  const input = app.document.getElementById("importFile");
  input.files = [{
    name: "prior-season-backup.json",
    text: async () => JSON.stringify({ version: 3, total: 279, states })
  }];
  await input.dispatch("change");

  const saved = JSON.parse(app.localStorage.getItem(app.evaluate("LS_KEY")));
  assert.equal(saved.version, 3);
  assert.equal(saved.total, catalogCount(app));
  assert.equal(Object.keys(saved.states).length, catalogCount(app));
  for (const [id, state] of Object.entries(states)) {
    assert.equal(app.card(id).dataset.state, state, `${id} imported its prior state`);
    assert.equal(saved.states[id], state, `${id} saved its prior state`);
  }
  for (const card of currentCards) {
    assert.equal(card.dataset.state, "not-found", `${card.id} is absent from the prior backup`);
    assert.equal(saved.states[card.id], "not-found");
  }
  assert.equal(app.document.getElementById("collectedCount").textContent, 0);
  assert.equal(app.document.getElementById("remainingCount").textContent, miniSeasonCount(app));

  await app.document.getElementById("exportFile").dispatch("click");
  assert.equal(app.exportedBlobs.length, 1);
  const exported = JSON.parse(await app.exportedBlobs[0].text());
  assert.equal(exported.version, 3);
  assert.equal(Object.hasOwn(exported, "storageVersion"), false);
  assert.equal(Object.hasOwn(exported, "catalogIds"), false);
  assert.equal(exported.total, catalogCount(app));
  assert.deepEqual(exported.states, saved.states);
  assert.deepEqual(exported.checked, saved.checked);

  const restored = createApp();
  const restoredInput = restored.document.getElementById("importFile");
  restoredInput.files = [{
    name: "exported-backup.json",
    text: async () => JSON.stringify(exported)
  }];
  await restoredInput.dispatch("change");
  for (const [id, state] of Object.entries(exported.states)) {
    assert.equal(restored.card(id).dataset.state, state, `${id} survives the export/import round trip`);
  }
});

test("imports and exports all 314 existing states while the seven additions start uncollected", async () => {
  const previousIds = JSON.parse(fs.readFileSync(
    new URL("./fixtures/2026-11-14-sprite-ids.json", import.meta.url), "utf8"
  ));
  const addedIds = [
    "squiplash-sprite", "fortune-squiplash-sprite", "cursed-squiplash-sprite",
    "mini-miku-sprite", "fortune-mini-miku-sprite", "cursed-mini-miku-sprite", "zee-sprite"
  ];
  const states = Object.fromEntries(previousIds.map((id, index) => [
    id, ["not-found", "found", "mastered"][index % 3]
  ]));
  const app = createApp();
  assert.equal(previousIds.length, 314);
  for (const id of addedIds) {
    app.evaluate(`updateSpriteState(document.getElementById(${JSON.stringify(id)}), "mastered")`);
  }
  const input = app.document.getElementById("importFile");
  input.files = [{
    name: "314-sprite-backup.json",
    text: async () => JSON.stringify({ version: 3, total: 314, states })
  }];

  await input.dispatch("change");

  const saved = JSON.parse(app.localStorage.getItem(app.evaluate("LS_KEY")));
  assert.equal(saved.version, 3);
  assert.equal(saved.total, catalogCount(app));
  assert.equal(Object.keys(saved.states).length, catalogCount(app));
  for (const [id, state] of Object.entries(states)) {
    assert.equal(app.card(id).dataset.state, state, `${id} imports its existing state`);
    assert.equal(saved.states[id], state, `${id} retains its saved state`);
  }
  for (const id of addedIds) {
    assert.equal(app.card(id).dataset.state, "not-found", `${id} is absent from the existing backup`);
    assert.equal(saved.states[id], "not-found");
  }

  await app.document.getElementById("exportFile").dispatch("click");
  assert.equal(app.exportedBlobs.length, 1);
  const exported = JSON.parse(await app.exportedBlobs[0].text());
  assert.equal(exported.version, 3);
  assert.equal(Object.hasOwn(exported, "storageVersion"), false);
  assert.equal(Object.hasOwn(exported, "catalogIds"), false);
  assert.equal(exported.total, catalogCount(app));
  assert.deepEqual(exported.states, saved.states);
  assert.deepEqual(exported.checked, saved.checked);

  const restored = createApp();
  const restoredInput = restored.document.getElementById("importFile");
  restoredInput.files = [{
    name: "current-catalog-export.json",
    text: async () => JSON.stringify(exported)
  }];
  await restoredInput.dispatch("change");
  for (const [id, state] of Object.entries(exported.states)) {
    assert.equal(restored.card(id).dataset.state, state, `${id} survives the current export/import round trip`);
  }
});

test("migrates the actual protected 321-sprite save and intentionally replaces newer marks through imports", async () => {
  const previousIds = JSON.parse(fs.readFileSync(
    new URL("./fixtures/2026-11-21-sprite-ids.json", import.meta.url), "utf8"
  ));
  const previousHtml = fs.readFileSync(new URL("./fixtures/2026-11-16-index.txt", import.meta.url), "utf8");
  const storage = createStorage();
  const previous = createApp({ storage, html: previousHtml });
  const states = Object.fromEntries(previousIds.map((id, index) => [
    id, ["not-found", "found", "mastered"][index % 3]
  ]));
  assert.equal(previousIds.length, 321);
  assert.deepEqual(Array.from(previous.evaluate("sprites.map(sprite => sprite.id)")), previousIds);
  assert.equal(previous.evaluate(`applyData(${JSON.stringify({ version: 3, total: 321, states })}); saveLocal()`), true);
  const previousKey = previous.evaluate("LS_KEY");
  const previousRaw = storage.getItem(previousKey);
  assert.notEqual(previousRaw, null);
  assert.deepEqual(JSON.parse(previousRaw).states, states);
  await previous.document.getElementById("exportFile").dispatch("click");
  const previousExport = JSON.parse(await previous.exportedBlobs[0].text());
  assert.equal(previousExport.version, 3);
  assert.equal(previousExport.total, 321);

  const app = createApp({ storage });
  const key = app.evaluate("LS_KEY");
  const knownIds = new Set(previousIds);
  const addedIds = Array.from(app.evaluate("sprites.map(sprite => sprite.id)"))
    .filter(id => !knownIds.has(id));
  assert.notEqual(key, previousKey);
  assert.ok(addedIds.length > 0);
  for (const [id, state] of Object.entries(states)) {
    assert.equal(app.card(id).dataset.state, state, `${id} migrates from the real protected producer`);
  }
  for (const id of addedIds) assert.equal(app.card(id).dataset.state, "not-found");
  assert.equal(JSON.parse(storage.getItem(key)).total, catalogCount(app));

  await app.card(addedIds[0]).dispatch("keydown", { key: "3" });
  assert.equal(app.card(addedIds[0]).dataset.state, "mastered");
  const input = app.document.getElementById("importFile");
  input.files = [{ name: "actual-321-backup.json", text: async () => JSON.stringify(previousExport) }];
  await input.dispatch("change");
  for (const [id, state] of Object.entries(states)) assert.equal(app.card(id).dataset.state, state);
  for (const id of addedIds) assert.equal(app.card(id).dataset.state, "not-found", `${id} resets on intentional older import`);

  await app.document.getElementById("exportFile").dispatch("click");
  const exported = JSON.parse(await app.exportedBlobs[0].text());
  assert.equal(exported.version, 3);
  assert.equal(exported.total, catalogCount(app));
  assert.equal(Object.hasOwn(exported, "storageVersion"), false);
  assert.equal(Object.hasOwn(exported, "catalogIds"), false);
  const restored = createApp();
  await restored.card(previousIds[0]).dispatch("keydown", { key: "3" });
  await restored.card(addedIds[0]).dispatch("keydown", { key: "3" });
  assert.equal(exported.states[previousIds[0]], "not-found");
  assert.equal(exported.states[addedIds[0]], "not-found");
  const restoredInput = restored.document.getElementById("importFile");
  restoredInput.files = [{ name: "current-catalog-backup.json", text: async () => JSON.stringify(exported) }];
  await restoredInput.dispatch("change");
  assert.deepEqual(JSON.parse(JSON.stringify(restored.evaluate("currentData().states"))), exported.states);
  assert.doesNotThrow(() => restored.evaluate("readProtectedData(LS_KEY, localStorage.getItem(LS_KEY))"));
  assert.equal(storage.getItem(previousKey), previousRaw);
});
