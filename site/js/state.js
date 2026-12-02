// Campaign data model. Everything the game knows lives in one plain JSON object,
// so it can be saved, branched, exported and restored exactly.

import { mechanicsFor } from "./genres.js";

export const SCHEMA_VERSION = 1;

export const uid = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2));
export const clone = (o) => (typeof structuredClone === "function" ? structuredClone(o) : JSON.parse(JSON.stringify(o)));

export const REL_DIMENSIONS = ["trust", "friendship", "respect", "loyalty", "fear", "hatred", "suspicion", "rivalry", "romance"];

export function newCampaign(spec) {
  const mech = mechanicsFor(spec.genres);
  const progression = spec.progression || mech.progression;
  const resources = {};
  for (const [k, v] of Object.entries(spec.resources || mech.resources)) {
    const max = Number(v) || 0;
    resources[k] = { cur: k === "Stress" ? 0 : max, max };
  }
  const attributes = {};
  for (const a of spec.attributes || mech.attributes) attributes[a] = spec.attrValues?.[a] ?? 10;
  const currencyName = (spec.currencyName || mech.currency || "Coins").trim();
  const now = Date.now();

  const p = spec.player || {};
  const c = {
    v: SCHEMA_VERSION,
    id: uid(),
    title: spec.title || `${p.name || "Nameless"}'s Tale`,
    created: now,
    updated: now,
    turn: 0,
    genres: spec.genres,
    customPremise: spec.customPremise || "",
    mode: spec.mode || "balanced",
    modeNotes: spec.modeNotes || "",
    mechanics: { progression, supernatural: spec.supernatural ?? mech.supernatural, mmo: mech.mmo, theme: spec.theme || mech.theme },
    world: {
      name: spec.world?.name || "",
      overview: spec.world?.overview || "",
      rules: [...(spec.world?.rules || [])],
      secretLore: spec.world?.secretLore || "",
      startScenario: spec.world?.startScenario || "",
    },
    player: {
      name: p.name || "Nameless",
      age: p.age || "", gender: p.gender || "", race: p.race || "", appearance: p.appearance || "",
      occupation: p.occupation || "", cls: p.cls || "", background: p.background || "", social: p.social || "",
      history: p.history || "", portrait: p.portrait || "",
      level: progression === "levels" ? Math.max(1, Number(p.level) || 1) : null,
      realm: progression === "realms" ? (p.realm || "Body Tempering, 1st layer") : null,
      xp: 0,
      xpNext: progression === "levels" ? xpForLevel(Math.max(1, Number(p.level) || 1)) : 0,
      resources,
      attributes,
      currency: { [currencyName]: Number(spec.wealth) || 0 },
      inventory: (spec.equipment || []).map((name) => ({ name, qty: 1, desc: "", rarity: "", slot: "" })),
      abilities: (spec.abilities || []).filter((a) => a.name).map((a) => ({ name: a.name, desc: a.desc || "", secret: !!a.secret })),
      conditions: [],
      titles: [],
      achievements: [],
      reputation: {},
      publicIdentity: { ...(spec.publicIdentity || {}) },
      secretNotes: p.secretNotes || "",
    },
    clock: { minutes: 8 * 60, startLabel: spec.startDate || "" },
    location: { name: spec.startLocation || "", region: "", desc: "" },
    locations: {},
    npcs: {},
    factions: {},
    quests: [],
    properties: [],
    prices: {},
    lore: [],
    facts: [],
    mysteries: [],
    events: [],
    decisions: [],
    rules: [...(spec.rules || [])],
    mmo: { chat: [], rankings: {} },
    combat: { active: false, round: 0, enemies: [] },
    summary: "",
    summarizedUpTo: 0,
    log: [],
    sim: { lastMinutes: 8 * 60 },
    paused: false,
    parentId: spec.parentId || null,
    branchName: spec.branchName || "",
    rejected: [],
  };
  if (c.location.name) c.locations[c.location.name] = { region: "", desc: "", visited: true };
  return c;
}

export function xpForLevel(level) {
  return Math.round(100 * Math.pow(level, 1.6));
}

// In-world clock: Day N | HH:MM AM/PM
export function clockParts(c) {
  const m = Math.max(0, Math.floor(c.clock.minutes));
  const day = Math.floor(m / 1440) + 1;
  const mins = m % 1440;
  const h24 = Math.floor(mins / 60), mm = mins % 60;
  const ampm = h24 < 12 ? "AM" : "PM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { day, time: `${String(h12).padStart(2, "0")}:${String(mm).padStart(2, "0")} ${ampm}`, h24 };
}
export function clockLabel(c) {
  const { day, time } = clockParts(c);
  return `Day ${day} | ${time}`;
}
export function timeOfDay(c) {
  const h = clockParts(c).h24;
  return h < 5 ? "night" : h < 8 ? "dawn" : h < 12 ? "morning" : h < 17 ? "afternoon" : h < 20 ? "evening" : "night";
}

export function emptyRel() {
  return Object.fromEntries(REL_DIMENSIONS.map((d) => [d, 0]));
}

export function ensureNpc(c, name) {
  const key = findKey(c.npcs, name) || name.trim();
  if (!c.npcs[key]) {
    c.npcs[key] = { role: "", location: "", personality: "", appearance: "", goal: "", status: "alive", secret: "", notes: "", mood: "", faction: "", strength: "", finances: "", knows: [], rel: emptyRel(), memories: [], firstSeen: c.clock.minutes, lastSeen: c.clock.minutes };
  }
  return key;
}

export function ensureFaction(c, name) {
  const key = findKey(c.factions, name) || name.trim();
  if (!c.factions[key]) c.factions[key] = { kind: "", leader: "", goal: "", resources: "", enemies: "", members: "", description: "", standing: 0, joined: false, rank: "" };
  return key;
}

// Case-insensitive key lookup so "the guard captain" and "The Guard Captain" stay one entry.
export function findKey(obj, name) {
  if (!name) return null;
  const n = name.trim().toLowerCase();
  return Object.keys(obj).find((k) => k.toLowerCase() === n) || null;
}

export function findIndexByName(list, name, prop = "name") {
  const n = (name || "").trim().toLowerCase();
  return list.findIndex((x) => (x[prop] || "").toLowerCase() === n);
}

// Upgrade older saves in place.
export function migrate(c) {
  if (!c || typeof c !== "object") throw new Error("Not a campaign");
  c.v = c.v || 1;
  c.rejected = c.rejected || [];
  c.mmo = c.mmo || { chat: [], rankings: {} };
  c.sim = c.sim || { lastMinutes: c.clock?.minutes || 0 };
  return c;
}
