// App shell: main menu, campaign creation, world creator, library, archives, settings.

import { h, toast, modal, confirmBox, promptBox, download, pickFile, readFileText, imageToPortrait, ago } from "./ui.js";
import { GENRES, GENRE_BY_ID, MODES, mechanicsFor, genreNames } from "./genres.js";
import { newCampaign, clone, uid, migrate, clockLabel } from "./state.js";
import { applyOps } from "./rules.js";
import { serverStatus, aiAvailable, callGM, GMError } from "./gm.js";
import { Game } from "./game.js";
import * as store from "./store.js";

const SETTINGS_KEY = "er.settings.v1";
const DEFAULT_SETTINGS = { userKey: "", accessCode: "", model: "", effort: "medium", narratorModel: "", narratorEffort: "low", textSize: 1.13, simEvery: 8, stream: true, theme: "auto", showContinuity: false, enterNewline: false };

function loadSettings() {
  try { return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}") }; } catch { return { ...DEFAULT_SETTINGS }; }
}

class App {
  constructor(root) {
    this.root = root;
    this.settings = loadSettings();
    this.status = { reachable: false };
    this.game = null;
    this.applyTextSize();
  }

  saveSettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch {}
    this.applyTextSize();
  }
  applyTextSize() { document.documentElement.style.setProperty("--story-size", `${this.settings.textSize}rem`); }
  get ai() { return aiAvailable(this.status, this.settings); }

  async start() {
    store.requestPersistence();
    this.status = await serverStatus(true);
    this.menu();
  }

  screen(...kids) {
    this.game = null;
    document.body.dataset.theme = this.settings.theme !== "auto" ? this.settings.theme : "fantasy";
    const s = h("div", { class: "screen" }, h("div", { class: "wrap" }, ...kids));
    this.root.replaceChildren(s);
    s.scrollTop = 0;
    return s;
  }
  back(label = "← Main menu") { return h("button", { class: "btn ghost sm", onclick: () => this.menu() }, label); }

  // ------------------------------------------------------------------ main menu
  async menu() {
    this.game = null;
    document.body.dataset.theme = this.settings.theme !== "auto" ? this.settings.theme : "fantasy";
    const campaigns = (await store.all("campaigns")).sort((a, b) => b.updated - a.updated);
    const latest = campaigns[0];
    const badge = this.ai
      ? h("div", { class: "ai-badge on" }, h("span", { class: "dot" }), this.status.server_key ? "AI Game Master connected" : "AI connected with your key")
      : h("div", { class: "ai-badge demo" }, h("span", { class: "dot" }), this.status.reachable ? "No AI connected · Demo Mode" : "Offline · Demo Mode");
    const s = h("div", { class: "screen menu-screen" }, h("div", { class: "menu" },
      h("h1", { class: "logo" }, "Eternal Realms"),
      h("p", { class: "tagline" }, "Any world. Any life. Your choices alone."),
      h("button", { class: "btn primary", onclick: () => this.newCampaign() }, "New Campaign"),
      h("button", { class: "btn", disabled: !latest, onclick: () => latest && this.play(latest) }, latest ? `Continue: ${latest.title}` : "Continue Campaign"),
      h("button", { class: "btn", onclick: () => this.loadScreen() }, "Load Campaign"),
      h("button", { class: "btn", onclick: () => this.worldCreator() }, "Custom World Creator"),
      h("button", { class: "btn", onclick: () => this.library() }, "Campaign Library"),
      h("button", { class: "btn", onclick: () => this.archives() }, "Character Archives"),
      h("button", { class: "btn", onclick: () => this.settingsScreen() }, "Settings"),
      badge));
    this.root.replaceChildren(s);
  }

  async play(c) {
    c = migrate(c);
    c.updated = Date.now();
    await store.put("campaigns", c);
    this.game = new Game(this, c);
    this.game.mount(this.root);
  }

  // ------------------------------------------------------------------ new campaign wizard
  async newCampaign(prefill = {}) {
    const worlds = await store.all("worlds");
    const st = {
      step: 0,
      genres: prefill.genres || [],
      customPremise: prefill.customPremise || "",
      worldId: prefill.worldId || "",
      world: { name: "", overview: "", rules: "", secretLore: "", startScenario: "" },
      expandWorld: true,
      mode: "balanced", modeNotes: "",
      progression: "", supernatural: null,
      player: { name: "", age: "", gender: "", race: "", appearance: "", occupation: "", cls: "", background: "", social: "", history: "", secretNotes: "", portrait: "", level: 1 },
      startLocation: "", equipment: "", wealth: 100, currencyName: "",
      abilities: [], publicIdentity: {},
      resources: null, attributes: null,
      ...clone(prefill.state || {}),
    };
    if (prefill.character) Object.assign(st.player, prefill.character.player || {}), st.abilities = clone(prefill.character.abilities || []);
    const steps = ["Genres", "World & rules", "Character", "Stats & review"];
    const container = this.screen();
    const wrap = container.firstChild;

    const render = () => {
      const mech = mechanicsFor(st.genres);
      if (!st.currencyName) st.currencyName = mech.currency;
      if (!st.progression) st.progression = mech.progression;
      if (st.supernatural == null) st.supernatural = mech.supernatural;
      const body = [this.stepGenres, this.stepWorld, this.stepCharacter, this.stepReview][st.step].call(this, st, render, worlds);
      wrap.replaceChildren(
        h("div", { class: "row", style: { justifyContent: "space-between", marginBottom: "10px" } }, this.back(), h("span", { class: "muted small" }, "New Campaign")),
        h("div", { class: "steps" }, steps.map((n, i) => h("span", { class: `step ${i === st.step ? "on" : ""}` }, `${i + 1}. ${n}`))),
        ...[body].flat(Infinity).filter((k) => k != null && k !== false),
        h("div", { class: "wizard-nav" },
          st.step > 0 ? h("button", { class: "btn", onclick: () => { st.step--; render(); container.scrollTop = 0; } }, "← Back") : h("span"),
          st.step < 3 ? h("button", { class: "btn primary", onclick: () => {
            if (st.step === 0 && !st.genres.length) return toast("Pick at least one genre.");
            if (st.step === 0 && st.genres.includes("custom") && !st.customPremise.trim()) return toast("Describe your custom universe.");
            if (st.step === 2 && !st.player.name.trim()) return toast("Give your character a name.");
            if (st.step === 2) { st.resources = null; st.attributes = null; }
            st.step++; render(); container.scrollTop = 0;
          } }, "Next →") : h("button", { class: "btn primary", onclick: () => this.createCampaign(st, worlds) }, "Begin the adventure")));
    };
    render();
  }

  stepGenres(st, render) {
    return [h("h2", {}, "Choose your genres"), h("p", { class: "muted" }, "Pick one, or combine several into a single campaign."),
      h("div", { class: "genre-grid" }, GENRES.map((g) => h("button", { class: `genre ${st.genres.includes(g.id) ? "on" : ""}`, "aria-pressed": String(st.genres.includes(g.id)),
        onclick: () => { st.genres = st.genres.includes(g.id) ? st.genres.filter((x) => x !== g.id) : [...st.genres, g.id]; st.progression = ""; st.supernatural = null; st.currencyName = ""; render(); } },
        h("span", { class: "gi" }, g.icon), h("span", { class: "gn" }, g.name), h("span", { class: "gb" }, g.blurb)))),
      h("div", { class: "spacer" }),
      h("label", { class: "f" }, st.genres.includes("custom") ? "Describe your universe, premise or power system (required for Custom Universe)" : "Premise or twist (optional)",
        h("textarea", { rows: 4, value: st.customPremise, oninput: (e) => (st.customPremise = e.target.value),
          placeholder: "e.g. A modern world where overnight everyone's wealth was divided by one million, except my bank balance, and nobody remembers the old economy." }))];
  }

  stepWorld(st, render, worlds) {
    const world = worlds.find((w) => w.id === st.worldId);
    const fields = [
      h("h2", {}, "World & rules"),
      worlds.length ? h("label", { class: "f" }, "Start from a world you created",
        h("select", { onchange: (e) => { st.worldId = e.target.value; render(); } },
          h("option", { value: "" }, "— New world for this campaign —"), worlds.map((w) => h("option", { value: w.id, selected: w.id === st.worldId }, w.name || "Untitled world")))) : null,
      world ? h("div", { class: "card" }, h("h3", {}, world.name), h("p", { class: "small muted", style: { whiteSpace: "pre-wrap" } }, (world.overview || world.description || "").slice(0, 600))) :
        h("div", { class: "grid g2" },
          h("label", { class: "f" }, "World name (optional)", h("input", { type: "text", value: st.world.name, oninput: (e) => (st.world.name = e.target.value) })),
          h("label", { class: "f" }, "Starting date / era (optional)", h("input", { type: "text", value: st.world.startDate || "", placeholder: "e.g. Spring, Year 1247 of the Silver Era", oninput: (e) => (st.world.startDate = e.target.value) }))),
      !world ? h("label", { class: "f" }, "Describe the world in your own words (optional)",
        h("textarea", { rows: 5, value: st.world.overview, oninput: (e) => (st.world.overview = e.target.value), placeholder: "History, places, technology, magic, factions, anything. Leave empty and the Game Master will create a fitting world." })) : null,
      h("label", { class: "f" }, "World laws & campaign rules, one per line (canon)",
        h("textarea", { rows: 3, value: st.world.rules, oninput: (e) => (st.world.rules = e.target.value), placeholder: "Magic requires spoken words.\nThe dead cannot be resurrected.\nMy true class must never be revealed unless I choose." })),
      h("label", { class: "f" }, "Opening scenario (optional)", h("input", { type: "text", value: st.world.startScenario, oninput: (e) => (st.world.startScenario = e.target.value), placeholder: "e.g. I wake up in a stranger's cart with no memory of last night" })),
      !world ? h("label", { class: "f" }, "Secret lore only the GM knows (optional)", h("textarea", { rows: 2, value: st.world.secretLore, oninput: (e) => (st.world.secretLore = e.target.value) })) : null,
      h("h3", { style: { marginTop: "18px" } }, "Playstyle"),
      h("div", { class: "grid g2" }, MODES.map((m) => h("button", { class: `genre ${st.mode === m.id ? "on" : ""}`, onclick: () => { st.mode = m.id; render(); } }, h("span", { class: "gn" }, m.name), h("span", { class: "gb" }, m.desc)))),
      h("div", { class: "spacer" }),
      h("label", { class: "f" }, "Notes on difficulty or rules (optional)", h("input", { type: "text", value: st.modeNotes, oninput: (e) => (st.modeNotes = e.target.value), placeholder: "e.g. Permadeath. Or: unlimited mana, but the world doesn't know it." })),
      h("h3", { style: { marginTop: "18px" } }, "Mechanics"),
      h("div", { class: "grid g2" },
        h("label", { class: "f" }, "Progression", h("select", { onchange: (e) => { st.progression = e.target.value; st.resources = null; st.attributes = null; } },
          [["levels", "Levels & EXP"], ["realms", "Cultivation realms"], ["none", "No levels (realistic growth)"]].map(([v, n]) => h("option", { value: v, selected: st.progression === v }, n)))),
        h("label", { class: "f inline", style: { marginTop: "22px" } }, h("input", { type: "checkbox", checked: st.supernatural, onchange: (e) => (st.supernatural = e.target.checked) }), "Magic, powers or the supernatural exist")),
      this.ai && !world ? h("label", { class: "f inline", style: { marginTop: "12px" } }, h("input", { type: "checkbox", checked: st.expandWorld, onchange: (e) => (st.expandWorld = e.target.checked) }), "Let the Game Master build out the world (factions, people, places) before the first scene") : null,
    ];
    return fields;
  }

  stepCharacter(st, render) {
    const P = st.player;
    const f = (label, key, ph = "", type = "text") => h("label", { class: "f" }, label, h("input", { type, value: P[key] ?? "", placeholder: ph, oninput: (e) => (P[key] = e.target.value) }));
    const ta = (label, key, ph = "", rows = 2) => h("label", { class: "f" }, label, h("textarea", { rows, value: P[key] ?? "", placeholder: ph, oninput: (e) => (P[key] = e.target.value) }));
    const ab = h("div");
    const renderAb = () => ab.replaceChildren(...st.abilities.map((a, i) => h("div", { class: "ability-row" },
      h("input", { type: "text", value: a.name, placeholder: "Name", oninput: (e) => (a.name = e.target.value) }),
      h("textarea", { rows: 2, value: a.desc, placeholder: "Effect, requirements, limits, cost", oninput: (e) => (a.desc = e.target.value) }),
      h("label", { class: "f inline small" }, h("input", { type: "checkbox", checked: a.secret, onchange: (e) => (a.secret = e.target.checked) }), "secret"),
      h("button", { class: "icon-btn", "aria-label": "Remove ability", onclick: () => { st.abilities.splice(i, 1); renderAb(); } }, "✕"))));
    renderAb();
    const pubFields = ["Name", "Class", "Level", "Rank", "Occupation"];
    return [h("h2", {}, "Your character"),
      h("p", { class: "muted" }, "Everything is free text. Be anyone: a weak commoner, a noble, an ordinary office worker, a reincarnated dragon, a secretly overpowered wanderer."),
      h("div", { class: "row" }, h("button", { class: "btn sm", onclick: () => this.pickArchived(st, render) }, "Use an archived character"),
        h("button", { class: "btn sm", onclick: async () => { const fl = await pickFile("image/*"); if (fl) { try { P.portrait = await imageToPortrait(fl); toast("Portrait added."); render(); } catch { toast("Not an image."); } } } }, P.portrait ? "Change portrait" : "Add portrait"),
        P.portrait ? h("img", { src: P.portrait, alt: "", style: { width: "40px", height: "40px", borderRadius: "8px" } }) : null),
      h("div", { class: "spacer" }),
      h("div", { class: "grid g3" }, f("Name *", "name"), f("Age", "age"), f("Gender", "gender"), f("Race / species", "race", "Human, elf, android…"),
        f("Occupation", "occupation"), f("Class", "cls", "Anything: Swordsman, Accountant, Ancient Enchanter…"), f("Social status", "social", "Peasant, noble, middle class…"),
        st.progression === "levels" ? f("Starting level", "level", "1", "number") : null, st.progression === "realms" ? f("Cultivation realm", "realm", "Body Tempering, 1st layer") : null),
      h("div", { class: "spacer" }),
      ta("Appearance", "appearance"), ta("Background", "background"), ta("Personal history", "history", "", 3),
      h("div", { class: "grid g2" },
        h("label", { class: "f" }, "Starting location", h("input", { type: "text", value: st.startLocation, placeholder: "Leave empty to let the GM choose", oninput: (e) => (st.startLocation = e.target.value) })),
        h("div", { class: "row" },
          h("label", { class: "f grow" }, "Starting wealth", h("input", { type: "number", value: st.wealth, oninput: (e) => (st.wealth = Number(e.target.value) || 0) })),
          h("label", { class: "f grow" }, "Currency", h("input", { type: "text", value: st.currencyName, oninput: (e) => (st.currencyName = e.target.value) })))),
      h("label", { class: "f" }, "Starting equipment, one item per line", h("textarea", { rows: 3, value: st.equipment, oninput: (e) => (st.equipment = e.target.value), placeholder: "Worn longsword\nTraveller's cloak\nSmartphone (cracked screen)" })),
      h("h3", { style: { marginTop: "16px" } }, "Special & secret abilities"),
      h("p", { class: "muted small" }, "Define them exactly as you want them. Mark hidden ones as secret. Leave empty if your character has none."),
      ab, h("button", { class: "btn sm", onclick: () => { st.abilities.push({ name: "", desc: "", secret: false }); renderAb(); } }, "+ Add ability"),
      h("h3", { style: { marginTop: "16px" } }, "Public identity (optional)"),
      h("p", { class: "muted small" }, "What the world believes, if it differs from the truth. Example: public class Swordsman, level 12, while your real class is Ancient Enchanter."),
      h("div", { class: "grid g3" }, pubFields.map((k) => h("label", { class: "f" }, `Public ${k.toLowerCase()}`, h("input", { type: "text", value: st.publicIdentity[k] || "", oninput: (e) => { if (e.target.value.trim()) st.publicIdentity[k] = e.target.value; else delete st.publicIdentity[k]; } })))),
      ta("Secret notes for the GM", "secretNotes", "Things the world must not know, or how your secrets work", 2)];
  }

  stepReview(st) {
    const mech = mechanicsFor(st.genres);
    const baseRes = st.progression === mech.progression ? mech.resources : mechanicsFor([st.progression === "levels" ? "classic-fantasy" : st.progression === "realms" ? "cultivation" : "modern"]).resources;
    const baseAttr = st.progression === mech.progression ? mech.attributes : mechanicsFor([st.progression === "levels" ? "classic-fantasy" : st.progression === "realms" ? "cultivation" : "modern"]).attributes;
    if (!st.resources) st.resources = Object.entries(baseRes).filter(([k]) => st.supernatural || !["Power", "MP", "Qi"].includes(k) || st.progression !== "none").map(([k, v]) => ({ k, v }));
    if (!st.attributes) st.attributes = baseAttr.map((k) => ({ k, v: 10 }));
    const listEditor = (list, label) => {
      const box = h("div");
      const draw = () => box.replaceChildren(...list.map((x, i) => h("div", { class: "row", style: { marginBottom: "6px" } },
        h("input", { type: "text", value: x.k, style: { flex: 2 }, oninput: (e) => (x.k = e.target.value) }),
        h("input", { type: "number", value: x.v, style: { flex: 1 }, oninput: (e) => (x.v = Number(e.target.value) || 0) }),
        h("button", { class: "icon-btn", "aria-label": "Remove", onclick: () => { list.splice(i, 1); draw(); } }, "✕"))),
        h("button", { class: "btn sm", onclick: () => { list.push({ k: "", v: 10 }); draw(); } }, `+ Add ${label}`));
      draw(); return box;
    };
    const P = st.player;
    return [h("h2", {}, "Stats & review"),
      h("p", { class: "muted" }, "Tune the numbers or rename them. Realistic campaigns can track anything: Health, Savings, Stress, Reputation…"),
      h("div", { class: "grid g2" },
        h("div", { class: "card" }, h("h3", {}, "Resources (maximum)"), listEditor(st.resources, "resource")),
        h("div", { class: "card" }, h("h3", {}, "Attributes"), listEditor(st.attributes, "attribute"))),
      h("div", { class: "spacer" }),
      h("div", { class: "card" }, h("h3", {}, P.name || "Unnamed"),
        h("p", { class: "small" }, [P.age && `Age ${P.age}`, P.gender, P.race, P.cls || P.occupation, P.social].filter(Boolean).join(" · ")),
        h("p", { class: "small muted" }, `${genreNames(st.genres, st.customPremise)} · ${MODES.find((m) => m.id === st.mode)?.name} · ${st.progression === "levels" ? "levels" : st.progression === "realms" ? "cultivation realms" : "no levels"} · ${st.supernatural ? "supernatural" : "grounded"}`),
        h("p", { class: "small muted" }, `${st.wealth} ${st.currencyName} · ${st.equipment.split("\n").filter((x) => x.trim()).length} items · ${st.abilities.filter((a) => a.name).length} abilities · starts at ${st.startLocation || "a place the GM chooses"}`)),
      !this.ai ? h("div", { class: "banner", style: { marginTop: "12px" } }, "No AI Game Master is connected, so this campaign will start in Demo Mode. Add a key in Settings any time; the campaign continues with the real GM.") : null];
  }

  async pickArchived(st, render) {
    const chars = (await store.all("characters")).sort((a, b) => b.updated - a.updated);
    if (!chars.length) return toast("No archived characters yet.");
    const pick = await modal((close) => [h("h3", {}, "Character Archives"), chars.map((ch) => h("div", { class: "list-item" },
      h("div", { class: "grow" }, h("div", { class: "t" }, ch.player.name), h("div", { class: "s" }, [ch.player.race, ch.player.cls || ch.player.occupation, ch.from].filter(Boolean).join(" · "))),
      h("button", { class: "btn sm", onclick: () => close(ch) }, "Use"))), h("button", { class: "btn ghost", onclick: () => close(null) }, "Cancel")]);
    if (!pick) return;
    const keep = ["name", "age", "gender", "race", "appearance", "occupation", "cls", "background", "social", "history", "secretNotes", "portrait"];
    for (const k of keep) st.player[k] = pick.player[k] || "";
    st.abilities = clone(pick.player.abilities || []);
    st.publicIdentity = clone(pick.player.publicIdentity || {});
    toast(`Loaded ${pick.player.name}. Stats and items start fresh in a new campaign.`);
    render();
  }

  async createCampaign(st, worlds) {
    const world = worlds.find((w) => w.id === st.worldId);
    const spec = {
      genres: st.genres, customPremise: st.customPremise.trim(), mode: st.mode, modeNotes: st.modeNotes.trim(),
      progression: st.progression, supernatural: st.supernatural,
      world: world ? { name: world.name, overview: world.overview || world.description || "", rules: [...(world.rules || [])], secretLore: world.secretLore || "", startScenario: world.startScenario || "" }
        : { name: st.world.name.trim(), overview: st.world.overview.trim(), rules: [], secretLore: st.world.secretLore.trim(), startScenario: st.world.startScenario.trim() },
      rules: st.world.rules.split("\n").map((x) => x.trim()).filter(Boolean),
      player: st.player, publicIdentity: st.publicIdentity,
      startLocation: st.startLocation.trim(), equipment: st.equipment.split("\n").map((x) => x.trim()).filter(Boolean),
      wealth: st.wealth, currencyName: st.currencyName,
      abilities: st.abilities.filter((a) => a.name.trim()),
      resources: Object.fromEntries((st.resources || []).filter((r) => r.k.trim()).map((r) => [r.k.trim(), r.v])),
      attributes: (st.attributes || []).filter((a) => a.k.trim()).map((a) => a.k.trim()),
      attrValues: Object.fromEntries((st.attributes || []).filter((a) => a.k.trim()).map((a) => [a.k.trim(), a.v])),
      startDate: st.world.startDate || "",
    };
    if (st.world.startScenario.trim() && world) spec.world.startScenario = st.world.startScenario.trim();
    const c = newCampaign(spec);
    if (spec.startDate) c.rules.unshift(`The campaign begins: ${spec.startDate}.`);
    if (world?.seed) this.applySeed(c, world.seed);
    if (world) c.world.rules = [...(world.rules || [])];

    if (!world && st.expandWorld && this.ai) {
      const status = this.screen(h("h2", {}, "Building the world…"), h("p", { class: "thinking" }, "The Game Master is drafting factions, people and places"));
      try {
        const seed = await this.generateWorld({ genres: st.genres, premise: spec.customPremise, name: spec.world.name, description: spec.world.overview, rules: spec.rules, start: spec.startLocation, character: `${st.player.name}, ${st.player.cls || st.player.occupation || ""} (${st.player.race || ""})`, scenario: spec.world.startScenario });
        this.applySeed(c, seed);
      } catch (e) {
        const go = await confirmBox("World building failed", `${e.message} Start anyway? The GM will build the world as you play.`, "Start anyway");
        if (!go) return this.menu();
      }
      status.remove?.();
    }
    await store.put("campaigns", c);
    await store.put("saves", { id: uid(), campaignId: c.id, name: "Campaign start", kind: "start", time: Date.now(), turn: 0, label: clockLabel(c), data: clone(c) });
    this.archiveCharacter(c);
    this.play(c);
  }

  async generateWorld({ genres, premise, name, description, rules, start, character, scenario }) {
    const ctx = [
      `Genres: ${genres.map((g) => GENRE_BY_ID[g]?.name).join(" + ")}`,
      premise && `Premise (canon): ${premise}`,
      name && `World name: ${name}`,
      description && `Player's description (canon):\n${description}`,
      rules?.length && `World laws (canon):\n${rules.map((r) => `- ${r}`).join("\n")}`,
      start && `The player wants to start at: ${start}`,
      scenario && `Opening scenario: ${scenario}`,
      character && `Player character (for context; do not write their actions): ${character}`,
    ].filter(Boolean).join("\n\n");
    const r = await callGM({ mode: "world", context: ctx, settings: { ...this.settings, effort: "medium" } });
    return r.data;
  }

  applySeed(c, seed) {
    if (!seed) return;
    if (seed.world_name && !c.world.name) c.world.name = seed.world_name;
    if (seed.overview) c.world.overview = c.world.overview ? `${c.world.overview}\n\n${seed.overview}` : seed.overview;
    for (const r of seed.rules || []) if (!c.rules.includes(r)) c.rules.push(r);
    const ops = [];
    for (const f of seed.factions || []) {
      for (const k of ["kind", "leader", "goal", "description"]) if (f[k]) ops.push({ type: "faction_upsert", target: f.name, field: k, text: f[k], amount: 0 });
      if (f.standing) ops.push({ type: "faction_standing", target: f.name, field: "", text: "", amount: f.standing });
    }
    for (const n of seed.npcs || []) for (const k of ["role", "location", "personality", "goal", "secret"]) if (n[k]) ops.push({ type: "npc_upsert", target: n.name, field: k, text: n[k], amount: 0 });
    for (const l of seed.locations || []) ops.push({ type: "location_discover", target: l.name, field: l.region, text: l.description, amount: 0 });
    applyOps(c, ops, "world");
    // NPCs from world-building haven't met the player yet.
    for (const n of seed.npcs || []) { const k = Object.keys(c.npcs).find((x) => x.toLowerCase() === n.name.toLowerCase()); if (k) c.npcs[k].notes = "Not yet met by the player."; }
    if (seed.opening) c.world.startScenario = c.world.startScenario || seed.opening;
  }

  async archiveCharacter(c) {
    try {
      const P = c.player;
      await store.put("characters", { id: `c:${c.id}`, campaignId: c.id, from: c.title, updated: Date.now(),
        player: { ...clone(P), abilities: clone(P.abilities) }, genres: c.genres, summary: `${clockLabel(c)} · ${c.location.name || ""}` });
    } catch {}
  }

  // ------------------------------------------------------------------ load / library
  async loadScreen() {
    const campaigns = (await store.all("campaigns")).sort((a, b) => b.updated - a.updated);
    const list = h("div");
    for (const c of campaigns) {
      const saves = (await store.byCampaign("saves", c.id)).sort((a, b) => b.time - a.time);
      list.append(h("div", { class: "card" },
        h("div", { class: "row" }, h("div", { class: "grow" }, h("h3", { style: { margin: 0 } }, c.title), h("div", { class: "muted small" }, `${c.player.name} · ${genreNames(c.genres, c.customPremise)} · ${clockLabel(c)} · ${ago(c.updated)}`)),
          h("button", { class: "btn primary sm", onclick: () => this.play(c) }, "Continue")),
        saves.length ? h("div", { style: { marginTop: "10px" } }, saves.map((s) => h("div", { class: "list-item" },
          h("div", { class: "grow" }, h("div", { class: "t" }, s.name), h("div", { class: "s" }, `${s.label || ""} · turn ${s.turn} · ${ago(s.time)}`)),
          h("button", { class: "btn sm", onclick: async () => {
            if (!(await confirmBox("Load save?", `"${c.title}" will continue from "${s.name}". Its current state is kept in undo history.`, "Load"))) return;
            await store.put("undo", { id: `${c.id}:load:${Date.now()}`, campaignId: c.id, turn: c.turn, time: Date.now(), data: clone(c) });
            this.play(clone(s.data));
          } }, "Load")))) : null));
    }
    this.screen(h("div", { class: "row", style: { justifyContent: "space-between" } }, this.back(), h("button", { class: "btn sm", onclick: () => this.importCampaign() }, "Import from file")),
      h("h2", { style: { marginTop: "12px" } }, "Load Campaign"),
      campaigns.length ? list : h("p", { class: "muted" }, "No campaigns yet. Start a new one, or import a campaign file."));
  }

  async library() {
    const campaigns = (await store.all("campaigns")).sort((a, b) => b.updated - a.updated);
    const rows = campaigns.map((c) => h("div", { class: "list-item" },
      h("div", { class: "portrait", style: { width: "48px", height: "48px", fontSize: "1.3rem" } }, c.player.portrait ? h("img", { src: c.player.portrait, alt: "" }) : (c.player.name || "?")[0]),
      h("div", { class: "grow" }, h("div", { class: "t" }, c.title, c.parentId ? h("span", { class: "tag" }, "branch") : null),
        h("div", { class: "s" }, `${c.player.name} · ${genreNames(c.genres, c.customPremise)} · ${c.turn} turns · ${clockLabel(c)} · ${Object.keys(c.npcs).length} NPCs · ${ago(c.updated)}`)),
      h("button", { class: "btn sm primary", onclick: () => this.play(c) }, "Play"),
      h("button", { class: "btn sm", onclick: async () => { const n = await promptBox("Rename campaign", "Title", c.title, "Rename"); if (n) { c.title = n; await store.put("campaigns", c); this.library(); } } }, "Rename"),
      h("button", { class: "btn sm hide-sm", onclick: async () => { const saves = await store.byCampaign("saves", c.id); download(`${c.title.replace(/[^\w\- ]+/g, "").trim() || "campaign"}.erc.json`, JSON.stringify({ format: "eternal-realms-campaign", version: 1, exported: new Date().toISOString(), campaign: c, saves })); } }, "Export"),
      h("button", { class: "btn sm danger", onclick: async () => { if (await confirmBox("Delete campaign?", `"${c.title}" and all its saves will be permanently deleted from this browser.`, "Delete", true)) { await store.deleteCampaignEverything(c.id); this.library(); } } }, "Delete")));
    this.screen(h("div", { class: "row", style: { justifyContent: "space-between" } }, this.back(), h("button", { class: "btn sm", onclick: () => this.importCampaign() }, "Import")),
      h("h2", { style: { marginTop: "12px" } }, "Campaign Library"),
      h("p", { class: "muted small" }, "Every campaign is fully independent: its characters, inventory, NPCs and story never mix with another's. Campaigns are stored in this browser; export them to back up or move devices."),
      rows.length ? rows : h("p", { class: "muted" }, "Your library is empty."));
  }

  async importCampaign() {
    const f = await pickFile(".json,application/json");
    if (!f) return;
    try {
      const data = JSON.parse(await readFileText(f));
      if (data.format !== "eternal-realms-campaign" || !data.campaign) throw new Error("This isn't an Eternal Realms campaign file.");
      const c = migrate(data.campaign);
      const exists = await store.get("campaigns", c.id);
      if (exists) {
        const replace = await confirmBox("Campaign already exists", `"${exists.title}" is already in your library. Import as a separate copy?`, "Import as copy");
        if (!replace) return;
        const oldId = c.id; c.id = uid(); c.title += " (imported)";
        for (const s of data.saves || []) { s.id = uid(); s.campaignId = c.id; if (s.data) s.data.id = c.id; }
        void oldId;
      }
      await store.put("campaigns", c);
      for (const s of data.saves || []) if (s?.data) await store.put("saves", { ...s, campaignId: c.id });
      toast(`Imported "${c.title}".`);
      this.library();
    } catch (e) {
      toast(`Import failed: ${e.message}`, 4000);
    }
  }

  // ------------------------------------------------------------------ character archives
  async archives() {
    const chars = (await store.all("characters")).sort((a, b) => b.updated - a.updated);
    this.screen(this.back(), h("h2", { style: { marginTop: "12px" } }, "Character Archives"),
      h("p", { class: "muted small" }, "Every character you've played, as they are now. Reuse one in a new campaign (stats and items start fresh)."),
      chars.length ? chars.map((ch) => {
        const P = ch.player;
        return h("div", { class: "card" }, h("div", { class: "row", style: { alignItems: "flex-start" } },
          h("div", { class: "portrait" }, P.portrait ? h("img", { src: P.portrait, alt: "" }) : (P.name || "?")[0]),
          h("div", { class: "grow" }, h("h3", { style: { margin: 0 } }, P.name),
            h("div", { class: "muted small" }, [P.age && `Age ${P.age}`, P.gender, P.race, P.cls || P.occupation, P.level != null ? `Lv ${P.level}` : P.realm].filter(Boolean).join(" · ")),
            h("div", { class: "muted small" }, `${ch.from} · ${ch.summary || ""}`),
            P.abilities?.length ? h("div", { class: "small", style: { marginTop: "6px" } }, "Abilities: ", P.abilities.map((a) => a.name + (a.secret ? " (secret)" : "")).join(", ")) : null)),
          h("div", { class: "row", style: { marginTop: "10px" } },
            h("button", { class: "btn sm primary", onclick: () => this.newCampaign({ character: { player: P, abilities: P.abilities }, genres: ch.genres }) }, "New campaign with this character"),
            ch.campaignId ? h("button", { class: "btn sm", onclick: async () => { const c = await store.get("campaigns", ch.campaignId); c ? this.play(c) : toast("That campaign was deleted."); } }, "Open campaign") : null,
            h("button", { class: "btn sm danger", onclick: async () => { if (await confirmBox("Remove from archives?", P.name, "Remove", true)) { await store.del("characters", ch.id); this.archives(); } } }, "Remove")));
      }) : h("p", { class: "muted" }, "No characters yet."));
  }

  // ------------------------------------------------------------------ world creator
  async worldCreator(editing = null) {
    const worlds = (await store.all("worlds")).sort((a, b) => (b.updated || 0) - (a.updated || 0));
    const w = editing || { id: uid(), name: "", genres: [], description: "", fields: {}, rules: [], secretLore: "", startScenario: "", overview: "", seed: null };
    const FIELDS = ["History", "Geography", "Countries", "Civilizations", "Technology level", "Races", "Religion", "Magic / power system", "Power scaling", "Currency", "Social hierarchy", "Major factions", "Unique world laws"];
    const chips = h("div", { class: "chips" });
    const drawChips = () => chips.replaceChildren(...GENRES.map((g) => h("button", { class: `chip ${w.genres.includes(g.id) ? "on" : ""}`, onclick: () => { w.genres = w.genres.includes(g.id) ? w.genres.filter((x) => x !== g.id) : [...w.genres, g.id]; drawChips(); } }, `${g.icon} ${g.name}`)));
    drawChips();
    const seedView = h("div");
    const drawSeed = () => seedView.replaceChildren(...(w.seed ? [h("div", { class: "card" }, h("h3", {}, "Generated world bible"),
      h("p", { class: "small", style: { whiteSpace: "pre-wrap" } }, w.seed.overview),
      h("p", { class: "small muted" }, `${w.seed.factions?.length || 0} factions · ${w.seed.npcs?.length || 0} NPCs · ${w.seed.locations?.length || 0} locations`),
      h("details", {}, h("summary", { class: "small", style: { cursor: "pointer" } }, "Show details"),
        h("h3", {}, "Factions"), (w.seed.factions || []).map((f) => h("div", { class: "item" }, h("div", { class: "n" }, f.name, h("span", { class: "tag" }, f.kind)), h("div", { class: "d" }, `${f.description} Leader: ${f.leader}. Goal: ${f.goal}.`))),
        h("h3", {}, "People"), (w.seed.npcs || []).map((n) => h("div", { class: "item" }, h("div", { class: "n" }, n.name), h("div", { class: "d" }, `${n.role}, ${n.location}. ${n.personality}`))),
        h("h3", {}, "Places"), (w.seed.locations || []).map((l) => h("div", { class: "item" }, h("div", { class: "n" }, l.name, h("span", { class: "tag" }, l.region)), h("div", { class: "d" }, l.description)))))] : []));
    drawSeed();
    const compose = () => [w.description, ...FIELDS.filter((f) => w.fields[f]?.trim()).map((f) => `${f}: ${w.fields[f].trim()}`)].filter(Boolean).join("\n");
    const save = async () => {
      w.updated = Date.now();
      w.overview = w.seed?.overview ? `${compose()}\n\n${w.seed.overview}`.trim() : compose();
      await store.put("worlds", w);
      toast("World saved.");
    };
    const genBtn = h("button", { class: "btn", disabled: !this.ai, title: this.ai ? "" : "Needs an AI connection (Settings)", onclick: async () => {
      if (!w.genres.length) return toast("Pick at least one genre.");
      genBtn.disabled = true; genBtn.textContent = "Building…";
      try { w.seed = await this.generateWorld({ genres: w.genres, name: w.name, description: compose(), rules: w.rules, scenario: w.startScenario }); if (!w.name && w.seed.world_name) w.name = w.seed.world_name; drawSeed(); await save(); this.worldCreator(w); }
      catch (e) { toast(e instanceof GMError ? e.message : `Failed: ${e.message}`, 5000); }
      finally { genBtn.disabled = !this.ai; genBtn.textContent = "Expand with the AI Game Master"; }
    } }, "Expand with the AI Game Master");

    this.screen(this.back(), h("h2", { style: { marginTop: "12px" } }, "Custom World Creator"),
      worlds.length ? h("div", { class: "card" }, h("h3", {}, "Your worlds"), worlds.map((x) => h("div", { class: "list-item" },
        h("div", { class: "grow" }, h("div", { class: "t" }, x.name || "Untitled"), h("div", { class: "s" }, genreNames(x.genres || []) || "—")),
        h("button", { class: "btn sm", onclick: () => this.worldCreator(x) }, "Edit"),
        h("button", { class: "btn sm primary", onclick: () => this.newCampaign({ genres: x.genres, worldId: x.id }) }, "Start campaign"),
        h("button", { class: "icon-btn", "aria-label": "Delete world", onclick: async () => { if (await confirmBox("Delete world?", x.name || "Untitled", "Delete", true)) { await store.del("worlds", x.id); this.worldCreator(); } } }, "✕")))) : null,
      h("div", { class: "spacer" }),
      h("div", { class: "card" }, h("h3", {}, editing ? `Editing: ${w.name || "Untitled"}` : "New world"),
        h("label", { class: "f" }, "World name", h("input", { type: "text", value: w.name, oninput: (e) => (w.name = e.target.value) })), h("div", { class: "spacer" }),
        h("div", { class: "f" }, h("span", { class: "small muted" }, "Genres"), chips), h("div", { class: "spacer" }),
        h("label", { class: "f" }, "Describe your world in natural language", h("textarea", { rows: 8, value: w.description, oninput: (e) => (w.description = e.target.value), placeholder: "Write as much or as little as you like. History, geography, nations, races, religions, how power works, the economy, who rules and who rebels…" })),
        h("details", { style: { marginTop: "10px" } }, h("summary", { class: "small", style: { cursor: "pointer" } }, "Detailed fields (all optional)"),
          h("div", { class: "grid g2", style: { marginTop: "8px" } }, FIELDS.map((f) => h("label", { class: "f" }, f, h("textarea", { rows: 2, value: w.fields[f] || "", oninput: (e) => (w.fields[f] = e.target.value) }))))),
        h("div", { class: "spacer" }),
        h("label", { class: "f" }, "World laws (canon), one per line", h("textarea", { rows: 3, value: (w.rules || []).join("\n"), oninput: (e) => (w.rules = e.target.value.split("\n").map((x) => x.trim()).filter(Boolean)) })),
        h("label", { class: "f" }, "Starting scenario", h("input", { type: "text", value: w.startScenario, oninput: (e) => (w.startScenario = e.target.value) })),
        h("label", { class: "f" }, "Secret lore (only the GM knows)", h("textarea", { rows: 3, value: w.secretLore, oninput: (e) => (w.secretLore = e.target.value) })),
        h("div", { class: "spacer" }),
        h("div", { class: "row" }, h("button", { class: "btn primary", onclick: async () => { await save(); this.worldCreator(w); } }, "Save world"), genBtn,
          h("button", { class: "btn", onclick: async () => { await save(); this.newCampaign({ genres: w.genres, worldId: w.id }); } }, "Save & start campaign"))),
      h("div", { class: "spacer" }), seedView);
  }

  // ------------------------------------------------------------------ settings
  async settingsScreen() {
    const fromGame = this.game;
    this.status = await serverStatus(true);
    const S = this.settings;
    const st = this.status;
    const statusText = !st.reachable ? "The game server can't be reached (offline, or opened as a plain file). Demo Mode only."
      : st.server_key ? "This server has an AI provider configured. You can play right away."
      : st.user_keys_allowed ? "This server has no AI key set. Add your own Anthropic API key below, or play in Demo Mode."
      : "No AI provider is configured on this server.";
    const keyInput = h("input", { type: "password", value: S.userKey, placeholder: "sk-ant-…", autocomplete: "off" });
    const codeInput = h("input", { type: "password", value: S.accessCode, autocomplete: "off" });
    const sel = (key, opts) => h("select", { onchange: (e) => { S[key] = isNaN(Number(e.target.value)) || e.target.value === "" ? e.target.value : Number(e.target.value); this.saveSettings(); } },
      opts.map(([v, n]) => h("option", { value: v, selected: String(S[key]) === String(v) }, n)));
    const themes = [["auto", "Match the genre"], ...[...new Set(GENRES.map((g) => g.theme))].map((t) => [t, t[0].toUpperCase() + t.slice(1)])];
    this.screen(
      h("button", { class: "btn ghost sm", onclick: () => (fromGame ? this.play(fromGame.c) : this.menu()) }, fromGame ? "← Back to game" : "← Main menu"),
      h("h2", { style: { marginTop: "12px" } }, "Settings"),
      h("div", { class: "card" }, h("h3", {}, "AI Game Master & Narrator"),
        h("p", { class: "small muted" }, "Two AIs run each turn: the Game Master decides what happens and keeps the records; the Narrator writes it as a scene, marking who says each line."),
        h("p", { class: "small" }, h("span", { class: `ai-badge ${this.ai ? "on" : "demo"}`, style: { marginTop: 0 } }, h("span", { class: "dot" }), this.ai ? "Connected" : "Demo Mode"), " ", statusText),
        st.access_code_required ? h("label", { class: "f" }, "Access code (from whoever runs this server)", codeInput) : null,
        st.reachable && st.user_keys_allowed && !st.server_key ? [h("label", { class: "f" }, "Your Anthropic API key (optional)", keyInput),
          h("p", { class: "dim small" }, "Stored only in this browser and sent with each request to this game's server, which forwards it to Anthropic and never stores it. Use a key with a spending limit. Get one at console.anthropic.com.")] : null,
        h("div", { class: "row" }, h("button", { class: "btn primary sm", onclick: async () => {
          S.userKey = keyInput.value.trim(); S.accessCode = codeInput.value.trim(); this.saveSettings();
          this.status = await serverStatus(true); toast(this.ai ? "AI connected." : "Saved. Still in Demo Mode."); this.settingsScreen();
        } }, "Save connection"), S.userKey ? h("button", { class: "btn sm danger", onclick: () => { S.userKey = ""; this.saveSettings(); this.settingsScreen(); } }, "Forget my key") : null),
        h("div", { class: "spacer" }),
        h("div", { class: "grid g2" },
          h("label", { class: "f" }, "Game Master model", sel("model", [["", `Server default (${st.default_model || "Claude Opus 5.5"})`], ["claude-opus-5-5", "Claude Opus 5.5 (best storytelling)"], ["claude-sonnet-5-5", "Claude Sonnet 5.5 (faster, cheaper)"], ["claude-haiku-5-5", "Claude Haiku 5.5 (fastest, cheapest)"]])),
          h("label", { class: "f" }, "Narrator model", sel("narratorModel", [["", "Same as the Game Master"], ["claude-opus-5-5", "Claude Opus 5.5 (richest prose)"], ["claude-sonnet-5-5", "Claude Sonnet 5.5 (faster)"], ["claude-haiku-5-5", "Claude Haiku 5.5 (fastest)"]])),
          h("label", { class: "f" }, "Narrator effort", sel("narratorEffort", [["low", "Low (fast)"], ["medium", "Medium"], ["high", "High"]])),
          h("label", { class: "f" }, "Game Master effort", sel("effort", [["low", "Low (fast)"], ["medium", "Medium"], ["high", "High (most careful, slower)"]])),
          h("label", { class: "f" }, "Off-screen world simulation", sel("simEvery", [[0, "Off"], [4, "Every 4 in-game hours"], [8, "Every 8 in-game hours"], [24, "Every in-game day"], [72, "Every 3 in-game days"]])))),
      h("div", { class: "card" }, h("h3", {}, "Display"),
        h("div", { class: "grid g2" },
          h("label", { class: "f" }, "Story text size", sel("textSize", [[1, "Small"], [1.13, "Medium"], [1.27, "Large"], [1.45, "Extra large"]])),
          h("label", { class: "f" }, "Theme", sel("theme", themes))),
        h("div", { class: "spacer" }),
        h("label", { class: "f inline" }, h("input", { type: "checkbox", checked: S.stream !== false, onchange: (e) => { S.stream = e.target.checked; this.saveSettings(); } }), "Show narration as it's written"),
        h("label", { class: "f inline" }, h("input", { type: "checkbox", checked: !!S.enterNewline, onchange: (e) => { S.enterNewline = e.target.checked; this.saveSettings(); } }), "Enter adds a new line (Ctrl/⌘+Enter sends)"),
        h("label", { class: "f inline" }, h("input", { type: "checkbox", checked: !!S.showContinuity, onchange: (e) => { S.showContinuity = e.target.checked; this.saveSettings(); } }), "Tell me when the GM's state changes are rejected")),
      h("div", { class: "card" }, h("h3", {}, "Data"),
        h("p", { class: "small muted" }, `Campaigns are stored in this browser${store.isPersistent() ? "" : " (memory only right now — export before closing!)"}. Export campaigns from the Library to back them up.`),
        h("button", { class: "btn sm danger", onclick: async () => {
          if (!(await confirmBox("Delete ALL data?", "Every campaign, save, world and archived character in this browser will be permanently deleted.", "Delete everything", true))) return;
          for (const s of ["campaigns", "saves", "undo", "worlds", "characters"]) for (const x of await store.all(s)) await store.del(s, x.id);
          toast("All data deleted."); this.menu();
        } }, "Delete all game data")),
      h("div", { class: "card" }, h("h3", {}, "Running your own server"),
        h("p", { class: "small muted" }, "The AI key is kept on the server: set ANTHROPIC_API_KEY as a secret on the Cloudflare Pages project. Optional: ACCESS_CODE (players must enter it), GM_MODEL (default model), ALLOW_USER_KEYS=false (disable player-supplied keys). See the README.")));
  }
}

const app = new App(document.getElementById("app"));
window.__app = app;
app.start();
