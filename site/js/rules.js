// Applies the Game Master's state changes ("ops") to a campaign, validating each one.
// Invalid or impossible ops are rejected and recorded instead of silently corrupting state.

import { ensureNpc, ensureFaction, findKey, findIndexByName, xpForLevel, REL_DIMENSIONS } from "./state.js";

const MAX_TEXT = 2000;
const NPC_FIELDS = ["role", "location", "personality", "appearance", "goal", "status", "secret", "notes", "mood", "faction", "strength", "finances"];
const FACTION_FIELDS = ["leader", "kind", "goal", "resources", "enemies", "description", "members"];
const QUEST_KINDS = ["main", "side", "hidden", "personal", "faction", "emergency", "investigation", "exploration", "world"];

const str = (v, max = MAX_TEXT) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const num = (v) => (typeof v === "number" && Number.isFinite(v) ? v : 0);

export function validateOp(op) {
  if (!op || typeof op !== "object") return null;
  const type = str(op.type, 40);
  if (!type) return null;
  return { type, target: str(op.target, 200), field: str(op.field, 120), text: str(op.text), amount: num(op.amount) };
}

export function applyOps(c, rawOps, source = "gm") {
  const applied = [], rejected = [], notices = [];
  const t = c.clock.minutes;
  const reject = (op, why) => { rejected.push({ op, why }); c.rejected.push({ t, source, op, why }); if (c.rejected.length > 100) c.rejected.shift(); };
  const P = c.player;

  for (const raw of Array.isArray(rawOps) ? rawOps : []) {
    const op = validateOp(raw);
    if (!op) { reject(raw, "malformed"); continue; }
    const { type, target, field, text, amount } = op;
    try {
      switch (type) {
        // ---------- character ----------
        case "stat_set":
        case "stat_add": {
          if (!target) { reject(op, "no stat named"); break; }
          const rk = findKey(P.resources, target);
          if (rk) {
            const r = P.resources[rk];
            r.cur = type === "stat_set" ? amount : r.cur + amount;
            if (r.max > 0 && rk !== "Stress") r.cur = Math.min(r.cur, r.max);
            r.cur = Math.max(rk === "Stress" ? 0 : -9e15, Math.round(r.cur * 100) / 100);
          } else {
            const ak = findKey(P.attributes, target) || target;
            P.attributes[ak] = type === "stat_set" ? amount : (num(P.attributes[ak]) + amount);
          }
          applied.push(op); break;
        }
        case "resource_max_set": {
          if (!target || amount <= 0) { reject(op, "bad maximum"); break; }
          const rk = findKey(P.resources, target) || target;
          P.resources[rk] = P.resources[rk] || { cur: amount, max: amount };
          P.resources[rk].max = amount;
          applied.push(op); break;
        }
        case "xp_add": {
          if (P.level == null) { reject(op, "this campaign does not use levels"); break; }
          P.xp += amount;
          while (P.xp >= P.xpNext && P.xpNext > 0) {
            P.xp -= P.xpNext; P.level += 1; P.xpNext = xpForLevel(P.level);
            notices.push(`Level up! You are now level ${P.level}.`);
          }
          if (P.xp < 0) P.xp = 0;
          applied.push(op); break;
        }
        case "level_set": {
          if (field.toLowerCase().includes("realm") || (P.realm != null && text)) { P.realm = text || P.realm; applied.push(op); break; }
          if (P.level == null) { reject(op, "this campaign does not use levels"); break; }
          if (amount >= 1) { P.level = Math.round(amount); P.xpNext = xpForLevel(P.level); }
          applied.push(op); break;
        }

        // ---------- items & money ----------
        case "item_add": {
          if (!target) { reject(op, "no item"); break; }
          const qty = amount > 0 ? Math.round(amount) : 1;
          const i = findIndexByName(P.inventory, target);
          if (i >= 0) { P.inventory[i].qty += qty; if (text) P.inventory[i].desc = text; }
          else P.inventory.push({ name: target, qty, desc: text, rarity: field, slot: "" });
          applied.push(op); break;
        }
        case "item_remove": {
          const i = findIndexByName(P.inventory, target);
          if (i < 0) { reject(op, `"${target}" is not in the inventory`); break; }
          const qty = amount > 0 ? Math.round(amount) : 1;
          if (qty > P.inventory[i].qty) { reject(op, `only ${P.inventory[i].qty} × ${P.inventory[i].name} held`); break; }
          P.inventory[i].qty -= qty;
          if (P.inventory[i].qty <= 0) P.inventory.splice(i, 1);
          applied.push(op); break;
        }
        case "item_update": {
          const i = findIndexByName(P.inventory, target);
          if (i < 0) { reject(op, `"${target}" is not in the inventory`); break; }
          if (text) P.inventory[i].desc = text;
          if (field) P.inventory[i].rarity = field;
          applied.push(op); break;
        }
        case "equip":
        case "unequip": {
          const i = findIndexByName(P.inventory, target);
          if (i < 0) { reject(op, `"${target}" is not in the inventory`); break; }
          P.inventory[i].slot = type === "equip" ? (field || "equipped") : "";
          applied.push(op); break;
        }
        case "currency_add": {
          const name = findKey(P.currency, field) || field || Object.keys(P.currency)[0] || "Coins";
          const next = num(P.currency[name]) + amount;
          if (next < 0 && !c.rules.some((r) => /debt|negative balance/i.test(r))) { reject(op, `not enough ${name} (have ${P.currency[name] || 0})`); break; }
          P.currency[name] = Math.round(next * 100) / 100;
          applied.push(op); break;
        }
        case "property_add": {
          if (!target) { reject(op, "no property"); break; }
          const entry = { name: target, desc: text, value: amount };
          const j = findIndexByName(c.properties, target);
          if (j >= 0) c.properties[j] = { ...c.properties[j], ...entry }; else c.properties.push(entry);
          applied.push(op); break;
        }
        case "property_remove": {
          const j = findIndexByName(c.properties, target);
          if (j < 0) { reject(op, `no property "${target}"`); break; }
          c.properties.splice(j, 1); applied.push(op); break;
        }
        case "price_note": {
          if (!target) { reject(op, "no good"); break; }
          c.prices[`${target}${field ? ` @ ${field}` : ""}`] = `${amount} ${text}`.trim();
          applied.push(op); break;
        }

        // ---------- abilities, conditions, honours ----------
        case "ability_add":
        case "ability_update": {
          if (!target) { reject(op, "no ability"); break; }
          const i = findIndexByName(P.abilities, target);
          const secret = field.toLowerCase() === "secret";
          if (i >= 0) { if (text) P.abilities[i].desc = text; if (field) P.abilities[i].secret = secret; }
          else P.abilities.push({ name: target, desc: text, secret });
          applied.push(op); break;
        }
        case "ability_remove": {
          const i = findIndexByName(P.abilities, target);
          if (i < 0) { reject(op, `no ability "${target}"`); break; }
          P.abilities.splice(i, 1); applied.push(op); break;
        }
        case "condition_add": {
          if (!target) { reject(op, "no condition"); break; }
          const i = findIndexByName(P.conditions, target);
          if (i >= 0) P.conditions[i].desc = text || P.conditions[i].desc;
          else P.conditions.push({ name: target, desc: text });
          applied.push(op); break;
        }
        case "condition_remove": {
          const i = findIndexByName(P.conditions, target);
          if (i < 0) { reject(op, `no condition "${target}"`); break; }
          P.conditions.splice(i, 1); applied.push(op); break;
        }
        case "title_add":
        case "achievement_add": {
          const list = type === "title_add" ? P.titles : P.achievements;
          if (!target || findIndexByName(list, target) >= 0) { reject(op, "missing or duplicate"); break; }
          list.push({ name: target, desc: text, t });
          applied.push(op); break;
        }
        case "reputation_change": {
          const k = findKey(P.reputation, target) || target || "General";
          P.reputation[k] = num(P.reputation[k]) + amount;
          applied.push(op); break;
        }
        case "public_identity_set": {
          if (!field) { reject(op, "no field"); break; }
          P.publicIdentity[field] = text;
          applied.push(op); break;
        }

        // ---------- NPCs & relationships ----------
        case "npc_upsert": {
          if (!target) { reject(op, "no NPC"); break; }
          const k = ensureNpc(c, target);
          const npc = c.npcs[k];
          const f = field.toLowerCase();
          if (npc.status === "dead" && f === "status" && !/reviv|resurrect/i.test(text)) { reject(op, `${k} is dead`); break; }
          if (f === "knows") { if (text) npc.knows.push(text); }
          else if (NPC_FIELDS.includes(f)) npc[f] = text;
          else if (f) npc.notes = [npc.notes, `${field}: ${text}`].filter(Boolean).join("; ").slice(-MAX_TEXT);
          npc.lastSeen = t;
          applied.push(op); break;
        }
        case "npc_learns": {
          if (!target || !text) { reject(op, "missing"); break; }
          const k = ensureNpc(c, target);
          c.npcs[k].knows.push(text); if (c.npcs[k].knows.length > 40) c.npcs[k].knows.shift();
          applied.push(op); break;
        }
        case "npc_dead": {
          const k = findKey(c.npcs, target) || (target ? ensureNpc(c, target) : null);
          if (!k) { reject(op, "no NPC"); break; }
          c.npcs[k].status = "dead";
          c.npcs[k].notes = [c.npcs[k].notes, `Died: ${text}`].filter(Boolean).join("; ");
          c.events.push({ t, text: `${k} died. ${text}`.trim(), scope: "local" });
          applied.push(op); break;
        }
        case "npc_move": {
          const k = findKey(c.npcs, target);
          if (!k) { reject(op, `unknown NPC "${target}"`); break; }
          if (c.npcs[k].status === "dead") { reject(op, `${k} is dead`); break; }
          c.npcs[k].location = text; applied.push(op); break;
        }
        case "relationship_change": {
          if (!target) { reject(op, "no NPC"); break; }
          const dim = field.toLowerCase();
          if (!REL_DIMENSIONS.includes(dim)) { reject(op, `unknown relationship "${field}"`); break; }
          const k = ensureNpc(c, target);
          const r = c.npcs[k].rel;
          r[dim] = Math.max(-100, Math.min(100, num(r[dim]) + Math.max(-50, Math.min(50, amount))));
          if (text) { c.npcs[k].memories.push({ t, text: `${dim} ${amount >= 0 ? "+" : ""}${amount}: ${text}` }); if (c.npcs[k].memories.length > 40) c.npcs[k].memories.shift(); }
          applied.push(op); break;
        }
        case "relationship_note": {
          if (!target || !text) { reject(op, "missing"); break; }
          const k = ensureNpc(c, target);
          c.npcs[k].memories.push({ t, text }); if (c.npcs[k].memories.length > 40) c.npcs[k].memories.shift();
          applied.push(op); break;
        }

        // ---------- quests ----------
        case "quest_add": {
          if (!target) { reject(op, "no title"); break; }
          if (findIndexByName(c.quests, target, "title") >= 0) { reject(op, "quest already exists"); break; }
          c.quests.push({ title: target, kind: QUEST_KINDS.includes(field.toLowerCase()) ? field.toLowerCase() : "side", desc: text, status: "active", log: [], t });
          notices.push(`New quest: ${target}`);
          applied.push(op); break;
        }
        case "quest_update":
        case "quest_complete":
        case "quest_fail":
        case "quest_abandon": {
          const i = findIndexByName(c.quests, target, "title");
          if (i < 0) {
            if (type === "quest_update") { c.quests.push({ title: target, kind: "side", desc: text, status: "active", log: [], t }); applied.push(op); break; }
            reject(op, `no quest "${target}"`); break;
          }
          const q = c.quests[i];
          if (text) q.log.push({ t, text });
          if (type !== "quest_update") q.status = { quest_complete: "completed", quest_fail: "failed", quest_abandon: "abandoned" }[type];
          applied.push(op); break;
        }

        // ---------- factions ----------
        case "faction_upsert": {
          if (!target) { reject(op, "no faction"); break; }
          const k = ensureFaction(c, target);
          const f = field.toLowerCase();
          if (FACTION_FIELDS.includes(f)) c.factions[k][f] = text;
          else if (text) c.factions[k].description = [c.factions[k].description, text].filter(Boolean).join(" ");
          applied.push(op); break;
        }
        case "faction_standing": {
          if (!target) { reject(op, "no faction"); break; }
          const k = ensureFaction(c, target);
          c.factions[k].standing = Math.max(-100, Math.min(100, num(c.factions[k].standing) + amount));
          applied.push(op); break;
        }
        case "faction_join":
        case "faction_leave": {
          if (!target) { reject(op, "no faction"); break; }
          const k = ensureFaction(c, target);
          c.factions[k].joined = type === "faction_join";
          c.factions[k].rank = type === "faction_join" ? (field || "Member") : "";
          applied.push(op); break;
        }

        // ---------- places & time ----------
        case "location_set": {
          if (!target) { reject(op, "no location"); break; }
          const k = findKey(c.locations, target) || target;
          c.locations[k] = { ...(c.locations[k] || {}), region: field || c.locations[k]?.region || "", desc: text || c.locations[k]?.desc || "", visited: true };
          c.location = { name: k, region: c.locations[k].region, desc: c.locations[k].desc };
          applied.push(op); break;
        }
        case "location_discover": {
          if (!target) { reject(op, "no location"); break; }
          const k = findKey(c.locations, target) || target;
          c.locations[k] = { ...(c.locations[k] || { visited: false }), region: field || c.locations[k]?.region || "", desc: text || c.locations[k]?.desc || "" };
          applied.push(op); break;
        }
        case "time_advance": {
          if (amount < 0 || amount > 60 * 24 * 400) { reject(op, "time can only move forward (max ~1 year per turn)"); break; }
          c.clock.minutes += Math.round(amount);
          applied.push(op); break;
        }

        // ---------- knowledge ----------
        case "lore_add": if (text) { c.lore.push({ topic: target, text, t }); applied.push(op); } else reject(op, "empty"); break;
        case "fact_add": if (text || target) { c.facts.push({ text: text || target, t }); applied.push(op); } else reject(op, "empty"); break;
        case "mystery_add": if (target || text) { c.mysteries.push({ q: target || text, note: target ? text : "", resolved: false, t }); applied.push(op); } else reject(op, "empty"); break;
        case "mystery_resolve": {
          const i = findIndexByName(c.mysteries, target, "q");
          if (i < 0) { c.mysteries.push({ q: target, resolved: true, answer: text, t }); }
          else { c.mysteries[i].resolved = true; c.mysteries[i].answer = text; }
          applied.push(op); break;
        }
        case "world_event": if (text) { c.events.push({ t, text, scope: field || "local", src: source }); applied.push(op); } else reject(op, "empty"); break;
        case "decision_log": if (text) { c.decisions.push({ t, text }); applied.push(op); } else reject(op, "empty"); break;
        case "rule_add": if (text && !c.rules.includes(text)) { c.rules.push(text); applied.push(op); } else reject(op, "empty or duplicate"); break;

        // ---------- VRMMORPG ----------
        case "mmo_chat": {
          if (!text) { reject(op, "empty"); break; }
          c.mmo.chat.push({ t, ch: field || "Global", who: target || "System", text });
          if (c.mmo.chat.length > 300) c.mmo.chat.splice(0, c.mmo.chat.length - 300);
          applied.push(op); break;
        }
        case "ranking_set": {
          if (!target || !field) { reject(op, "missing board or rank"); break; }
          c.mmo.rankings[target] = c.mmo.rankings[target] || {};
          c.mmo.rankings[target][field] = text;
          applied.push(op); break;
        }
        default: reject(op, "unknown op type");
      }
    } catch (e) {
      reject(op, `error: ${e.message}`);
    }
  }
  // Trim long histories so saves stay small.
  for (const key of ["events", "lore", "facts", "decisions"]) if (c[key].length > 400) c[key].splice(0, c[key].length - 400);
  return { applied, rejected, notices };
}
