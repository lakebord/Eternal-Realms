// Builds the structured memory the Game Master receives each turn.
// The game never relies on the model remembering earlier turns: every request carries
// the campaign state, the rolling summary and only the most recent transcript.

import { GENRE_BY_ID, GENRE_NOTES, MODE_BY_ID } from "./genres.js";
import { clockLabel, timeOfDay } from "./state.js";

const RECENT_ENTRIES = 16;     // log entries (player + GM) sent verbatim
const RECENT_CHARS = 24000;
const MAX_NPCS_FULL = 30;

const lines = (arr) => arr.filter(Boolean).join("\n");
const kv = (o) => Object.entries(o).filter(([, v]) => v !== "" && v != null).map(([k, v]) => `${k}: ${v}`).join("; ");
const when = (t) => { const d = Math.floor(t / 1440) + 1; const h = Math.floor((t % 1440) / 60); return `D${d} ${String(h).padStart(2, "0")}h`; };

export function campaignHeader(c) {
  const genres = c.genres.map((id) => GENRE_BY_ID[id]).filter(Boolean);
  const mode = MODE_BY_ID[c.mode];
  const m = c.mechanics;
  return lines([
    `# CAMPAIGN: ${c.title}`,
    `Genres: ${genres.map((g) => g.name).join(" + ")}`,
    ...genres.map((g) => `- ${g.name}: ${GENRE_NOTES[g.id]}`),
    c.customPremise && `Custom premise (canon): ${c.customPremise}`,
    `Mode: ${mode?.name || c.mode} — ${mode?.desc || ""}${c.modeNotes ? ` Player notes: ${c.modeNotes}` : ""}`,
    `Mechanics: progression=${m.progression === "levels" ? "levels & EXP" : m.progression === "realms" ? "cultivation realms" : "no levels (realistic growth)"}; supernatural=${m.supernatural ? "yes" : "NO — no magic or powers unless a rule below says otherwise"}${m.mmo ? "; VRMMORPG simulated player population is active" : ""}`,
    c.world.name && `World: ${c.world.name}`,
    c.world.overview && `World bible:\n${c.world.overview}`,
    c.world.secretLore && `Secret lore (GM only, reveal only through play):\n${c.world.secretLore}`,
    c.rules.length ? `Campaign rules & standing player instructions (canon):\n${c.rules.map((r) => `- ${r}`).join("\n")}` : "",
  ]);
}

function playerBlock(c) {
  const P = c.player;
  const res = Object.entries(P.resources).map(([k, r]) => `${k} ${fmt(r.cur)}/${fmt(r.max)}`).join(", ");
  const attrs = Object.entries(P.attributes).map(([k, v]) => `${k} ${v}`).join(", ");
  const money = Object.entries(P.currency).map(([k, v]) => `${fmt(v)} ${k}`).join(", ");
  const inv = P.inventory.map((i) => `${i.name}${i.qty > 1 ? ` ×${i.qty}` : ""}${i.slot ? ` [${i.slot}]` : ""}${i.rarity ? ` (${i.rarity})` : ""}${i.desc ? ` — ${i.desc}` : ""}`);
  const abil = P.abilities.map((a) => `${a.name}${a.secret ? " [SECRET]" : ""}: ${a.desc}`);
  return lines([
    `# PLAYER CHARACTER — true sheet (GM only; NPCs do not know this unless recorded below)`,
    kv({ Name: P.name, Age: P.age, Gender: P.gender, Race: P.race, Occupation: P.occupation, Class: P.cls, "Social status": P.social }),
    P.appearance && `Appearance: ${P.appearance}`,
    P.background && `Background: ${P.background}`,
    P.history && `Personal history: ${P.history}`,
    P.level != null && `Level ${P.level} (EXP ${P.xp}/${P.xpNext})`,
    P.realm && `Cultivation realm: ${P.realm}`,
    `Resources: ${res}`,
    `Attributes: ${attrs}`,
    `Money: ${money || "none"}`,
    `Inventory: ${inv.length ? "\n- " + inv.join("\n- ") : "empty"}`,
    `Abilities (exactly as defined; do not weaken or invent): ${abil.length ? "\n- " + abil.join("\n- ") : "none"}`,
    P.conditions.length && `Conditions: ${P.conditions.map((x) => `${x.name}${x.desc ? ` (${x.desc})` : ""}`).join(", ")}`,
    P.titles.length && `Titles: ${P.titles.map((x) => x.name).join(", ")}`,
    P.achievements.length && `Achievements: ${P.achievements.map((x) => x.name).join(", ")}`,
    Object.keys(P.reputation).length && `Reputation: ${Object.entries(P.reputation).map(([k, v]) => `${k} ${v}`).join(", ")}`,
    P.secretNotes && `Player's secret notes: ${P.secretNotes}`,
    `# PUBLIC IDENTITY — what the world believes about the player`,
    Object.keys(P.publicIdentity).length ? kv(P.publicIdentity) : "(Nothing set: people see only what is apparent from appearance and behaviour.)",
  ]);
}

