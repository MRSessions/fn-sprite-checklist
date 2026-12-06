import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import { createApp, createStorage } from "./app-harness.mjs";

const catalogCount = app => app.evaluate("sprites.length");
const miniSeasonCount = app => app.evaluate('sprites.filter(sprite => sprite.seasons.includes("c7ms")).length');

function replacementData(app, states = {}) {
  const data = JSON.parse(JSON.stringify(app.evaluate("storageData()")));
  data.states = Object.fromEntries(data.catalogIds.map(id => [id, states[id] ?? "not-found"]));
  data.checked = Object.fromEntries(Object.entries(data.states).map(([id, state]) => [id, state !== "not-found"]));
  return data;
}

async function receiveReplacement(app, data) {
  const key = app.evaluate("LS_KEY");
  const oldValue = app.localStorage.getItem(key);
  const newValue = JSON.stringify(data);
  app.localStorage.setItem(key, newValue);
  await app.dispatchWindow("storage", {
    key, oldValue, newValue, storageArea: app.localStorage
  });
}

async function receiveSharedSave(app, storage) {
  const key = app.evaluate("LS_KEY");
  await app.dispatchWindow("storage", {
    key, newValue: storage.getItem(key), storageArea: storage
  });
}

test("applies a valid checklist update from another tab", async () => {
  const app = createApp();

  await receiveReplacement(app, replacementData(app, { "water-sprite": "mastered" }));

  assert.equal(app.card("water-sprite").dataset.state, "mastered");
  assert.match(app.document.getElementById("status").innerHTML, /another browser tab/);
});

test("ignores unrelated and legacy v1 storage events", async () => {
  const app = createApp();

  for (const key of ["unrelated-key", app.evaluate("LEGACY_LS_KEY")]) {
    const newValue = JSON.stringify({ version: 3, states: { "water-sprite": "mastered" } });
    app.localStorage.setItem(key, newValue);
    await app.dispatchWindow("storage", { key, newValue, storageArea: app.localStorage });
  }

  assert.equal(app.card("water-sprite").dataset.state, "not-found");
});

test("keeps current progress and blocks editing when a protected update is malformed", async () => {
  const app = createApp();
  app.evaluate('updateSpriteState(document.getElementById("water-sprite"), "found")');

  await receiveReplacement(app, replacementData(app, { "water-sprite": "invalid" }));

  assert.equal(app.card("water-sprite").dataset.state, "found");
  assert.equal(app.card("water-sprite").disabled, true);
  assert.equal(app.document.getElementById("resetAll").disabled, true);
  assert.equal(app.document.getElementById("importFileButton").disabled, true);
  assert.notEqual(app.document.getElementById("status").innerHTML, "");
});

test("syncs complete protected snapshots of 279 historical states and mixed-season progress", async () => {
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

  await receiveReplacement(app, replacementData(app, states));

  for (const [id, state] of Object.entries(states)) {
    assert.equal(app.card(id).dataset.state, state, `${id} receives its prior saved state`);
  }
  assert.equal(currentCards.every(card => card.dataset.state === "not-found"), true);
  assert.equal(app.document.getElementById("seasonFilter").value, "c7ms");
  assert.equal(app.document.getElementById("collectedCount").textContent, 0);
  assert.equal(app.document.getElementById("remainingCount").textContent, miniSeasonCount(app));

  const mixedStates = {
    ...states,
    [currentCards[0].id]: "found",
    [currentCards[1].id]: "mastered"
  };
  await receiveReplacement(app, replacementData(app, mixedStates));

  for (const [id, state] of Object.entries(mixedStates)) {
    assert.equal(app.card(id).dataset.state, state, `${id} receives its mixed-season state`);
  }
  assert.equal(app.document.getElementById("collectedCount").textContent, 2);
  assert.equal(app.document.getElementById("masteredCount").textContent, 1);
  assert.equal(app.document.getElementById("remainingCount").textContent, miniSeasonCount(app) - 2);

  const seasonFilter = app.document.getElementById("seasonFilter");
  seasonFilter.value = "all";
  await seasonFilter.dispatch("change");
  assert.equal(app.document.getElementById("collectedCount").textContent, 188);
  assert.equal(app.document.getElementById("masteredCount").textContent, 94);
  assert.equal(app.document.getElementById("remainingCount").textContent, catalogCount(app) - 188);
});

