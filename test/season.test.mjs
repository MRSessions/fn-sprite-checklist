import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import { createApp } from "./app-harness.mjs";

const SAVE_KEY = "fortnite-sprite-checklist:v1";
const RETURNING_IDS = [
  ...["water", "ghost", "zero-point", "aura", "air", "seven", "peely"].flatMap(family =>
    ["", "gold-", "gummy-", "galaxy-"].map(prefix => `${prefix}${family}-sprite`)),
  ...["water", "ghost", "zero-point", "air", "seven", "peely"].map(family => `holofoil-${family}-sprite`),
  "quack-water-sprite", "gem-water-sprite", "cube-zero-point-sprite",
  "quack-zero-point-sprite", "gem-zero-point-sprite", "gem-aura-sprite"
].sort();

const visibleIds = app => app.document.querySelectorAll(".sprite-card").filter(card => !card.hidden).map(card => card.id);

async function selectSeason(app, value) {
  const select = app.document.getElementById("seasonFilter");
  assert.ok(select.options.some(option => option.value === value), value);
  select.value = value;
  await select.dispatch("change");
}

test("defaults to 29 new and 40 returning sprites with each original identity counted once", async () => {
  const app = createApp();
  const current = visibleIds(app);
  assert.equal(app.document.getElementById("seasonFilter").value, "current");
  assert.equal(current.length, 69);
  assert.equal(app.document.getElementById("remainingCount").textContent, 69);
  assert.match(app.document.getElementById("filterSummary").innerHTML, /of <b>69<\/b>/);
  assert.match(app.document.getElementById("filterSummary").innerHTML, /Infinite Season 1/);
  assert.match(app.document.getElementById("filterSummary").innerHTML, /Chapter 7 Season 3/);
  assert.equal(app.document.querySelectorAll(".sprite-group").filter(group => !group.hidden).length, 21);

  await selectSeason(app, "c8s1");
  const newIds = visibleIds(app);
  assert.equal(newIds.length, 29);
  assert.ok(newIds.every(id => app.card(id).dataset.seasons === "c8s1"));
  assert.equal(app.document.getElementById("remainingCount").textContent, 29);
  assert.match(app.document.getElementById("filterSummary").innerHTML, /of <b>29<\/b>/);
  assert.equal(app.document.querySelectorAll(".sprite-group").filter(group => !group.hidden).length, 14);

  await selectSeason(app, "returning");
  assert.deepEqual(visibleIds(app).sort(), RETURNING_IDS);
  assert.ok(RETURNING_IDS.every(id => app.card(id).dataset.seasons === "c7s3"));
  assert.equal(app.card("peely-sprite").querySelector(".sprite-info").dataset.variant, "Base");
  assert.equal(app.card("holofoil-peely-sprite").querySelector(".sprite-info").dataset.variant, "Holofoil");
  assert.equal(app.card("cube-zero-point-sprite").querySelector(".sprite-info").dataset.variant, "Cube");
  assert.equal(app.document.getElementById("remainingCount").textContent, 40);
  assert.deepEqual(current.sort(), [...newIds, ...RETURNING_IDS].sort());

  await selectSeason(app, "all");
  assert.equal(visibleIds(app).length, 367);
  assert.equal(new Set(visibleIds(app)).size, 367);
});