function npcBlock(c, recentText) {
  const names = Object.keys(c.npcs);
  if (!names.length) return "# NPCS\n(none recorded yet)";
  const here = (c.location.name || "").toLowerCase();
  const lowerRecent = recentText.toLowerCase();
  const score = (n) => {
    const x = c.npcs[n];
    let s = 0;
    if (lowerRecent.includes(n.toLowerCase())) s += 100;
    if (here && (x.location || "").toLowerCase().includes(here)) s += 50;
    s += Object.values(x.rel).reduce((a, b) => a + Math.abs(b), 0) / 10;
    s += (x.lastSeen || 0) / 1e6;
    return s;
  };
  const sorted = names.sort((a, b) => score(b) - score(a));
  const full = sorted.slice(0, MAX_NPCS_FULL);
  const brief = sorted.slice(MAX_NPCS_FULL);
  const out = ["# NPCS (most relevant first)"];
  for (const n of full) {
    const x = c.npcs[n];
    const rel = Object.entries(x.rel).filter(([, v]) => v).map(([k, v]) => `${k} ${v > 0 ? "+" : ""}${v}`).join(", ");
    out.push(lines([
      `## ${n}${x.status === "dead" ? " (DEAD)" : x.status && x.status !== "alive" ? ` (${x.status})` : ""}`,
      kv({ role: x.role, location: x.location, faction: x.faction, personality: x.personality, appearance: x.appearance, goal: x.goal, mood: x.mood, strength: x.strength, finances: x.finances }),
      x.secret && `secret (GM only): ${x.secret}`,
      x.notes && `notes: ${x.notes}`,
      `knows about the player: ${x.knows.length ? x.knows.slice(-12).join(" | ") : "only what they have seen in person"}`,
      rel && `feelings toward player: ${rel}`,
      x.memories.length && `shared history: ${x.memories.slice(-8).map((m) => m.text).join(" | ")}`,
    ]));
  }
  if (brief.length) out.push(`Other known NPCs: ${brief.map((n) => `${n}${c.npcs[n].status === "dead" ? " (dead)" : ""} — ${c.npcs[n].role || "?"}, ${c.npcs[n].location || "?"}`).join("; ")}`);
  return out.join("\n");
}

