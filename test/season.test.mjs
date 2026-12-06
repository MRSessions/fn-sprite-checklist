import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";

import { createApp } from "./app-harness.mjs";

const SAVE_KEY = "fortnite-sprite-checklist:v1";

test("defaults to the current season and scopes visible cards and stats", () => {
  const app = createApp();
  const visibleCards = app.document.querySelectorAll(".sprite-card").filter(card => !card.hidden);

  assert.equal(app.document.getElementById("seasonFilter").value, "c8s1");
  assert.equal(visibleCards.length, 21);
  assert.equal(visibleCards.every(card => card.dataset.seasons.includes("c8s1")), true);
  assert.equal(app.document.getElementById("remainingCount").textContent, 21);
  assert.match(app.document.getElementById("filterSummary").innerHTML, /of <b>21<\/b>/);
  assert.match(app.document.getElementById("filterSummary").innerHTML, /Infinite Season 1 \(Current\)/);
  assert.equal(app.document.querySelectorAll(".sprite-group").filter(group => !group.hidden).length, 10);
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
  assert.equal(app.document.getElementById("remainingCount").textContent, 356);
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
  assert.equal(app.document.getElementById("collectedCount").textContent, 0);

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
  assert.equal(Object.keys(expandedSave.states).length, 359);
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

  app.evaluate('updateSpriteState(document.getElementById("water-sprite"), "mastered")');
  seasonFilter.value = "all";
  await seasonFilter.dispatch("change");
  await app.document.getElementById("resetAll").dispatch("click");

  assert.equal(app.card("halfpeel-d-sprite").dataset.state, "not-found");
  assert.equal(app.card("jackrabbit-sprite").dataset.state, "not-found");
  assert.equal(app.card("water-sprite").dataset.state, "not-found");
  assert.match(prompts[3], /All seasons/);
});

test("loads legacy checked saves without moving old progress into the new season", () => {
  const previousIds = JSON.parse(fs.readFileSync(
    new URL("./fixtures/2026-10-15-sprite-ids.json", import.meta.url), "utf8"
  ));
  const checked = Object.fromEntries(previousIds.map((id, index) => [id, index % 2 === 0]));
  const app = createApp({ storage: { [SAVE_KEY]: JSON.stringify({ version: 1, checked }) } });
  const expandedSave = JSON.parse(app.localStorage.getItem(app.evaluate("LS_KEY")));

  assert.equal(expandedSave.version, 3);
  assert.equal(Object.keys(expandedSave.states).length, 359);
  for (const [id, collected] of Object.entries(checked)) {
    const expected = collected ? "found" : "not-found";
    assert.equal(app.card(id).dataset.state, expected, `${id} retains its legacy checked value`);
    assert.equal(expandedSave.states[id], expected);
  }
  const currentCards = app.document.querySelectorAll(".sprite-card").filter(card => card.dataset.seasons.includes("c7ms"));
  assert.equal(currentCards.length, 59);
  assert.equal(currentCards.every(card => card.dataset.state === "not-found"), true);
  assert.equal(app.document.getElementById("collectedCount").textContent, 0);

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
