// DEMO MODE: a tiny offline narrator used only when no AI provider is connected.
// It does not understand your input; it shows how the interface, saves and state tracking work.

import { timeOfDay } from "./state.js";
import { segmentsFromText } from "./ui.js";

const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function demoTurn(c, input) {
  const text = input.toLowerCase();
  const here = c.location.name || "the road";
  const tod = timeOfDay(c);
  const ops = [];
  const notices = [];
  let narration;
  let combat = { active: false, round: 0, enemies: [] };
  let show = false;

  if (c.turn === 0) {
    if (!c.location.name) ops.push({ type: "location_set", target: "Crossroads Inn", field: "Demo Vale", text: "A quiet inn where three roads meet.", amount: 0 });
    ops.push({ type: "npc_upsert", target: "Mira the Innkeeper", field: "role", text: "Innkeeper", amount: 0 });
    ops.push({ type: "npc_upsert", target: "Mira the Innkeeper", field: "location", text: c.location.name || "Crossroads Inn", amount: 0 });
    ops.push({ type: "time_advance", target: "", field: "", text: "", amount: 1 });
    narration = `(DEMO MODE: no AI is connected, so this narrator only uses simple templates.)\n\nThe ${tod} air is still as you arrive at ${c.location.name || "the Crossroads Inn"}. A hearth crackles somewhere inside, and a woman with flour on her sleeves looks up from the counter.\n\nInnkeeper: "Travellers don't often come this way. What brings you here?"`;
  } else if (/attack|strike|slash|fight|punch|shoot|cast/.test(text)) {
    const hp = Math.floor(Math.random() * 60) + 20;
    combat = { active: true, round: (c.combat.round || 0) + 1, enemies: [{ name: "Training Dummy", condition: hp < 40 ? "barely standing" : "scuffed", hp_pct: hp }] };
    const rk = Object.keys(c.player.resources)[0];
    ops.push({ type: "stat_add", target: rk, field: "", text: "", amount: -3 });
    ops.push({ type: "time_advance", target: "", field: "", text: "", amount: 1 });
    show = true;
    narration = `(DEMO) Your attempt lands against a straw training dummy that the demo conjures for the purpose. It rocks back on its post. A splinter catches your hand.`;
    notices.push(`${rk} -3`);
  } else if (/buy|pay|purchase/.test(text)) {
    const cur = Object.keys(c.player.currency)[0];
    if ((c.player.currency[cur] || 0) >= 2) {
      ops.push({ type: "currency_add", target: "", field: cur, text: "", amount: -2 });
      ops.push({ type: "item_add", target: "Bread Roll", field: "Common", text: "Still warm.", amount: 1 });
      notices.push(`${cur} -2`, "Item acquired: Bread Roll");
      narration = "(DEMO) The innkeeper takes your coins and slides a warm bread roll across the counter.";
    } else narration = "(DEMO) The innkeeper glances at your empty hand and shakes her head.";
    ops.push({ type: "time_advance", target: "", field: "", text: "", amount: 2 });
  } else if (/sleep|rest/.test(text)) {
    ops.push({ type: "time_advance", target: "", field: "", text: "", amount: 480 });
    for (const [k, r] of Object.entries(c.player.resources)) if (k !== "Stress") ops.push({ type: "stat_set", target: k, field: "", text: "", amount: r.max });
    narration = "(DEMO) You rest through the night. Morning light finds you refreshed.";
  } else if (/go |travel|walk|head /.test(text)) {
    const dest = pick(["Old Mill", "Willow Ford", "Market Square"]);
    ops.push({ type: "location_set", target: dest, field: "Demo Vale", text: "A place the demo invented.", amount: 0 });
    ops.push({ type: "time_advance", target: "", field: "", text: "", amount: 45 });
    narration = `(DEMO) After a short walk you reach the ${dest}. It is quiet; the demo world has little in it.`;
  } else {
    ops.push({ type: "time_advance", target: "", field: "", text: "", amount: 5 });
    narration = `(DEMO) ${pick(["The fire pops.", "A cart rattles past outside.", "Somewhere a dog barks."])} The innkeeper watches you, waiting.\n\nInnkeeper: "${pick(["Hm. Is that so?", "Anything else?", "You're a strange one."])}"\n\nIn the full game, an AI Game Master would respond to exactly what you wrote. Connect one in Settings.`;
  }
  const segments = segmentsFromText(narration);
  const present = [...new Set(segments.filter((x) => x.type === "dialogue").map((x) => x.speaker))].map((n) => ({ name: n, label: n, voice: "" }));
  return { beats: narration, segments, present, ooc_reply: "", system_notices: notices, show_stats: show, combat, ops, memory_note: "", awaiting: "" };
}