function worldBlock(c) {
  const fac = Object.entries(c.factions).map(([n, f]) => `- ${n}${f.kind ? ` (${f.kind})` : ""}: standing ${f.standing}${f.joined ? `, player is ${f.rank || "member"}` : ""}${f.leader ? `; leader ${f.leader}` : ""}${f.goal ? `; goal ${f.goal}` : ""}${f.enemies ? `; enemies ${f.enemies}` : ""}${f.description ? `; ${f.description}` : ""}`);
  const active = c.quests.filter((q) => q.status === "active");
  const closed = c.quests.filter((q) => q.status !== "active");
  const locs = Object.entries(c.locations).map(([n, l]) => `${n}${l.region ? ` [${l.region}]` : ""}${l.visited ? "" : " (heard of)"}`);
  return lines([
    fac.length && `# FACTIONS\n${fac.join("\n")}`,
    `# QUESTS`,
    active.length ? active.map((q) => `- [${q.kind}] ${q.title}: ${q.desc}${q.log.length ? ` | progress: ${q.log.slice(-3).map((l) => l.text).join(" → ")}` : ""}`).join("\n") : "(no active quests)",
    closed.length && `Closed: ${closed.slice(-15).map((q) => `${q.title} (${q.status})`).join(", ")}`,
    locs.length && `# KNOWN LOCATIONS\n${locs.join(", ")}`,
    c.properties.length && `# PROPERTY & BUSINESSES\n${c.properties.map((p) => `- ${p.name}: ${p.desc}${p.value ? ` (value ${p.value})` : ""}`).join("\n")}`,
    Object.keys(c.prices).length && `# ESTABLISHED PRICES\n${Object.entries(c.prices).slice(-40).map(([k, v]) => `${k}: ${v}`).join("; ")}`,
    c.lore.length && `# ESTABLISHED LORE\n${c.lore.slice(-30).map((l) => `- ${l.topic ? l.topic + ": " : ""}${l.text}`).join("\n")}`,
    c.facts.length && `# ESTABLISHED FACTS\n${c.facts.slice(-40).map((f) => `- ${f.text}`).join("\n")}`,
    c.mysteries.length && `# MYSTERIES\nOpen (unresolved, do not treat speculation as fact): ${c.mysteries.filter((m) => !m.resolved).map((m) => m.q).join(" | ") || "none"}\nResolved: ${c.mysteries.filter((m) => m.resolved).slice(-10).map((m) => `${m.q} → ${m.answer}`).join(" | ") || "none"}`,
    c.events.length && `# RECENT WORLD EVENTS\n${c.events.slice(-15).map((e) => `- ${when(e.t)} [${e.scope}] ${e.text}`).join("\n")}`,
    c.decisions.length && `# PLAYER DECISIONS\n${c.decisions.slice(-10).map((d) => `- ${d.text}`).join("\n")}`,
    c.mechanics.mmo && Object.keys(c.mmo.rankings).length && `# RANKINGS\n${Object.entries(c.mmo.rankings).map(([b, r]) => `${b}: ${Object.entries(r).map(([k, v]) => `${k} ${v}`).join(", ")}`).join("\n")}`,
    c.mechanics.mmo && c.mmo.chat.length && `# RECENT CHAT\n${c.mmo.chat.slice(-12).map((m) => `[${m.ch}] ${m.who}: ${m.text}`).join("\n")}`,
  ]);
}

export function recentTranscript(c) {
  const entries = c.log.slice(Math.max(c.summarizedUpTo, c.log.length - RECENT_ENTRIES));
  let text = "";
  for (let i = entries.length - 1; i >= 0; i--) {
    const e = entries[i];
    const label = e.role === "player" ? "PLAYER" : e.role === "gm" ? "GM" : e.role === "sim" ? "OFF-SCREEN" : "SYSTEM";
    const chunk = `[${label}] ${e.text}${e.notices?.length ? `\n  (system: ${e.notices.join("; ")})` : ""}\n`;
    if (text.length + chunk.length > RECENT_CHARS) break;
    text = chunk + text;
  }
  return text.trim();
}

export function buildTurnContext(c) {
  const recent = recentTranscript(c);
  const combat = c.combat.active ? `Combat in progress, round ${c.combat.round}. Enemies: ${c.combat.enemies.map((e) => `${e.name} (${e.condition})`).join(", ")}` : "No combat.";
  return lines([
    campaignHeader(c),
    playerBlock(c),
    `# NOW\n${clockLabel(c)} (${timeOfDay(c)}). Location: ${c.location.name || "unknown"}${c.location.region ? `, ${c.location.region}` : ""}. ${combat}${c.paused ? "\nTHE GAME IS PAUSED: answer out of character, do not advance time or the scene, return no ops except rule_add." : ""}`,
    npcBlock(c, recent),
    worldBlock(c),
    `# STORY SO FAR (rolling summary)\n${c.summary || "(The campaign has just begun.)"}`,
    `# RECENT TRANSCRIPT (oldest first)\n${recent || "(none yet)"}`,
  ]);
}

