// JSON schema the Game Master must answer with (enforced by structured outputs).
// Every state change is an "op" so the client can validate and apply it exactly.

export const OP_TYPES = [
  "stat_set", "stat_add", "resource_max_set",
  "xp_add", "level_set",
  "item_add", "item_remove", "item_update", "equip", "unequip",
  "currency_add",
  "ability_add", "ability_update", "ability_remove",
  "condition_add", "condition_remove",
  "title_add", "achievement_add", "reputation_change",
  "public_identity_set",
  "npc_upsert", "npc_learns", "npc_dead", "npc_move",
  "relationship_change", "relationship_note",
  "quest_add", "quest_update", "quest_complete", "quest_fail", "quest_abandon",
  "faction_upsert", "faction_standing", "faction_join", "faction_leave",
  "location_set", "location_discover",
  "time_advance",
  "property_add", "property_remove",
  "price_note",
  "lore_add", "fact_add", "mystery_add", "mystery_resolve",
  "world_event", "decision_log",
  "mmo_chat", "ranking_set",
  "rule_add"
];

const op = {
  type: "object",
  additionalProperties: false,
  required: ["type", "target", "field", "text", "amount"],
  properties: {
    type: { type: "string", enum: OP_TYPES },
    target: { type: "string", description: "Who/what the op is about: an NPC name, item name, quest title, faction, stat, location, chat speaker, ranking board. Empty string if unused." },
    field: { type: "string", description: "Sub-key: stat name, NPC attribute, relationship dimension, currency name, quest status, chat channel, rank label, equipment slot. Empty string if unused." },
    text: { type: "string", description: "Text payload: description, value, reason or chat line. Empty string if unused." },
    amount: { type: "number", description: "Numeric payload: quantity, delta, minutes, value. 0 if unused." }
  }
};

export const TURN_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["beats", "present", "ooc_reply", "system_notices", "show_stats", "combat", "ops", "memory_note", "awaiting"],
  properties: {
    beats: { type: "string", description: "Factual outline of what happens this turn, in order, for the Narrator to write up. Include the outcome of the player's attempt, what NPCs do, and what they say (exact lines in quotes when the wording matters, otherwise the gist). No prose styling. Never the player character's voluntary words, choices or thoughts." },
    present: {
      type: "array",
      description: "Characters (not the player) who are present or speak this turn.",
      items: {
        type: "object", additionalProperties: false,
        required: ["name", "label", "voice"],
        properties: {
          name: { type: "string", description: "Exact NPC name as recorded in state, or a short descriptive tag if unnamed (e.g. 'Scarred swordsman')." },
          label: { type: "string", description: "How the PLAYER refers to them right now: their name if the player knows it, otherwise a short description." },
          voice: { type: "string", description: "A few words on how they speak (curt, nervous, formal, drawling...)." }
        }
      }
    },
    ooc_reply: { type: "string", description: "Out-of-character answer to the player if they asked the GM something OOC, else empty." },
    system_notices: { type: "array", items: { type: "string" }, description: "Short game-system notifications (enemy defeated, EXP, item acquired). Empty when nothing game-mechanical happened." },
    show_stats: { type: "boolean", description: "True only during combat or when vital stats changed meaningfully." },
    combat: {
      type: "object",
      additionalProperties: false,
      required: ["active", "round", "enemies"],
      properties: {
        active: { type: "boolean" },
        round: { type: "integer" },
        enemies: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["name", "condition", "hp_pct"],
            properties: {
              name: { type: "string" },
              condition: { type: "string" },
              hp_pct: { type: "integer", description: "Estimated remaining health 0-100, as far as the player can judge; -1 if unknown." }
            }
          }
        }
      }
    },
    ops: { type: "array", items: op },
    memory_note: { type: "string", description: "One line for the long-term event log if something important happened this turn, else empty." },
    awaiting: { type: "string", description: "Very short note of what the world is waiting on from the player (e.g. 'The guard awaits your answer'). Empty if nothing specific." }
  }
};

export const NARRATE_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["segments"],
  properties: {
    segments: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["type", "speaker", "text"],
        properties: {
          type: { type: "string", enum: ["narration", "dialogue"] },
          speaker: { type: "string", description: "For dialogue: the speaker exactly as given in PRESENT (use their label). Empty for narration." },
          text: { type: "string", description: "Narration: one paragraph of prose. Dialogue: only the spoken words, without quotation marks or speaker tags; brief action beats belong in a separate narration segment." }
        }
      }
    }
  }
};

export const SIM_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["digest", "ops"],
  properties: {
    digest: { type: "string", description: "2-6 short bullet lines of off-screen developments the player could plausibly hear about. Empty if nothing notable." },
    ops: { type: "array", items: op }
  }
};

export const SUMMARY_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["summary"],
  properties: {
    summary: { type: "string", description: "Updated rolling story summary." }
  }
};

export const WORLD_SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["world_name", "overview", "rules", "factions", "npcs", "locations", "opening"],
  properties: {
    world_name: { type: "string" },
    overview: { type: "string", description: "Concise world bible: history, geography, technology, power system, economy and currency, social order." },
    rules: { type: "array", items: { type: "string" }, description: "Hard world laws and campaign rules (canon)." },
    factions: {
      type: "array",
      items: {
        type: "object", additionalProperties: false,
        required: ["name", "kind", "leader", "goal", "standing", "description"],
        properties: {
          name: { type: "string" }, kind: { type: "string" }, leader: { type: "string" },
          goal: { type: "string" }, standing: { type: "integer" }, description: { type: "string" }
        }
      }
    },
    npcs: {
      type: "array",
      items: {
        type: "object", additionalProperties: false,
        required: ["name", "role", "location", "personality", "goal", "secret"],
        properties: {
          name: { type: "string" }, role: { type: "string" }, location: { type: "string" },
          personality: { type: "string" }, goal: { type: "string" }, secret: { type: "string" }
        }
      }
    },
    locations: {
      type: "array",
      items: {
        type: "object", additionalProperties: false,
        required: ["name", "region", "description"],
        properties: { name: { type: "string" }, region: { type: "string" }, description: { type: "string" } }
      }
    },
    opening: { type: "string", description: "Short note on the opening situation for the first scene. Do not write the player's actions." }
  }
};