test("recalculates progress for the original three seasons and all seasons", async () => {
  const app = createApp();
  app.document.getElementById("seasonFilter").value = "c7ms";
  app.evaluate(`updateSpriteState(document.getElementById("halfpeel-d-sprite"), "found");
    updateSpriteState(document.getElementById("jackrabbit-sprite"), "found");
    updateSpriteState(document.getElementById("water-sprite"), "mastered");
    updateProgress()`);

  assert.equal(app.document.getElementById("collectedCount").textContent, 1);
  assert.equal(app.document.getElementById("masteredCount").textContent, 0);
  assert.equal(app.document.getElementById("remainingCount").textContent, 58);

  const seasonFilter = app.document.getElementById("seasonFilter");
  seasonFilter.value = "c7s4";
  await seasonFilter.dispatch("change");

  assert.equal(app.document.getElementById("collectedCount").textContent, 1);
  assert.equal(app.document.getElementById("masteredCount").textContent, 0);
  assert.equal(app.document.getElementById("remainingCount").textContent, 161);

  seasonFilter.value = "c7s3";
  await seasonFilter.dispatch("change");

  assert.equal(app.document.getElementById("collectedCount").textContent, 1);
  assert.equal(app.document.getElementById("masteredCount").textContent, 1);
  assert.equal(app.document.getElementById("remainingCount").textContent, 116);

  seasonFilter.value = "all";
  await seasonFilter.dispatch("change");

  assert.equal(app.document.getElementById("collectedCount").textContent, 3);
  assert.equal(app.document.getElementById("masteredCount").textContent, 1);
  assert.equal(app.document.getElementById("remainingCount").textContent, 364);
});

test("loads an existing 117-entry save without changing past progress", async () => {
  const app = createApp({
    storage: {
      [SAVE_KEY]: JSON.stringify({
        version: 3,
        states: { "water-sprite": "found", "gold-water-sprite": "mastered" }
      })
    }
  });

  assert.equal(app.card("water-sprite").dataset.state, "found");
  assert.equal(app.card("gold-water-sprite").dataset.state, "mastered");
  assert.equal(app.card("jackrabbit-sprite").dataset.state, "not-found");
  assert.equal(app.document.getElementById("collectedCount").textContent, 2);
  assert.equal(app.document.getElementById("masteredCount").textContent, 1);
  assert.equal(app.document.getElementById("remainingCount").textContent, 67);

  const seasonFilter = app.document.getElementById("seasonFilter");
  seasonFilter.value = "c7s3";
  await seasonFilter.dispatch("change");

  assert.equal(app.document.getElementById("collectedCount").textContent, 2);
  assert.equal(app.document.getElementById("masteredCount").textContent, 1);

  const expandedSave = JSON.parse(app.localStorage.getItem(app.evaluate("LS_KEY")));
  assert.equal(expandedSave.states["water-sprite"], "found");
  assert.equal(expandedSave.states["gold-water-sprite"], "mastered");
  assert.equal(expandedSave.states["jackrabbit-sprite"], "not-found");
});

test("returning cards share edits, filters, and backup data with the original season", async () => {
  const app = createApp();
  await selectSeason(app, "c7s3");
  await app.card("gem-aura-sprite").click();
  await app.card("gem-duck-sprite").click();
  await selectSeason(app, "returning");
  assert.equal(app.document.getElementById("collectedCount").textContent, 1);
  const search = app.document.getElementById("spriteSearch");
  search.value = "gem";
  await search.dispatch("input");
  const status = app.document.getElementById("statusFilter");
  status.value = "found";
  await status.dispatch("change");
  assert.deepEqual(visibleIds(app), ["gem-aura-sprite"]);
  await app.card("gem-aura-sprite").click();
  assert.deepEqual(visibleIds(app), []);
  assert.equal(app.document.getElementById("masteredCount").textContent, 1);
  await app.document.getElementById("clearFilters").click();
  assert.deepEqual(visibleIds(app).sort(), RETURNING_IDS);

  const reopened = createApp({ storage: app.localStorage });
  assert.equal(reopened.document.getElementById("masteredCount").textContent, 1);
  await reopened.document.getElementById("exportFile").click();
  const backup = await reopened.exportedBlobs[0].text();
  assert.equal(Object.keys(JSON.parse(backup).states).length, 367);
  const imported = createApp();
  const input = imported.document.getElementById("importFile");
  input.files = [{ name: "backup.json", text: async () => backup }];
  await input.dispatch("change");
  for (const season of ["current", "returning", "c7s3", "all"]) {
    await selectSeason(imported, season);
    assert.equal(imported.card("gem-aura-sprite").hidden, false);
    assert.equal(imported.card("gem-aura-sprite").dataset.state, "mastered");
    assert.equal(imported.document.getElementById("masteredCount").textContent, 1);
  }
  await selectSeason(imported, "c8s1");
  assert.equal(imported.document.getElementById("collectedCount").textContent, 0);
});