test("syncs a complete protected snapshot of 314 existing states without collecting the seven additions", async () => {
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
  app.document.getElementById("seasonFilter").value = "c7ms";
  assert.equal(previousIds.length, 314);
  for (const id of addedIds) {
    app.evaluate(`updateSpriteState(document.getElementById(${JSON.stringify(id)}), "mastered")`);
  }

  await receiveReplacement(app, replacementData(app, states));

  for (const [id, state] of Object.entries(states)) {
    assert.equal(app.card(id).dataset.state, state, `${id} receives its existing saved state`);
  }
  const sharedSave = JSON.parse(JSON.stringify(app.evaluate("currentData()")));
  assert.equal(sharedSave.version, 3);
  assert.equal(sharedSave.total, catalogCount(app));
  assert.equal(Object.keys(sharedSave.states).length, catalogCount(app));
  for (const [id, state] of Object.entries(states)) {
    assert.equal(sharedSave.states[id], state, `${id} remains in the shared save`);
  }
  for (const id of addedIds) {
    assert.equal(app.card(id).dataset.state, "not-found", `${id} is absent from the existing snapshot`);
    assert.equal(sharedSave.states[id], "not-found");
  }
  assert.equal(app.document.getElementById("seasonFilter").value, "c7ms");
  assert.match(app.document.getElementById("status").innerHTML, /another browser tab/);
});

test("same-catalog tabs replace explicit not-found states and scoped or All resets", async () => {
  const storage = createStorage();
  const first = createApp({ storage });
  const second = createApp({ storage });
  const key = first.evaluate("LS_KEY");
  assert.equal(second.evaluate("LS_KEY"), key);

  await first.card("halfpeel-d-sprite").dispatch("keydown", { key: "3" });
  await receiveSharedSave(second, storage);
  assert.equal(second.card("halfpeel-d-sprite").dataset.state, "mastered");

  await second.card("halfpeel-d-sprite").dispatch("keydown", { key: "1" });
  await receiveSharedSave(first, storage);
  assert.equal(first.card("halfpeel-d-sprite").dataset.state, "not-found");
  assert.equal(JSON.parse(storage.getItem(key)).checked["halfpeel-d-sprite"], false);

  await first.card("halfpeel-d-sprite").dispatch("keydown", { key: "3" });
  const firstSeason = first.document.getElementById("seasonFilter");
  firstSeason.value = "c7s3";
  await firstSeason.dispatch("change");
  await first.card("water-sprite").dispatch("keydown", { key: "3" });
  firstSeason.value = "c7ms";
  await firstSeason.dispatch("change");
  await receiveSharedSave(second, storage);

  await first.document.getElementById("resetAll").dispatch("click");
  await receiveSharedSave(second, storage);
  assert.equal(second.card("halfpeel-d-sprite").dataset.state, "not-found");
  assert.equal(second.card("water-sprite").dataset.state, "mastered");

  const secondSeason = second.document.getElementById("seasonFilter");
  secondSeason.value = "all";
  await secondSeason.dispatch("change");
  await second.document.getElementById("resetAll").dispatch("click");
  await receiveSharedSave(first, storage);
  const cleared = JSON.parse(storage.getItem(key));
  assert.equal(cleared.storageVersion, 1);
  assert.equal(cleared.total, catalogCount(first));
  assert.equal(cleared.catalogIds.length, catalogCount(first));
  assert.equal(Object.values(cleared.states).every(state => state === "not-found"), true);
  assert.equal(Object.values(cleared.checked).every(checked => checked === false), true);
  for (const app of [first, second]) {
    assert.equal(app.card("water-sprite").dataset.state, "not-found");
    assert.equal(app.card("halfpeel-d-sprite").dataset.state, "not-found");
  }
});

