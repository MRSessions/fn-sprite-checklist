import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";

import { createApp } from "./app-harness.mjs";

test("matches the 321 released sprites across their three Fortnite seasons", () => {
  const app = createApp();
  const catalog = JSON.parse(JSON.stringify(
    app.evaluate("sprites.map(({ id, name, src, seasons }) => ({ id, name, src, seasons }))")
  ));

  assert.equal(catalog.length, 321);
  assert.equal(new Set(catalog.map(sprite => sprite.id)).size, 321);
  assert.equal(catalog.filter(sprite => sprite.seasons.includes("c7ms")).length, 42);
  assert.equal(catalog.filter(sprite => sprite.seasons.includes("c7s4")).length, 162);
  assert.equal(catalog.filter(sprite => sprite.seasons.includes("c7s3")).length, 117);
  assert.deepEqual(
    catalog.filter(sprite => sprite.seasons.includes("c7ms")).map(({ id, name }) => ({ id, name })),
    [
      { id: "squiplash-sprite", name: "Squiplash" },
      { id: "fortune-squiplash-sprite", name: "Fortune Squiplash" },
      { id: "cursed-squiplash-sprite", name: "Cursed Squiplash" },
      { id: "mini-miku-sprite", name: "Mini Miku" },
      { id: "fortune-mini-miku-sprite", name: "Fortune Mini Miku" },
      { id: "cursed-mini-miku-sprite", name: "Cursed Mini Miku" },
      { id: "zee-sprite", name: "Zee" },
      { id: "halfpeel-d-sprite", name: "Halfpeel'd" },
      { id: "fortune-halfpeel-d-sprite", name: "Fortune Halfpeel'd" },
      { id: "cursed-halfpeel-d-sprite", name: "Cursed Halfpeel'd" },
      { id: "re-pete-sprite", name: "Re-Pete" },
      { id: "fortune-re-pete-sprite", name: "Fortune Re-Pete" },
      { id: "cursed-re-pete-sprite", name: "Cursed Re-Pete" },
      { id: "barry-o-fish-sprite", name: "Barry O'Fish" },
      { id: "fortune-barry-o-fish-sprite", name: "Fortune Barry O'Fish" },
      { id: "cursed-barry-o-fish-sprite", name: "Cursed Barry O'Fish" },
      { id: "chester-sprite", name: "Chester" },
      { id: "fortune-chester-sprite", name: "Fortune Chester" },
      { id: "cursed-chester-sprite", name: "Cursed Chester" },
      { id: "exmarks-sprite", name: "Exmarks" },
      { id: "fortune-exmarks-sprite", name: "Fortune Exmarks" },
      { id: "cursed-exmarks-sprite", name: "Cursed Exmarks" },
      { id: "wayfinder-sprite", name: "Wayfinder" },
      { id: "fortune-wayfinder-sprite", name: "Fortune Wayfinder" },
      { id: "cursed-wayfinder-sprite", name: "Cursed Wayfinder" },
      { id: "kelper-sprite", name: "Kelper" },
      { id: "fortune-kelper-sprite", name: "Fortune Kelper" },
      { id: "cursed-kelper-sprite", name: "Cursed Kelper" },
      { id: "sweet-dreams-sprite", name: "Sweet Dreams" },
      { id: "lil-squibbly-sprite", name: "Lil' Squibbly" },
      { id: "fortune-lil-squibbly-sprite", name: "Fortune Lil' Squibbly" },
      { id: "cursed-lil-squibbly-sprite", name: "Cursed Lil' Squibbly" },
      { id: "lil-flacko-sprite", name: "Lil' Flacko" },
      { id: "fortune-lil-flacko-sprite", name: "Fortune Lil' Flacko" },
      { id: "cursed-lil-flacko-sprite", name: "Cursed Lil' Flacko" },
      { id: "lil-uzi-vert-jr-sprite", name: "Lil' Uzi Vert Jr." },
      { id: "fortune-lil-uzi-vert-jr-sprite", name: "Fortune Lil' Uzi Vert Jr." },
      { id: "cursed-lil-uzi-vert-jr-sprite", name: "Cursed Lil' Uzi Vert Jr." },
      { id: "plundarrgh-sprite", name: "Plundarrgh" },
      { id: "fortune-plundarrgh-sprite", name: "Fortune Plundarrgh" },
      { id: "cursed-plundarrgh-sprite", name: "Cursed Plundarrgh" },
      { id: "transponder-snail-sprite", name: "Transponder Snail" }
    ]
  );
  assert.deepEqual(
    catalog.filter(sprite => sprite.seasons.includes("c7s4")).map(sprite => sprite.name),
    [
      "Honey Sprite", "Gold Honey Sprite", "Cheat Master Honey Sprite", "Loot Hacker Honey Sprite", "Bounty Hunter Honey Sprite", "Trick or Treat Honey Sprite",
      "One Wish Willow Sprite", "Gold One Wish Willow Sprite", "Cheat Master One Wish Willow Sprite", "Loot Hacker One Wish Willow Sprite", "Bounty Hunter One Wish Willow Sprite", "Trick or Treat One Wish Willow Sprite",
      "Spooky Dash Sprite", "Gold Spooky Dash Sprite", "Cheat Master Spooky Dash Sprite", "Loot Hacker Spooky Dash Sprite", "Bounty Hunter Spooky Dash Sprite", "Trick or Treat Spooky Dash Sprite", "Quack Spooky Dash Sprite",
      "Vampire Sprite", "Gold Vampire Sprite", "Cheat Master Vampire Sprite", "Loot Hacker Vampire Sprite", "Bounty Hunter Vampire Sprite", "Trick or Treat Vampire Sprite",
      "The Deer Sprite", "Gold The Deer Sprite", "Cheat Master The Deer Sprite", "Loot Hacker The Deer Sprite", "Bounty Hunter The Deer Sprite", "Trick or Treat The Deer Sprite",
      "Dumpster Dive Sprite", "Gold Dumpster Dive Sprite", "Cheat Master Dumpster Dive Sprite", "Loot Hacker Dumpster Dive Sprite", "Bounty Hunter Dumpster Dive Sprite", "Trick or Treat Dumpster Dive Sprite",
      "Birthday Sprite", "Gold Birthday Sprite", "Cheat Master Birthday Sprite", "Loot Hacker Birthday Sprite", "Bounty Hunter Birthday Sprite", "Trick or Treat Birthday Sprite",
      "Morgana Sprite", "Gold Morgana Sprite", "Cheat Master Morgana Sprite", "Loot Hacker Morgana Sprite", "Bounty Hunter Morgana Sprite", "Trick or Treat Morgana Sprite",
      "Blinky Sprite", "Gold Blinky Sprite", "Cheat Master Blinky Sprite", "Loot Hacker Blinky Sprite", "Bounty Hunter Blinky Sprite", "Trick or Treat Blinky Sprite",
      "Crash Bandicoot Sprite", "Gold Crash Bandicoot Sprite", "Cheat Master Crash Bandicoot Sprite", "Loot Hacker Crash Bandicoot Sprite", "Bounty Hunter Crash Bandicoot Sprite", "Trick or Treat Crash Bandicoot Sprite",
      "Pond Sprite", "Gold Pond Sprite", "Cheat Master Pond Sprite", "Loot Hacker Pond Sprite", "Bounty Hunter Pond Sprite", "Trick or Treat Pond Sprite",
      "Overshield Sprite", "Gold Overshield Sprite", "Cheat Master Overshield Sprite", "Loot Hacker Overshield Sprite", "Bounty Hunter Overshield Sprite", "Trick or Treat Overshield Sprite",
      "Mega Man Sprite",
      "X-Ray Sprite", "Gold X-Ray Sprite", "Cheat Master X-Ray Sprite", "Loot Hacker X-Ray Sprite", "Bounty Hunter X-Ray Sprite", "Trick or Treat X-Ray Sprite",
      "Onigiri Sprite", "Gold Onigiri Sprite", "Cheat Master Onigiri Sprite", "Loot Hacker Onigiri Sprite", "Bounty Hunter Onigiri Sprite", "Trick or Treat Onigiri Sprite",
      "Jackrabbit Sprite", "Gold Jackrabbit Sprite", "Cheat Master Jackrabbit Sprite", "Loot Hacker Jackrabbit Sprite", "Bounty Hunter Jackrabbit Sprite", "Trick or Treat Jackrabbit Sprite",
      "Shadow Sprite", "Gold Shadow Sprite", "Cheat Master Shadow Sprite", "Loot Hacker Shadow Sprite", "Bounty Hunter Shadow Sprite", "Trick or Treat Shadow Sprite",
      "Bush Sprite", "Gold Bush Sprite", "Cheat Master Bush Sprite", "Loot Hacker Bush Sprite", "Bounty Hunter Bush Sprite", "Trick or Treat Bush Sprite", "Quack Bush Sprite",
      "Tails Sprite", "Gold Tails Sprite", "Cheat Master Tails Sprite", "Loot Hacker Tails Sprite", "Bounty Hunter Tails Sprite", "Trick or Treat Tails Sprite",
      "Killswitch Sprite", "Gold Killswitch Sprite", "Cheat Master Killswitch Sprite", "Loot Hacker Killswitch Sprite", "Bounty Hunter Killswitch Sprite", "Trick or Treat Killswitch Sprite",
      "Adventure Sprite", "Gold Adventure Sprite", "Cheat Master Adventure Sprite", "Loot Hacker Adventure Sprite", "Bounty Hunter Adventure Sprite", "Trick or Treat Adventure Sprite", "Quack Adventure Sprite",
      "Klombo Sprite", "Gold Klombo Sprite", "Cheat Master Klombo Sprite", "Loot Hacker Klombo Sprite", "Bounty Hunter Klombo Sprite", "Trick or Treat Klombo Sprite", "Quack Klombo Sprite",
      "Jonesy Sprite", "Gold Jonesy Sprite", "Cheat Master Jonesy Sprite", "Loot Hacker Jonesy Sprite", "Bounty Hunter Jonesy Sprite", "Trick or Treat Jonesy Sprite", "Quack Jonesy Sprite",
      "Sonic Sprite", "Gold Sonic Sprite", "Cheat Master Sonic Sprite", "Loot Hacker Sonic Sprite", "Bounty Hunter Sonic Sprite", "Trick or Treat Sonic Sprite",
      "Crown Sprite", "Gold Crown Sprite", "Cheat Master Crown Sprite", "Loot Hacker Crown Sprite", "Bounty Hunter Crown Sprite", "Trick or Treat Crown Sprite",
      "8-Bit Sprite", "Gold 8-Bit Sprite", "Cheat Master 8-Bit Sprite", "Loot Hacker 8-Bit Sprite", "Bounty Hunter 8-Bit Sprite", "Trick or Treat 8-Bit Sprite",
      "Storm Scout Sprite", "Gold Storm Scout Sprite", "Cheat Master Storm Scout Sprite", "Loot Hacker Storm Scout Sprite", "Bounty Hunter Storm Scout Sprite", "Trick or Treat Storm Scout Sprite"
    ]
  );
  assert.deepEqual(
    catalog.filter(sprite => [
      "batman-sprite", "holofoil-batman-sprite", "pollo", "vini-jr",
      "air-sprite", "holofoil-air-sprite", "seven-sprite", "holofoil-seven-sprite",
      "cube-batman-sprite", "cube-earth-sprite", "cube-fire-sprite", "cube-dream-sprite",
      "cube-punk-sprite", "cube-fishy-sprite", "cube-boss-sprite", "cube-grim-sprite",
      "john-wick-sprite", "ironmouse-sprite", "quack-water-sprite", "gem-water-sprite",
      "quack-earth-sprite", "gem-earth-sprite", "quack-fire-sprite", "gem-duck-sprite",
      "gem-demon-sprite", "holofoil-zero-point-sprite", "cube-zero-point-sprite",
      "quack-zero-point-sprite", "gem-zero-point-sprite", "gem-aura-sprite",
      "holofoil-grim-sprite", "gem-grim-sprite", "llama-sprite", "gold-llama-sprite", "gummy-llama-sprite",
      "galaxy-llama-sprite", "gem-llama-sprite", "peely-sprite", "gold-peely-sprite",
      "gummy-peely-sprite", "galaxy-peely-sprite", "holofoil-peely-sprite"
    ].includes(sprite.id)).map(sprite => sprite.name),
    [
      "John Wick Sprite", "Ironmouse Sprite", "Batman Sprite", "Holofoil Batman Sprite", "Cube Batman Sprite",
      "Quack Water Sprite", "Gem Water Sprite", "Cube Earth Sprite", "Quack Earth Sprite", "Gem Earth Sprite",
      "Cube Fire Sprite", "Quack Fire Sprite", "Gem Duck Sprite", "Cube Dream Sprite", "Gem Demon Sprite",
      "Cube Punk Sprite", "Holofoil Zero Point Sprite", "Cube Zero Point Sprite", "Quack Zero Point Sprite",
      "Gem Zero Point Sprite", "Cube Fishy Sprite", "Gem Aura Sprite", "Cube Boss Sprite",
      "Holofoil Grim Sprite", "Cube Grim Sprite", "Gem Grim Sprite",
      "Air Sprite", "Holofoil Air Sprite", "Seven Sprite", "Holofoil Seven Sprite",
      "Llama Sprite", "Gold Llama Sprite", "Gummy Llama Sprite", "Galaxy Llama Sprite",
      "Gem Llama Sprite", "Peeky Peely Sprite", "Gold Peeky Peely Sprite", "Gummy Peeky Peely Sprite",
      "Galaxy Peeky Peely Sprite", "Holofoil Peeky Peely Sprite", "Pollo", "Vini Jr."
    ]
  );

  const manifestFiles = Array.from(catalog, sprite => path.basename(sprite.src)).sort();
  const imageFiles = fs.readdirSync(new URL("../sprites/", import.meta.url))
    .filter(file => file.endsWith(".webp"))
    .sort();
  assert.deepEqual(imageFiles, manifestFiles);
});

