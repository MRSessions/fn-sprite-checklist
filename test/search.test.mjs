import assert from "node:assert/strict";
import test from "node:test";

import { createApp } from "./app-harness.mjs";

test("does not treat status labels as sprite-name search terms", () => {
  const app = createApp();
  app.document.getElementById("seasonFilter").value = "c7s3";
  app.evaluate('updateSpriteState(document.getElementById("water-sprite"), "found")');
  app.document.getElementById("spriteSearch").value = "found";

  app.evaluate("applyFilters()");

  assert.equal(app.document.querySelectorAll(".sprite-card").every(card => card.hidden), true);
  assert.equal(app.document.getElementById("emptyResults").hidden, false);
});

test("searches sprite names and families regardless of state", () => {
  const app = createApp();
  app.document.getElementById("seasonFilter").value = "c7s3";
  app.evaluate('updateSpriteState(document.getElementById("water-sprite"), "found")');
  app.document.getElementById("spriteSearch").value = "water";

  app.evaluate("applyFilters()");

  const visibleCards = app.document.querySelectorAll(".sprite-card").filter(card => !card.hidden);
  assert.equal(visibleCards.length, 7);
  assert.equal(visibleCards.every(card => card.dataset.name.includes("Water")), true);
});

test("combines name search with the dedicated status filter", () => {
  const app = createApp();
  app.document.getElementById("seasonFilter").value = "c7s3";
  app.evaluate(`updateSpriteState(document.getElementById("water-sprite"), "found");
    updateSpriteState(document.getElementById("gold-water-sprite"), "mastered")`);
  app.document.getElementById("spriteSearch").value = "water";
  app.document.getElementById("statusFilter").value = "found";

  app.evaluate("applyFilters()");

  const visibleCards = app.document.querySelectorAll(".sprite-card").filter(card => !card.hidden);
  assert.deepEqual(visibleCards.map(card => card.id), ["water-sprite"]);
});

test("finds Bounty Hunter Crash Bandicoot by its released name while retaining its saved ID", () => {
  const app = createApp();
  app.document.getElementById("seasonFilter").value = "c7s4";
  const search = app.document.getElementById("spriteSearch");
  search.value = "bounty hunter crash bandicoot";
  app.evaluate("applyFilters()");

  let visibleCards = app.document.querySelectorAll(".sprite-card").filter(card => !card.hidden);
  assert.deepEqual(visibleCards.map(card => card.id), ["bounty-hunter-body-slam-sprite"]);
  assert.equal(visibleCards[0].dataset.name, "Bounty Hunter Crash Bandicoot Sprite");

  search.value = "crash bandicoot";
  app.evaluate("applyFilters()");

  visibleCards = app.document.querySelectorAll(".sprite-card").filter(card => !card.hidden);
  assert.deepEqual(visibleCards.map(card => card.id), [
    "crash-bandicoot-sprite", "gold-crash-bandicoot-sprite", "cheat-master-crash-bandicoot-sprite",
    "loot-hacker-crash-bandicoot-sprite", "bounty-hunter-body-slam-sprite",
    "trick-or-treat-crash-bandicoot-sprite"
  ]);
});

test("finds all seven released Bush variants under their stable IDs", () => {
  const app = createApp();
  app.document.getElementById("seasonFilter").value = "c7s4";
  const search = app.document.getElementById("spriteSearch");
  search.value = "bush";
  app.evaluate("applyFilters()");

  const visibleCards = app.document.querySelectorAll(".sprite-card").filter(card => !card.hidden);
  assert.deepEqual(visibleCards.map(card => card.id), [
    "bush-sprite", "gold-bush-sprite", "cheat-master-bush-sprite",
    "loot-hacker-bush-sprite", "bounty-hunter-bush-sprite", "trick-or-treat-bush-sprite",
    "quack-bush-sprite"
  ]);
  assert.deepEqual(visibleCards.map(card => card.dataset.name), [
    "Bush Sprite", "Gold Bush Sprite", "Cheat Master Bush Sprite",
    "Loot Hacker Bush Sprite", "Bounty Hunter Bush Sprite", "Trick or Treat Bush Sprite",
    "Quack Bush Sprite"
  ]);
});

test("searches Mini Season Fortune names and respects older season boundaries", () => {
  const app = createApp();
  app.document.getElementById("seasonFilter").value = "c7ms";
  const search = app.document.getElementById("spriteSearch");
  search.value = "fortune";
  app.evaluate("applyFilters()");

  let visibleCards = app.document.querySelectorAll(".sprite-card").filter(card => !card.hidden);
  assert.equal(visibleCards.length, 14);
  assert.equal(visibleCards.every(card => card.id.startsWith("fortune-") && card.dataset.seasons === "c7ms"), true);

  app.document.getElementById("seasonFilter").value = "c7s4";
  app.evaluate("applyFilters()");
  assert.equal(app.document.querySelectorAll(".sprite-card").every(card => card.hidden), true);

  app.document.getElementById("seasonFilter").value = "c7ms";
  search.value = "sweet dreams";
  app.evaluate("applyFilters()");
  visibleCards = app.document.querySelectorAll(".sprite-card").filter(card => !card.hidden);
  assert.deepEqual(visibleCards.map(card => [card.id, card.dataset.name]), [["sweet-dreams-sprite", "Sweet Dreams"]]);
});

test("finds all four Sir Oscar variants and the fourteen released Mini Season Gold variants", () => {
  const app = createApp();
  app.document.getElementById("seasonFilter").value = "c7ms";
  const search = app.document.getElementById("spriteSearch");
  search.value = "sir oscar";
  app.evaluate("applyFilters()");

  let visibleCards = app.document.querySelectorAll(".sprite-card").filter(card => !card.hidden);
  assert.deepEqual(visibleCards.map(card => card.id), [
    "sir-oscar-the-second-sprite", "fortune-sir-oscar-the-second-sprite",
    "cursed-sir-oscar-the-second-sprite", "gold-sir-oscar-the-second-sprite"
  ]);

  search.value = "gold";
  app.evaluate("applyFilters()");
  visibleCards = app.document.querySelectorAll(".sprite-card").filter(card => !card.hidden);
  assert.equal(visibleCards.length, 14);
  assert.equal(visibleCards.every(card => card.id.startsWith("gold-") && card.dataset.seasons === "c7ms"), true);
});