test("same-catalog tabs replace imports, block missing protected saves, and honor full storage clear", async () => {
  const storage = createStorage();
  const first = createApp({ storage });
  const second = createApp({ storage });
  const key = first.evaluate("LS_KEY");
  const legacyKey = first.evaluate("LEGACY_LS_KEY");
  const markerKey = first.evaluate("INITIALIZED_LS_KEY");
  const catalogMarkerKey = first.evaluate("CATALOG_INITIALIZED_LS_KEY");
  const legacyValue = JSON.stringify({ version: 3, states: { "water-sprite": "mastered" } });

  const season = first.document.getElementById("seasonFilter");
  season.value = "c7s3";
  await season.dispatch("change");
  await first.card("water-sprite").dispatch("keydown", { key: "3" });
  season.value = "c7ms";
  await season.dispatch("change");
  await first.card("halfpeel-d-sprite").dispatch("keydown", { key: "3" });
  await receiveSharedSave(second, storage);
  storage.setItem(legacyKey, legacyValue);

  const input = first.document.getElementById("importFile");
  input.files = [{
    name: "replacement.json",
    text: async () => JSON.stringify({
      version: 3, states: { "water-sprite": "not-found", "zee-sprite": "found" }
    })
  }];
  await input.dispatch("change");
  await receiveSharedSave(second, storage);
  for (const app of [first, second]) {
    assert.equal(app.card("water-sprite").dataset.state, "not-found");
    assert.equal(app.card("halfpeel-d-sprite").dataset.state, "not-found");
    assert.equal(app.card("zee-sprite").dataset.state, "found");
  }
  assert.notEqual(storage.getItem(markerKey), null);
  assert.notEqual(storage.getItem(catalogMarkerKey), null);

  storage.removeItem(key);
  for (const app of [first, second]) {
    await receiveSharedSave(app, storage);
    assert.equal(app.card("zee-sprite").disabled, true);
    assert.equal(app.document.getElementById("resetAll").disabled, true);
    assert.equal(app.document.getElementById("importFileButton").disabled, true);
    const before = JSON.parse(JSON.stringify(app.evaluate("currentData().states")));
    await app.card("zee-sprite").dispatch("keydown", { key: "3" });
    await app.document.getElementById("resetAll").dispatch("click");
    const blockedInput = app.document.getElementById("importFile");
    blockedInput.files = [{
      name: "blocked.json",
      text: async () => JSON.stringify({ version: 3, states: { "zee-sprite": "mastered" } })
    }];
    await blockedInput.dispatch("change");
    assert.deepEqual(JSON.parse(JSON.stringify(app.evaluate("currentData().states"))), before);
  }
  assert.equal(storage.getItem(key), null);
  assert.equal(storage.getItem(legacyKey), legacyValue);

  storage.clear();
  for (const app of [first, second]) {
    await app.dispatchWindow("storage", { key: null, newValue: null, storageArea: storage });
    assert.equal(app.document.querySelectorAll(".sprite-card").every(card => card.dataset.state === "not-found"), true);
    assert.equal(app.card("zee-sprite").disabled, false);
  }
  const empty = JSON.parse(storage.getItem(key));
  assert.equal(empty.storageVersion, 1);
  assert.equal(empty.total, catalogCount(first));
  assert.equal(empty.catalogIds.length, catalogCount(first));
  assert.equal(Object.values(empty.states).every(state => state === "not-found"), true);
  assert.notEqual(storage.getItem(markerKey), null);
  assert.notEqual(storage.getItem(catalogMarkerKey), null);

  await first.card("zee-sprite").dispatch("keydown", { key: "2" });
  await receiveSharedSave(second, storage);
  assert.equal(second.card("zee-sprite").dataset.state, "found");
  assert.equal(second.card("water-sprite").dataset.state, "not-found");
  assert.equal(JSON.parse(storage.getItem(key)).states["zee-sprite"], "found");
});