test("excludes unverified Gold and Zee variants from the Mini Season", () => {
  const app = createApp();
  const currentIds = Array.from(app.evaluate('sprites.filter(sprite => sprite.seasons.includes("c7ms")).map(sprite => sprite.id)'));

  assert.equal(currentIds.some(id => id.startsWith("gold-")), false);
  assert.deepEqual(currentIds.filter(id => id.endsWith("zee-sprite")), ["zee-sprite"]);
  assert.deepEqual(currentIds.filter(id => id.endsWith("squiplash-sprite")), [
    "squiplash-sprite", "fortune-squiplash-sprite", "cursed-squiplash-sprite"
  ]);
  assert.deepEqual(currentIds.filter(id => id.endsWith("mini-miku-sprite")), [
    "mini-miku-sprite", "fortune-mini-miku-sprite", "cursed-mini-miku-sprite"
  ]);
});

test("includes exactly the 26 released Trick or Treat sprites", () => {
  const app = createApp();
  const trickOrTreatSprites = JSON.parse(JSON.stringify(
    app.evaluate('sprites.filter(sprite => sprite.name.startsWith("Trick or Treat ")).map(({ id, name, seasons }) => ({ id, name, seasons }))')
  ));

  assert.deepEqual(trickOrTreatSprites.map(sprite => sprite.name), [
    "Trick or Treat Honey Sprite", "Trick or Treat One Wish Willow Sprite",
    "Trick or Treat Spooky Dash Sprite", "Trick or Treat Vampire Sprite",
    "Trick or Treat The Deer Sprite", "Trick or Treat Dumpster Dive Sprite",
    "Trick or Treat Birthday Sprite", "Trick or Treat Morgana Sprite",
    "Trick or Treat Blinky Sprite", "Trick or Treat Crash Bandicoot Sprite",
    "Trick or Treat Pond Sprite", "Trick or Treat Overshield Sprite",
    "Trick or Treat X-Ray Sprite", "Trick or Treat Onigiri Sprite",
    "Trick or Treat Jackrabbit Sprite", "Trick or Treat Shadow Sprite",
    "Trick or Treat Bush Sprite", "Trick or Treat Tails Sprite",
    "Trick or Treat Killswitch Sprite", "Trick or Treat Adventure Sprite",
    "Trick or Treat Klombo Sprite", "Trick or Treat Jonesy Sprite",
    "Trick or Treat Sonic Sprite", "Trick or Treat Crown Sprite",
    "Trick or Treat 8-Bit Sprite", "Trick or Treat Storm Scout Sprite"
  ]);
  assert.equal(trickOrTreatSprites.every(sprite => sprite.seasons.length === 1 && sprite.seasons[0] === "c7s4"), true);
});

test("retains the five released Chapter 7 Season 4 Quack sprites", () => {
  const app = createApp();
  const currentQuackSprites = JSON.parse(JSON.stringify(
    app.evaluate('sprites.filter(sprite => sprite.name.startsWith("Quack ") && sprite.seasons.includes("c7s4")).map(({ id, name, seasons }) => ({ id, name, seasons }))')
  ));

  assert.deepEqual(currentQuackSprites, [
    { id: "quack-spooky-dash-sprite", name: "Quack Spooky Dash Sprite", seasons: ["c7s4"] },
    { id: "quack-bush-sprite", name: "Quack Bush Sprite", seasons: ["c7s4"] },
    { id: "quack-adventure-sprite", name: "Quack Adventure Sprite", seasons: ["c7s4"] },
    { id: "quack-klombo-sprite", name: "Quack Klombo Sprite", seasons: ["c7s4"] },
    { id: "quack-jonesy-sprite", name: "Quack Jonesy Sprite", seasons: ["c7s4"] }
  ]);
});