export function buildSimContext(c, elapsedMinutes) {
  return lines([
    campaignHeader(c),
    `# PLAYER (for context only; never decide their actions)\n${c.player.name}, at ${c.location.name || "unknown"}. Public identity: ${kv(c.player.publicIdentity) || "ordinary"}.`,
    `# NOW\n${clockLabel(c)}. Simulate what happened in the world during the last ${Math.round(elapsedMinutes / 60)} hours.`,
    npcBlock(c, ""),
    worldBlock(c),
    `# STORY SO FAR\n${c.summary || "(just begun)"}`,
  ]);
}

export function buildSummaryContext(c, upTo) {
  const old = c.log.slice(c.summarizedUpTo, upTo).map((e) => `[${e.role.toUpperCase()}] ${e.text}`).join("\n");
  return lines([
    `# CAMPAIGN: ${c.title} — player character ${c.player.name}`,
    `# PREVIOUS SUMMARY\n${c.summary || "(none)"}`,
    `# OLDER TRANSCRIPT TO FOLD IN\n${old}`,
  ]);
}

export function needsSummary(c) {
  return c.log.length - c.summarizedUpTo > RECENT_ENTRIES + 10;
}
export function summaryCut(c) {
  return c.log.length - RECENT_ENTRIES;
}

function fmt(n) {
  return Number.isInteger(n) ? n.toLocaleString("en-US") : (Math.round(n * 100) / 100).toLocaleString("en-US");
}
export { fmt };

// What the Narrator needs: tone, scene, who is present, recent prose, the player's words and the GM's beats.
export function buildNarrateContext(c, input, result, priorLog) {
  const genres = c.genres.map((id) => GENRE_BY_ID[id]).filter(Boolean);
  const P = c.player;
  const present = result.present.map((p) => {
    const k = Object.keys(c.npcs).find((n) => n.toLowerCase() === p.name.toLowerCase());
    const x = k ? c.npcs[k] : null;
    return `- label "${p.label}"${p.label !== p.name ? ` (true name ${p.name}; the player doesn't know it, don't use it)` : ""}${p.voice ? `; voice: ${p.voice}` : ""}${x?.appearance ? `; looks: ${x.appearance}` : ""}${x?.personality ? `; personality: ${x.personality}` : ""}${x?.mood ? `; mood: ${x.mood}` : ""}`;
  });
  const recent = [];
  for (const e of priorLog.slice(-8)) {
    if (e.role === "player") recent.push(`[PLAYER] ${e.text}`);
    else if (e.role === "gm") recent.push(`[NARRATION] ${e.text}`);
  }
  return lines([
    `# TONE`,
    `Genres: ${genres.map((g) => `${g.name} (${GENRE_NOTES[g.id]})`).join("; ")}`,
    c.customPremise && `Premise: ${c.customPremise}`,
    c.world.name && `World: ${c.world.name}`,
    `# SCENE`,
    `${clockLabel(c)} (${timeOfDay(c)}). Location: ${c.location.name || "unknown"}${c.location.desc ? ` — ${c.location.desc}` : ""}${c.combat.active ? ". Combat is under way." : ""}`,
    `# THE PLAYER CHARACTER (refer to them as "you")`,
    `${P.name}${P.appearance ? `; appearance: ${P.appearance}` : ""}. Never write their words, choices, feelings or unstated actions.`,
    `# PRESENT`,
    present.length ? present.join("\n") : "(no one else)",
    `# RECENT STORY (for continuity of style; don't repeat it)`,
    recent.join("\n") || "(this is the opening scene)",
    `# WHAT THE PLAYER WROTE THIS TURN`,
    input,
  ]);
}