test("preserves all 321 existing sprite IDs, order, and saved states when adding 17 releases", () => {
  const previousIds = JSON.parse(fs.readFileSync(
    new URL("./fixtures/2026-11-21-sprite-ids.json", import.meta.url), "utf8"
  ));
  const addedIds = [
    "sir-oscar-the-second-sprite", "fortune-sir-oscar-the-second-sprite",
    "cursed-sir-oscar-the-second-sprite", "gold-sir-oscar-the-second-sprite",
    "gold-squiplash-sprite", "gold-mini-miku-sprite", "gold-halfpeel-d-sprite",
    "gold-re-pete-sprite", "gold-barry-o-fish-sprite", "gold-chester-sprite",
    "gold-exmarks-sprite", "gold-wayfinder-sprite", "gold-kelper-sprite",
    "gold-lil-squibbly-sprite", "gold-lil-flacko-sprite",
    "gold-lil-uzi-vert-jr-sprite", "gold-plundarrgh-sprite"
  ];
  const states = Object.fromEntries(previousIds.map((id, index) => [
    id, ["not-found", "found", "mastered"][index % 3]
  ]));
  states["bounty-hunter-body-slam-sprite"] = "mastered";
  states["loot-hacker-bush-sprite"] = "mastered";
  states["trick-or-treat-bush-sprite"] = "mastered";
  const app = createApp({ storage: { [SAVE_KEY]: JSON.stringify({ version: 3, states }) } });
  const currentIds = Array.from(app.evaluate("sprites.map(sprite => sprite.id)"));

  assert.equal(previousIds.length, 321);
  assert.deepEqual(currentIds.filter(id => previousIds.includes(id)), previousIds);
  assert.deepEqual(currentIds.filter(id => !previousIds.includes(id) && !app.card(id).dataset.seasons.includes("c8s1")), addedIds);
  const expandedSave = JSON.parse(app.localStorage.getItem(app.evaluate("LS_KEY")));
  assert.equal(Object.keys(expandedSave.states).length, 367);
  assert.equal(app.evaluate("LEGACY_LS_KEY"), SAVE_KEY);
  assert.match(app.evaluate("LS_KEY"), /^fortnite-sprite-checklist:protected:v1:[a-f0-9]{16}$/);
  assert.equal(expandedSave.version, 3);
  assert.equal(app.card("bounty-hunter-body-slam-sprite").dataset.name, "Bounty Hunter Crash Bandicoot Sprite");
  assert.equal(app.card("bounty-hunter-body-slam-sprite").dataset.state, "mastered");
  assert.equal(app.card("loot-hacker-bush-sprite").dataset.name, "Loot Hacker Bush Sprite");
  assert.equal(app.card("loot-hacker-bush-sprite").dataset.state, "mastered");
  assert.equal(app.card("trick-or-treat-bush-sprite").dataset.name, "Trick or Treat Bush Sprite");
  assert.equal(app.card("trick-or-treat-bush-sprite").dataset.state, "mastered");
  for (const [id, state] of Object.entries(states)) {
    assert.equal(app.card(id).dataset.state, state, `${id} retained its displayed state`);
    assert.equal(expandedSave.states[id], state, `${id} retained its saved state`);
  }
  for (const id of addedIds) {
    assert.equal(app.card(id).dataset.state, "not-found", `${id} starts uncollected`);
    assert.equal(expandedSave.states[id], "not-found", `${id} saves as uncollected`);
  }
});