test("Mini and All resets survive reload without resurrecting the actual protected 321-sprite save", async () => {
  const previousIds = JSON.parse(fs.readFileSync(
    new URL("./fixtures/2026-11-21-sprite-ids.json", import.meta.url), "utf8"
  ));
  const previousHtml = fs.readFileSync(new URL("./fixtures/2026-11-16-index.txt", import.meta.url), "utf8");
  const storage = createStorage();
  const previous = createApp({ storage, html: previousHtml });
  const states = Object.fromEntries(previousIds.map((id, index) => [
    id, ["not-found", "found", "mastered"][index % 3]
  ]));
  states["zee-sprite"] = "mastered";
  states["jackrabbit-sprite"] = "mastered";
  states["water-sprite"] = "mastered";
  assert.equal(previousIds.length, 321);
  assert.deepEqual(Array.from(previous.evaluate("sprites.map(sprite => sprite.id)")), previousIds);
  assert.equal(previous.evaluate(`applyData(${JSON.stringify({ version: 3, total: 321, states })}); saveLocal()`), true);
  const previousKey = previous.evaluate("LS_KEY");
  const previousRaw = storage.getItem(previousKey);
  assert.notEqual(previousRaw, null);

  const app = createApp({ storage });
  app.document.getElementById("seasonFilter").value = "c7ms";
  const key = app.evaluate("LS_KEY");
  const knownIds = new Set(previousIds);
  const addedIds = Array.from(app.evaluate("sprites.map(sprite => sprite.id)"))
    .filter(id => !knownIds.has(id));
  const miniIds = Array.from(app.evaluate('sprites.filter(sprite => sprite.seasons.includes("c7ms")).map(sprite => sprite.id)'));
  assert.notEqual(key, previousKey);
  assert.ok(addedIds.length > 0);
  for (const [id, state] of Object.entries(states)) assert.equal(app.card(id).dataset.state, state);
  for (const id of addedIds) assert.equal(app.card(id).dataset.state, "not-found");
  await app.card(addedIds.find(id => miniIds.includes(id))).dispatch("keydown", { key: "3" });
  assert.equal(app.document.getElementById("seasonFilter").value, "c7ms");
  await app.document.getElementById("resetAll").dispatch("click");
  for (const id of miniIds) assert.equal(app.card(id).dataset.state, "not-found");
  assert.equal(app.card("jackrabbit-sprite").dataset.state, "mastered");
  assert.equal(app.card("water-sprite").dataset.state, "mastered");
  assert.equal(storage.getItem(previousKey), previousRaw);

  const reloaded = createApp({ storage });
  assert.equal(reloaded.evaluate("LS_KEY"), key);
  for (const id of miniIds) assert.equal(reloaded.card(id).dataset.state, "not-found", `${id} stays reset after reload`);
  assert.equal(reloaded.card("jackrabbit-sprite").dataset.state, "mastered");
  assert.equal(reloaded.card("water-sprite").dataset.state, "mastered");
  const season = reloaded.document.getElementById("seasonFilter");
  season.value = "all";
  await season.dispatch("change");
  await reloaded.document.getElementById("resetAll").dispatch("click");
  const afterAllReset = createApp({ storage });
  assert.equal(afterAllReset.document.querySelectorAll(".sprite-card").every(card => card.dataset.state === "not-found"), true);
  assert.equal(Object.values(JSON.parse(storage.getItem(key)).states).every(state => state === "not-found"), true);
  assert.doesNotThrow(() => afterAllReset.evaluate("readProtectedData(LS_KEY, localStorage.getItem(LS_KEY))"));
  assert.equal(storage.getItem(previousKey), previousRaw);
  assert.equal(JSON.parse(previousRaw).states["zee-sprite"], "mastered");
});
