import test from "node:test";
import assert from "node:assert/strict";
import { newCampaign } from "../site/js/state.js";
import { applyOps } from "../site/js/rules.js";
import { buildTurnContext } from "../site/js/context.js";
import { partialNarration, normalizeTurn } from "../site/js/gm.js";

const op = (type, target = "", field = "", text = "", amount = 0) => ({ type, target, field, text, amount });
const mk = (extra = {}) => newCampaign({ genres: ["classic-fantasy"], player: { name: "Aren" }, wealth: 50, currencyName: "Gold", equipment: ["Sword"], ...extra });

test("items and money are validated", () => {
  const c = mk();
  const r = applyOps(c, [op("currency_add", "", "Gold", "", -80), op("item_remove", "Shield"), op("item_add", "Potion", "", "Heals", 2), op("item_remove", "Potion", "", "", 3)]);
  assert.equal(c.player.currency.Gold, 50, "can't overspend");
  assert.equal(r.rejected.length, 3);
  assert.equal(c.player.inventory.find((i) => i.name === "Potion").qty, 2, "items never vanish");
  applyOps(c, [op("currency_add", "", "gold", "", -20)]);
  assert.equal(c.player.currency.Gold, 30, "case-insensitive currency");
});

test("levels, resources and time", () => {
  const c = mk();
  const r = applyOps(c, [op("xp_add", "", "", "", 500), op("stat_add", "hp", "", "", -30), op("time_advance", "", "", "", 90), op("time_advance", "", "", "", -10)]);
  assert.ok(c.player.level > 1);
  assert.ok(r.notices.some((n) => n.startsWith("Level up")));
  assert.equal(c.player.resources.HP.cur, 70);
  assert.equal(c.clock.minutes, 8 * 60 + 90);
  assert.equal(r.rejected.length, 1, "time cannot go backwards");
});

test("realistic campaigns reject levels", () => {
  const c = newCampaign({ genres: ["modern"], player: { name: "Jo" } });
  const r = applyOps(c, [op("xp_add", "", "", "", 100)]);
  assert.equal(c.player.level, null);
  assert.equal(r.rejected.length, 1);
  assert.ok(c.player.resources.Health);
});

test("dead NPCs stay dead; relationships clamp", () => {
  const c = mk();
  applyOps(c, [op("npc_upsert", "Mira", "role", "Innkeeper"), op("relationship_change", "mira", "trust", "helped", 80), op("npc_dead", "Mira", "", "fell")]);
  assert.equal(Object.keys(c.npcs).length, 1, "names merge case-insensitively");
  assert.equal(c.npcs.Mira.rel.trust, 50);
  const r = applyOps(c, [op("npc_upsert", "Mira", "status", "alive and well"), op("npc_move", "Mira", "", "Town")]);
  assert.equal(c.npcs.Mira.status, "dead");
  assert.equal(r.rejected.length, 2);
});

test("unknown and malformed ops are rejected, not applied", () => {
  const c = mk();
  const r = applyOps(c, [op("teleport", "x"), null, { type: 5 }, op("relationship_change", "Bob", "adoration", "", 5)]);
  assert.equal(r.applied.length, 0);
  assert.equal(r.rejected.length, 4);
});

test("context keeps secrets labelled and knowledge separated", () => {
  const c = mk({ abilities: [{ name: "Absolute Enchantment", desc: "Enchant anything", secret: true }], publicIdentity: { Class: "Swordsman", Level: "12" } });
  applyOps(c, [op("npc_upsert", "Guard", "role", "Gate guard"), op("npc_learns", "Guard", "", "Aren carries a sword")]);
  const ctx = buildTurnContext(c);
  assert.match(ctx, /Absolute Enchantment \[SECRET\]/);
  assert.match(ctx, /PUBLIC IDENTITY[\s\S]*Class: Swordsman/);
  assert.match(ctx, /knows about the player: Aren carries a sword/);
});

test("partial narration streaming decoder", () => {
  assert.equal(partialNarration('{"narration":"Hello \\"wor'), 'Hello "wor');
  assert.equal(partialNarration('{"narration":"Line1\\nLine2","system'), "Line1\nLine2");
  assert.equal(partialNarration('{"narration":"caf\\u00e9 \\u00'), "café ");
  assert.equal(partialNarration('{"narr'), "");
});

test("normalizeTurn survives junk", () => {
  const t = normalizeTurn({ beats: 5, ops: "x", combat: { enemies: [{ name: "Wolf" }, null] } });
  assert.equal(t.beats, "");
  assert.deepEqual(t.ops, []);
  assert.equal(t.combat.enemies.length, 1);
});

import { partialJSON, normalizeSegments } from "../site/js/gm.js";
import { segmentsFromText } from "../site/js/ui.js";

test("streaming segments parse before the JSON is complete", () => {
  const v = partialJSON('{"segments":[{"type":"narration","speaker":"","text":"Rain."},{"type":"dialogue","speaker":"Mira","text":"He said \\"hi');
  const segs = normalizeSegments(v);
  assert.equal(segs.length, 2);
  assert.deepEqual(segs[1], { type: "dialogue", speaker: "Mira", text: 'He said "hi' });
  assert.equal(partialJSON('{"seg'), null);
});

test("dialogue without a speaker becomes narration", () => {
  const segs = normalizeSegments({ segments: [{ type: "dialogue", speaker: "", text: "Who?" }] });
  assert.equal(segs[0].type, "narration");
});

test("old plain-text scenes convert to speaker segments", () => {
  const segs = segmentsFromText('The hall is quiet.\n\nReceptionist: "Not disappeared."');
  assert.deepEqual(segs.map((s) => s.type), ["narration", "dialogue"]);
  assert.equal(segs[1].speaker, "Receptionist");
  assert.equal(segs[1].text, "Not disappeared.");
});