test("current reset preserves all returning marks and returning reset warns before clearing them", async () => {
  let accept = true;
  const prompts = [];
  const states = Object.fromEntries(RETURNING_IDS.map(id => [id, "mastered"]));
  states["gem-duck-sprite"] = "found";
  const app = createApp({
    storage: { [SAVE_KEY]: JSON.stringify({ version: 3, states }) },
    confirm(message) { prompts.push(message); return accept; }
  });
  const reset = app.document.getElementById("resetAll");
  assert.equal(reset.disabled, true);
  await reset.click();
  assert.equal(prompts.length, 0);
  await app.card("nox-sprite").click();
  assert.equal(reset.disabled, false);
  await reset.click();
  assert.match(prompts[0], /\b1 collected\b.*returning/i);
  assert.equal(app.card("nox-sprite").dataset.state, "not-found");
  assert.ok(RETURNING_IDS.every(id => app.card(id).dataset.state === "mastered"));
  assert.equal(reset.disabled, true);

  await app.card("nox-sprite").click();
  await selectSeason(app, "returning");
  assert.equal(reset.disabled, false);
  accept = false;
  const key = app.evaluate("LS_KEY");
  const before = app.localStorage.getItem(key);
  await reset.click();
  assert.match(prompts.at(-1), /Chapter 7 Season 3/);
  assert.match(prompts.at(-1), /shared|also/i);
  assert.equal(app.localStorage.getItem(key), before);
  assert.ok(RETURNING_IDS.every(id => app.card(id).dataset.state === "mastered"));
  accept = true;
  await reset.click();
  assert.equal(reset.disabled, true);
  const reopened = createApp({ storage: app.localStorage });
  assert.ok(RETURNING_IDS.every(id => reopened.card(id).dataset.state === "not-found"));
  assert.equal(reopened.card("gem-duck-sprite").dataset.state, "found");
  assert.equal(reopened.card("nox-sprite").dataset.state, "found");
});

test("reset isolates each of the original three seasons while all seasons clears everything", async () => {
  const prompts = [];
  const app = createApp({
    confirm(message) {
      prompts.push(message);
      return true;
    }
  });
  app.evaluate(`updateSpriteState(document.getElementById("halfpeel-d-sprite"), "found");
    updateSpriteState(document.getElementById("jackrabbit-sprite"), "found");
    updateSpriteState(document.getElementById("water-sprite"), "mastered");
    updateProgress()`);

  app.document.getElementById("seasonFilter").value = "c7ms";
  await app.document.getElementById("resetAll").dispatch("click");

  assert.equal(app.card("halfpeel-d-sprite").dataset.state, "not-found");
  assert.equal(app.card("jackrabbit-sprite").dataset.state, "found");
  assert.equal(app.card("water-sprite").dataset.state, "mastered");
  assert.match(prompts[0], /Chapter 7 Mini Season/);

  app.evaluate(`updateSpriteState(document.getElementById("halfpeel-d-sprite"), "found");
    updateProgress()`);
  const seasonFilter = app.document.getElementById("seasonFilter");
  seasonFilter.value = "c7s4";
  await seasonFilter.dispatch("change");
  await app.document.getElementById("resetAll").dispatch("click");

  assert.equal(app.card("halfpeel-d-sprite").dataset.state, "found");
  assert.equal(app.card("jackrabbit-sprite").dataset.state, "not-found");
  assert.equal(app.card("water-sprite").dataset.state, "mastered");
  assert.match(prompts[1], /Chapter 7 Season 4/);

  app.evaluate('updateSpriteState(document.getElementById("jackrabbit-sprite"), "found")');
  seasonFilter.value = "c7s3";
  await seasonFilter.dispatch("change");
  await app.document.getElementById("resetAll").dispatch("click");

  assert.equal(app.card("halfpeel-d-sprite").dataset.state, "found");
  assert.equal(app.card("jackrabbit-sprite").dataset.state, "found");
  assert.equal(app.card("water-sprite").dataset.state, "not-found");
  assert.match(prompts[2], /Chapter 7 Season 3/);
  assert.match(prompts[2], /returning|current|Infinite Season 1/i);

  app.evaluate('updateSpriteState(document.getElementById("water-sprite"), "mastered")');
  seasonFilter.value = "all";
  await seasonFilter.dispatch("change");
  await app.document.getElementById("resetAll").dispatch("click");

  assert.equal(app.card("halfpeel-d-sprite").dataset.state, "not-found");
  assert.equal(app.card("jackrabbit-sprite").dataset.state, "not-found");
  assert.equal(app.card("water-sprite").dataset.state, "not-found");
  assert.match(prompts[3], /All seasons/);
});

test("loads legacy checked saves and counts only returning marks in the current view", () => {
  const previousIds = JSON.parse(fs.readFileSync(
    new URL("./fixtures/2026-10-15-sprite-ids.json", import.meta.url), "utf8"
  ));
  const checked = Object.fromEntries(previousIds.map((id, index) => [id, index % 2 === 0]));
  const app = createApp({ storage: { [SAVE_KEY]: JSON.stringify({ version: 1, checked }) } });
  const expandedSave = JSON.parse(app.localStorage.getItem(app.evaluate("LS_KEY")));

  assert.equal(expandedSave.version, 3);
  assert.equal(Object.keys(expandedSave.states).length, 367);
  for (const [id, collected] of Object.entries(checked)) {
    const expected = collected ? "found" : "not-found";
    assert.equal(app.card(id).dataset.state, expected, `${id} retains its legacy checked value`);
    assert.equal(expandedSave.states[id], expected);
  }
  const currentCards = app.document.querySelectorAll(".sprite-card").filter(card => card.dataset.seasons.includes("c7ms"));
  assert.equal(currentCards.length, 59);
  assert.equal(currentCards.every(card => card.dataset.state === "not-found"), true);
  assert.equal(app.document.getElementById("collectedCount").textContent, RETURNING_IDS.filter(id => checked[id]).length);
  assert.ok(app.document.querySelectorAll(".sprite-card")
    .filter(card => card.dataset.seasons === "c8s1").every(card => card.dataset.state === "not-found"));

  const overlaySave = createApp({ storage: { [SAVE_KEY]: JSON.stringify({ "water-sprites-cyan": true }) } });
  assert.equal(overlaySave.card("water-sprite").dataset.state, "found");
  assert.equal(overlaySave.card("halfpeel-d-sprite").dataset.state, "not-found");
});

test("supports a sprite tagged for more than one season", () => {
  const app = createApp();
  app.document.getElementById("seasonFilter").value = "c7ms";
  const water = app.card("water-sprite");
  water.dataset.seasons = "c7s3 c7ms";

  app.evaluate("updateProgress(); applyFilters()");

  assert.equal(water.hidden, false);
  assert.equal(app.document.getElementById("remainingCount").textContent, 60);
});

test("exposes the season selector with an accessible label", () => {
  const html = fs.readFileSync(new URL("../index.html", import.meta.url), "utf8");

  assert.match(html, /<select id="seasonFilter"[^>]+aria-label="Filter by season">/);
  assert.match(html, /<option value="c7ms">Chapter 7 Mini Season<\/option>/);
  assert.match(html, /<option value="c7s4">Chapter 7 Season 4<\/option>/);
  assert.match(html, /<option value="c7s3">Chapter 7 Season 3<\/option>/);
  assert.match(html, /<option value="all">All seasons<\/option>/);
});


test("preserves all 313 existing states when Cursed Kelper is added", () => {
  const previousIds = JSON.parse(fs.readFileSync(
    new URL("./fixtures/2026-11-12-sprite-ids.json", import.meta.url), "utf8"
  ));
  const states = Object.fromEntries(previousIds.map((id, index) => [
    id, ["not-found", "found", "mastered"][index % 3]
  ]));
  const app = createApp({ storage: { [SAVE_KEY]: JSON.stringify({ version: 3, states }) } });
  const currentIds = Array.from(app.evaluate("sprites.map(sprite => sprite.id)"));
  assert.equal(previousIds.length, 313);
  assert.deepEqual(currentIds.filter(id => previousIds.includes(id)), previousIds);
  const saved = JSON.parse(app.localStorage.getItem(app.evaluate("LS_KEY")));
  for (const id of previousIds) assert.equal(saved.states[id], states[id]);
  assert.equal(saved.states["cursed-kelper-sprite"], "not-found");
  assert.equal(saved.version, 3);
  assert.equal(app.evaluate("LEGACY_LS_KEY"), SAVE_KEY);
});
