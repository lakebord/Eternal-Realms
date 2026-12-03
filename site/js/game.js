// The gameplay screen: narrative window, composer, side panels, commands and the turn loop.

import { h, renderNarration, renderSegments, segmentsFromText, segmentsToText, initials, toast, modal, confirmBox, promptBox, download, pickFile, readFileText, imageToPortrait, bar, barClass, fmtN, ago } from "./ui.js";
import { clockLabel, clone, uid, migrate, REL_DIMENSIONS } from "./state.js";
import { applyOps } from "./rules.js";
import { buildTurnContext, buildNarrateContext, buildSimContext, buildSummaryContext, needsSummary, summaryCut } from "./context.js";
import { callGM, normalizeTurn, normalizeSegments, partialJSON, GMError, aiAvailable, serverStatus } from "./gm.js";
import { demoTurn } from "./demo.js";
import { genreNames, MODE_BY_ID } from "./genres.js";
import * as store from "./store.js";
import { icon, scene, emblem, ornament } from "./art.js";

const RENDER_LIMIT = 120;
const clean = (x) => [x].flat(Infinity).filter((k) => k != null && k !== false);
const TABS = [
  ["character", "Character", "person"], ["inventory", "Inventory", "bag"], ["skills", "Skills", "sparkle"], ["quests", "Quests", "scroll"],
  ["map", "Map", "map"], ["people", "People", "people"], ["relations", "Relations", "heart"], ["factions", "Factions", "banner"],
  ["timeline", "Timeline", "clock"], ["world", "World", "globe"], ["chat", "Chat", "chat"], ["saves", "Saves", "save"],
];
const HELP = [
  ["Just type", "Describe what your character does or says. Anything goes."],
  ["(text in parentheses)", "Out-of-character instruction to the Game Master, e.g. (Don't reveal my true class.)"],
  ["/status", "Character sheet"], ["/inventory", "Inventory"], ["/skills", "Skills & abilities (and create new ones)"],
  ["/quests", "Quest journal"], ["/map", "World map"], ["/relationships", "Relationship tracker"], ["/factions", "Factions"],
  ["/world", "World info, rules, lore and mysteries"], ["/timeline", "Campaign timeline"], ["/chat", "VRMMORPG chat"],
  ["/save [name]", "Manual save"], ["/load", "Save slots"], ["/retcon", "Undo the last turn"],
  ["/retcon <correction>", "Correct a continuity error; recorded as a campaign rule"],
  ["/pause · /resume", "Pause the story to talk with the GM out of character"],
  ["/photo", "Character portrait / illustrations"], ["/export", "Download this campaign"], ["/help", "This list"],
];

export class Game {
  constructor(app, campaign) {
    this.app = app;
    this.c = migrate(campaign);
    this.busy = false;
    this.abort = null;
    this.tab = "character";
    this.sideOpen = window.innerWidth > 900;
    this.showAll = false;
  }

  get settings() { return this.app.settings; }
  get demo() { return !aiAvailable(this.app.status, this.settings); }

  // ---------------------------------------------------------------- layout
  mount(root) {
    document.body.dataset.theme = this.settings.theme && this.settings.theme !== "auto" ? this.settings.theme : this.c.mechanics.theme;
    this.storyInner = h("div", { class: "story-inner" });
    this.story = h("div", { class: "story", "aria-live": "polite" }, this.storyInner);
    this.input = h("textarea", { rows: 1, placeholder: "What do you do?", "aria-label": "Your action",
      oninput: () => this.autosize(), onkeydown: (e) => {
        if (e.key === "Enter" && !e.shiftKey && !(this.settings.enterNewline && !e.ctrlKey && !e.metaKey)) { e.preventDefault(); this.submit(); }
      } });
    this.sendBtn = h("button", { class: "btn primary send-btn", "aria-label": "Send", onclick: () => (this.busy ? this.stop() : this.submit()) }, "Send");
    this.hud = h("div", { class: "hud" });
    this.titleEl = h("div", { class: "title" });
    this.whereEl = h("div", { class: "where" });
    this.flagEl = h("span", { class: "mode-flag hidden" });
    this.badgeEl = h("span", { class: "top-emblem" }, emblem(this.c.genres?.[0] || "custom", 26));
    const top = h("div", { class: "topbar" },
      h("button", { class: "icon-btn", title: "Menu", "aria-label": "Game menu", onclick: () => this.pauseMenu() }, icon("menu", 20)),
      this.badgeEl,
      h("div", { class: "grow", style: { minWidth: 0 } }, this.titleEl, this.whereEl),
      this.flagEl,
      h("button", { class: "icon-btn", title: "Undo last turn", "aria-label": "Undo last turn", onclick: () => this.undo() }, icon("undo", 19)),
      h("button", { class: "icon-btn", title: "Save", "aria-label": "Save", onclick: () => this.manualSave() }, icon("save", 19)),
      h("button", { class: "icon-btn hide-sm", title: "Help", "aria-label": "Help", onclick: () => this.showHelp() }, icon("help", 19)),
      h("button", { class: "icon-btn", title: "Panels", "aria-label": "Toggle panels", onclick: () => this.toggleSide() }, icon("panel", 19)));
    const composer = h("div", { class: "composer" }, this.hud, h("div", { class: "composer-inner" }, this.input, this.sendBtn));
    this.tabsEl = h("div", { class: "tabs" });
    this.panelEl = h("div", { class: "panel" });
    this.side = h("aside", { class: `side ${this.sideOpen ? "" : "closed"}` },
      h("div", { class: "row", style: { padding: "8px 8px 0", justifyContent: "flex-end" } },
        h("button", { class: "icon-btn close-side", "aria-label": "Close panels", onclick: () => this.toggleSide(false) }, icon("close", 18))),
      this.tabsEl, this.panelEl);
    const theme = document.body.dataset.theme;
    root.replaceChildren(h("div", { class: "game" }, h("div", { class: "backdrop game-backdrop" }, scene(theme, { seed: (this.c.id || "x").length + 5, stars: 50, moon: false, paint: true })),
      h("div", { class: "game-main" }, top, this.story, composer), this.scrim = h("div", { class: `scrim ${this.sideOpen ? "on" : ""}`, onclick: () => this.toggleSide(false) }), this.side));
    this.renderAll();
    if (this.c.log.length === 0) this.begin();
    else setTimeout(() => this.input.focus(), 50);
  }

  autosize() { this.input.style.height = "auto"; this.input.style.height = Math.min(this.input.scrollHeight, window.innerHeight * 0.4) + "px"; }
  toggleSide(force) {
    this.sideOpen = force ?? !this.sideOpen;
    this.side.classList.toggle("closed", !this.sideOpen);
    this.scrim?.classList.toggle("on", this.sideOpen);
    if (this.sideOpen) this.renderPanel();
  }
  openTab(tab) { this.tab = tab; this.toggleSide(true); this.renderPanel(); }

  renderAll() { this.renderTop(); this.renderStory(); this.renderHud(); this.renderPanel(); }

  renderTop() {
    const c = this.c;
    this.titleEl.textContent = c.title;
    this.whereEl.textContent = `${clockLabel(c)} · ${c.location.name || "Unknown location"}`;
    this.flagEl.classList.toggle("hidden", !this.demo && !c.paused);
    this.flagEl.textContent = c.paused ? "PAUSED" : "DEMO MODE";
  }

  renderHud() {
    const P = this.c.player;
    const res = Object.entries(P.resources).slice(0, 4).map(([k, r]) => bar(k, r.cur, r.max, barClass(k)));
    const money = Object.entries(P.currency).map(([k, v]) => `${fmtN(v)} ${k}`).join(" · ");
    this.hud.replaceChildren(...clean([...res, P.level != null ? h("span", {}, `Lv ${P.level}`) : null, P.realm ? h("span", {}, P.realm) : null, h("span", {}, money)]));
  }

  renderStory() {
    const c = this.c;
    const start = this.showAll ? 0 : Math.max(0, c.log.length - RENDER_LIMIT);
    const kids = [];
    if (this.demo) kids.push(h("div", { class: "banner", style: { marginBottom: "18px" } },
      "DEMO MODE: no AI is connected, so replies are simple templates that don't understand what you type. Saves, panels and state tracking work normally. ",
      h("a", { href: "#", onclick: (e) => { e.preventDefault(); this.app.settingsScreen(); } }, "Connect an AI in Settings.")));
    if (start > 0) kids.push(h("div", { class: "notice" }, h("button", { class: "btn sm", onclick: () => { this.showAll = true; this.renderStory(); } }, `Show ${start} earlier entries`)));
    let last = null;
    const lastGm = this.lastGmIndex();
    for (let i = start; i < c.log.length; i++) {
      const e = c.log[i];
      if (e.role === "gm") { const d = this.dividerFor(e, last); if (d) kids.push(d); last = e; }
      kids.push(this.entryEl(e, i === lastGm));
    }
    this.storyInner.replaceChildren(...kids);
    this.scrollEnd();
  }

  lastGmIndex() { for (let i = this.c.log.length - 1; i >= 0; i--) if (this.c.log[i].role === "gm") return i; return -1; }
  lastGmEntry(except) { for (let i = this.c.log.length - 1; i >= 0; i--) { const e = this.c.log[i]; if (e.role === "gm" && e !== except) return e; } return null; }

  scrollEnd() { requestAnimationFrame(() => { this.story.scrollTop = this.story.scrollHeight; }); }

  // Scene divider when the place changes or at least an hour has passed.
  dividerFor(e, prev) {
    const [time, loc] = (e.head || "").split("·").map((x) => x.trim());
    const prevLoc = prev ? (prev.head || "").split("·")[1]?.trim() : null;
    if (prev && prevLoc === loc && (e.t ?? 0) - (prev.t ?? 0) < 60) return null;
    return h("div", { class: "scene-divider" }, h("span", { class: "chip-time" }, time || ""), loc ? h("span", { class: "chip-loc" }, icon("map", 13), loc) : null);
  }

  roleOf(entry) {
    const c = this.c;
    return (label) => {
      const p = entry.present?.find((x) => x.label === label);
      if (p && p.label !== p.name) return "";
      const k = Object.keys(c.npcs).find((n) => n.toLowerCase() === String(label).toLowerCase());
      return k ? c.npcs[k].role : "";
    };
  }

  playerEl(e) {
    const P = this.c.player;
    const av = P.portrait ? h("img", { src: P.portrait, alt: "" }) : initials(P.name);
    return h("div", { class: `entry you ${e.ooc ? "ooc" : ""}` },
      h("div", { class: "you-body" }, h("div", { class: "speaker" }, e.ooc ? "You → Game Master" : `You · ${P.name}`), h("div", { class: "you-text" }, e.text)),
      h("div", { class: "avatar you-avatar", "aria-hidden": "true" }, av));
  }

  entryEl(e, isLatest = false) {
    if (e.role === "player") return this.playerEl(e);
    if (e.role === "system") return h("div", { class: "entry notice" }, e.text);
    if (e.role === "sim") return h("div", { class: "entry meanwhile" }, h("div", { class: "h" }, "Meanwhile, elsewhere"), h("div", { class: "prose-sm", html: renderNarration(e.text) }));
    const box = h("div", { class: "entry scene" });
    const segs = e.segments || segmentsFromText(e.text);
    box.append(...renderSegments(segs, { roleOf: this.roleOf(e) }));
    if (e.narratorFailed) box.append(h("div", { class: "awaiting" }, "The Narrator couldn't write this scene, so you're seeing the Game Master's outline."));
    if (e.ooc_reply) box.append(h("div", { class: "gm-note" }, h("div", { class: "speaker" }, "Game Master · out of character"), h("div", { html: renderNarration(e.ooc_reply) })));
    if (e.notices?.length) box.append(h("div", { class: "sysbox" }, h("div", { class: "h" }, "SYSTEM"), h("ul", {}, e.notices.map((n) => h("li", {}, n)))));
    if (e.combat?.active && e.combat.enemies.length) {
      box.append(h("div", { class: "sysbox combat" }, h("div", { class: "h" }, `COMBAT · ROUND ${e.combat.round || 1}`),
        e.combat.enemies.map((en) => h("div", { class: "enemy" }, h("span", {}, en.name), h("span", { class: "muted" }, `${en.condition}${en.hp_pct >= 0 ? ` · ~${en.hp_pct}%` : ""}`),
          en.hp_pct >= 0 ? h("div", { class: "enemy-bar" }, h("div", { style: { width: `${en.hp_pct}%` } })) : null))));
    }
    if (e.stats) {
      box.append(h("div", { class: "statline" }, Object.entries(e.stats.res).map(([k, r]) => bar(k, r.cur, r.max, barClass(k))),
        e.stats.xp ? bar("EXP", e.stats.xp[0], e.stats.xp[1]) : null));
    }
    const foot = h("div", { class: "scene-foot" }, e.awaiting ? h("span", { class: "awaiting" }, e.awaiting) : h("span"));
    if (isLatest && e.beats && !this.demo) foot.append(h("button", { class: "link-btn", title: "Have the Narrator write this scene again (nothing that happened changes)", onclick: () => this.retell(e) }, "↻ Retell"));
    box.append(foot);
    return box;
  }

  // ---------------------------------------------------------------- input
  async submit() {
    const text = this.input.value.trim();
    if (!text || this.busy) return;
    if (text.startsWith("/")) {
      this.input.value = ""; this.autosize();
      return this.command(text);
    }
    this.input.value = ""; this.autosize();
    const ooc = /^\(.*\)$/s.test(text) || /^ooc:/i.test(text) || this.c.paused;
    await this.turn(this.c.paused ? `(Game paused, out of character) ${text}` : text, { display: text, ooc });
  }

  stop() { this.abort?.abort(); }

  async begin() {
    const c = this.c;
    const opener = `[CAMPAIGN START] Open the campaign with the first scene at the starting location${c.world.startScenario ? ` (${c.world.startScenario})` : ""}. Establish where and when we are and who is nearby, record the starting location, NPCs and anything important as ops, then stop and wait for the player. Do not act for the player character.`;
    await this.turn(opener, { display: null, system: true });
  }

  phase(live, text) {
    live.replaceChildren(h("div", { class: "phase" }, h("span", { class: "pulse" }), h("span", { class: "thinking" }, text)));
  }

  // The Narrator turns the Game Master's beats into prose, streaming segments as they arrive.
  async narrate(input, result, priorLog, target, signal) {
    let lastCount = -1, lastLen = -1;
    const r = await callGM({
      mode: "narrate", context: buildNarrateContext(this.c, input, result, priorLog), input: `# GAME MASTER BEATS\n${result.beats}`,
      settings: { ...this.settings, model: this.settings.narratorModel || this.settings.model, effort: this.settings.narratorEffort || "low" }, signal,
      onText: (raw) => {
        if (this.settings.stream === false) return;
        const segs = normalizeSegments(partialJSON(raw) || {});
        const len = segs.reduce((a, x) => a + x.text.length, 0);
        if (!segs.length || (segs.length === lastCount && len === lastLen)) return;
        lastCount = segs.length; lastLen = len;
        target.replaceChildren(...renderSegments(segs, { roleOf: this.roleOf({ present: result.present }) }));
        this.scrollEnd();
      },
    });
    const segs = normalizeSegments(r.data);
    if (!segs.length) throw new GMError("The Narrator returned nothing.", "invalid", true);
    return segs;
  }

  // One full turn: snapshot → Game Master decides → validate & apply → Narrator writes → save.
  async turn(input, { display, ooc = false, system = false } = {}) {
    if (this.busy) return;
    this.busy = true;
    this.setBusy(true);
    const c = this.c;
    const before = clone(c);
    const priorLog = c.log.slice();
    let playerEntry = null;
    if (display) {
      playerEntry = { role: "player", text: display, ooc, t: c.clock.minutes };
      c.log.push(playerEntry);
      this.storyInner.append(this.entryEl(playerEntry));
    }
    const live = h("div", { class: "entry scene" });
    this.phase(live, this.demo ? "The story continues" : "The Game Master decides what happens");
    this.storyInner.append(live); this.scrollEnd();

    let result, usage = null;
    try {
      if (this.demo) {
        await new Promise((r) => setTimeout(r, 350));
        result = normalizeTurn(demoTurn(c, input));
      } else {
        this.abort = new AbortController();
        const ctxState = playerEntry ? { ...c, log: c.log.slice(0, -1) } : c;
        const r = await callGM({ mode: "turn", context: buildTurnContext(ctxState), input, settings: this.settings, signal: this.abort.signal });
        result = normalizeTurn(r.data);
        usage = r.usage;
        if (!result.beats.trim() && !result.ooc_reply.trim()) throw new GMError("The Game Master returned an empty turn. Try again.", "invalid", true);
      }
    } catch (err) {
      this.c = before;
      live.replaceWith(this.errorEl(err, input, display, ooc, system));
      if (display && err.code !== "aborted") { this.input.value = display; this.autosize(); }
      if (playerEntry) this.renderStory();
      this.busy = false; this.setBusy(false);
      return;
    }

    // The Game Master's decision is final: apply it.
    const { notices: ruleNotices, rejected } = applyOps(c, result.ops, "gm");
    if (c.paused) c.clock.minutes = before.clock.minutes;
    c.combat = result.combat;

    // The Narrator writes it up.
    let segments = result.segments, narratorFailed = false;
    if (!segments) {
      if (!result.beats.trim()) segments = [];
      else {
        this.phase(live, "The Narrator is writing");
        const target = h("div", { class: "stream" });
        live.append(target);
        try { segments = await this.narrate(input, result, priorLog, target, this.abort?.signal); }
        catch (e) { console.warn("narrator failed", e); segments = [{ type: "narration", speaker: "", text: result.beats }]; narratorFailed = e.code !== "aborted"; }
      }
    }

    const notices = [...result.system_notices, ...ruleNotices.filter((n) => !result.system_notices.some((s) => s.toLowerCase().includes(n.toLowerCase().slice(0, 12))))];
    const stats = (result.show_stats || result.combat.active)
      ? { res: clone(c.player.resources), xp: c.player.level != null ? [c.player.xp, c.player.xpNext] : null } : null;
    const gmEntry = { role: "gm", segments, text: segmentsToText(segments), beats: result.beats, present: result.present, input,
      ooc_reply: result.ooc_reply || undefined, narratorFailed: narratorFailed || undefined,
      notices, stats, combat: result.combat.active ? result.combat : null,
      awaiting: result.awaiting, head: `${clockLabel(c)} · ${c.location.name || "Unknown"}`, t: c.clock.minutes, rejected: rejected.length || undefined };
    if (system) gmEntry.opening = true;
    const prev = this.lastGmEntry();
    c.log.push(gmEntry);
    if (result.memory_note) c.events.push({ t: c.clock.minutes, text: result.memory_note, scope: "story" });
    c.turn += 1;
    c.updated = Date.now();
    if (usage) this.app.lastUsage = usage;

    await this.persistTurn(before);
    const divider = this.dividerFor(gmEntry, prev);
    this.storyInner.querySelectorAll(".link-btn").forEach((b) => b.remove());
    live.replaceWith(...[divider, this.entryEl(gmEntry, true)].filter(Boolean));
    this.renderTop(); this.renderHud(); this.renderPanel(); this.scrollEnd();
    if (rejected.length && this.settings.showContinuity) toast(`${rejected.length} state change(s) rejected as impossible. See World → Continuity.`);
    this.busy = false; this.setBusy(false);
    this.input.focus();
    this.afterTurn();
  }

  async retell(entry) {
    if (this.busy || !entry.beats) return;
    this.busy = true; this.setBusy(true);
    this.abort = new AbortController();
    const idx = this.c.log.indexOf(entry);
    const old = this.storyInner.querySelectorAll(".entry.scene");
    const el = old[old.length - 1];
    const target = h("div", { class: "stream" });
    const live = h("div", { class: "entry scene" });
    this.phase(live, "The Narrator is retelling the scene"); live.append(target);
    el?.replaceWith(live);
    try {
      const segs = await this.narrate(entry.input || "", { beats: entry.beats, present: entry.present || [] }, this.c.log.slice(0, Math.max(0, idx - 1)), target, this.abort.signal);
      entry.segments = segs; entry.text = segmentsToText(segs); delete entry.narratorFailed;
      await store.put("campaigns", this.c);
    } catch (e) { toast(e.message || "Couldn't retell the scene."); }
    live.replaceWith(this.entryEl(entry, true));
    this.busy = false; this.setBusy(false);
  }

  errorEl(err, input, display, ooc, system) {
    const msg = err instanceof GMError ? err.message : `Something went wrong: ${err.message}`;
    const box = h("div", { class: "entry err" }, msg, " ");
    if (err.retryable !== false && err.code !== "aborted") {
      box.append(h("button", { class: "btn sm", onclick: () => { box.remove(); if (display) { this.input.value = ""; } this.turn(input, { display, ooc, system }); } }, "Retry"));
    }
    if (["not_configured", "access_code", "auth"].includes(err.code)) {
      box.append(" ", h("button", { class: "btn sm", onclick: () => this.app.settingsScreen() }, "Open Settings"));
    }
    if (err.code === "aborted") box.firstChild.textContent = "Stopped. Your turn was not applied.";
    return box;
  }

  setBusy(b) {
    this.sendBtn.textContent = b ? "Stop" : "Send";
    this.sendBtn.classList.toggle("primary", !b);
  }

  async persistTurn(before) {
    const c = this.c;
    try {
      await store.put("undo", { id: `${c.id}:${before.turn}:${Date.now()}`, campaignId: c.id, turn: before.turn, time: Date.now(), data: before });
      const undos = (await store.byCampaign("undo", c.id)).sort((a, b) => a.time - b.time);
      for (const u of undos.slice(0, Math.max(0, undos.length - store.UNDO_DEPTH))) await store.del("undo", u.id);
      await store.put("campaigns", c);
      if (c.turn % 10 === 0) {
        await store.put("saves", { id: uid(), campaignId: c.id, name: `Autosave · turn ${c.turn}`, kind: "auto", time: Date.now(), turn: c.turn, label: clockLabel(c), data: clone(c) });
        const autos = (await store.byCampaign("saves", c.id)).filter((s) => s.kind === "auto").sort((a, b) => a.time - b.time);
        for (const s of autos.slice(0, Math.max(0, autos.length - 3))) await store.del("saves", s.id);
      }
      this.app.archiveCharacter(c);
    } catch (e) {
      toast(`Couldn't save: ${e.message}`, 5000);
    }
  }

  // Long-term memory and the off-screen world, after the player's turn.
  async afterTurn() {
    if (this.demo || this.c.paused) return;
    const c = this.c;
    try {
      if (needsSummary(c)) {
        const cut = summaryCut(c);
        const r = await callGM({ mode: "summarize", context: buildSummaryContext(c, cut), settings: { ...this.settings, effort: "low" } });
        if (typeof r.data?.summary === "string" && r.data.summary.trim() && this.c === c) {
          c.summary = r.data.summary.trim(); c.summarizedUpTo = cut;
          await store.put("campaigns", c);
        }
      }
      const every = Number(this.settings.simEvery ?? 8);
      const elapsed = c.clock.minutes - c.sim.lastMinutes;
      if (every > 0 && elapsed >= every * 60 && !this.busy) {
        this.busy = true; this.setBusy(true);
        const note = h("div", { class: "entry notice" }, h("span", { class: "thinking" }, "The world moves on"));
        this.storyInner.append(note); this.scrollEnd();
        try {
          const r = await callGM({ mode: "simulate", context: buildSimContext(c, elapsed), settings: { ...this.settings, effort: "low" } });
          if (this.c !== c) return;
          const ops = (r.data?.ops || []).filter((o) => o?.type !== "time_advance");
          applyOps(c, ops, "sim");
          c.sim.lastMinutes = c.clock.minutes;
          const digest = (r.data?.digest || "").trim();
          note.remove();
          if (digest) { const e = { role: "sim", text: digest, t: c.clock.minutes }; c.log.push(e); this.storyInner.append(this.entryEl(e)); this.scrollEnd(); }
          await store.put("campaigns", c);
          this.renderPanel();
        } finally { note.remove(); this.busy = false; this.setBusy(false); }
      }
    } catch (e) {
      console.warn("background world update failed", e);
    }
  }

  // ---------------------------------------------------------------- commands
  async command(raw) {
    const [cmd, ...rest] = raw.slice(1).split(/\s+/);
    const arg = rest.join(" ").trim();
    const tabFor = { status: "character", sheet: "character", character: "character", inventory: "inventory", inv: "inventory", skills: "skills", abilities: "skills",
      quests: "quests", journal: "quests", map: "map", relationships: "relations", relations: "relations", people: "people", npcs: "people",
      factions: "factions", world: "world", timeline: "timeline", chat: "chat", load: "saves", saves: "saves" };
    const k = cmd.toLowerCase();
    if (tabFor[k]) return this.openTab(tabFor[k]);
    switch (k) {
      case "help": return this.showHelp();
      case "save": return this.manualSave(arg);
      case "export": return this.exportCampaign();
      case "photo": return this.photo();
      case "pause":
        this.c.paused = true; await store.put("campaigns", this.c); this.renderTop();
        return this.systemLine("Game paused. Talk to the Game Master out of character; time won't pass. Type /resume to continue.");
      case "resume":
        this.c.paused = false; await store.put("campaigns", this.c); this.renderTop();
        return this.systemLine("Game resumed.");
      case "undo":
      case "retcon":
        if (!arg) return this.undo();
        this.c.rules.push(`Correction from the player: ${arg}`);
        await store.put("campaigns", this.c);
        return this.turn(`(OOC continuity correction from the player — treat as canon from now on and acknowledge briefly in a (GM) note, adjusting state with ops if needed: ${arg})`, { display: `/retcon ${arg}`, ooc: true });
      default:
        toast(`Unknown command /${cmd}. Type /help.`);
    }
  }

  async systemLine(text) {
    const e = { role: "system", text, t: this.c.clock.minutes };
    this.c.log.push(e); this.storyInner.append(this.entryEl(e)); this.scrollEnd();
    await store.put("campaigns", this.c);
  }

  // In-game menu: everything that used to require leaving the game.
  pauseMenu() {
    const c = this.c;
    const go = (fn) => (close) => () => { close(); fn(); };
    modal((close) => {
      const item = (ico, label, fn, cls = "") => h("button", { class: `pause-item ${cls}`, onclick: go(fn)(close) }, icon(ico, 20), label);
      return [
        h("div", { class: "pause-head" }, emblem(c.genres?.[0] || "custom", 40), h("div", {}, h("div", { class: "pause-k" }, "Paused"), h("h3", {}, c.title), h("div", { class: "muted small" }, `${clockLabel(c)} · ${c.location.name || "Unknown location"}`))),
        ornament(),
        h("div", { class: "pause-grid" },
          item("play", "Resume", () => this.input.focus(), "primary"),
          item("save", "Save game", () => this.manualSave()),
          item("folder", "Saves & load", () => this.openTab("saves")),
          item("undo", "Undo last turn", () => this.undo()),
          item("person", "Character", () => this.openTab("character")),
          item("help", "How to play", () => this.showHelp()),
          item("download", "Export campaign", () => this.exportCampaign()),
          item("gear", "Settings", () => this.app.settingsScreen()),
          item("home", "Main menu", () => this.app.menu())),
        h("p", { class: "dim small", style: { textAlign: "center", margin: "12px 0 0" } }, "Your campaign is saved automatically after every turn."),
      ];
    }, { cls: "pause" });
  }

  showHelp() {
    modal((close) => [h("h3", {}, "How to play"),
      h("p", { class: "muted small" }, "You control only your character. The Game Master runs everything else and will never act, speak or decide for you."),
      h("dl", { class: "kv" }, HELP.map(([k, v]) => [h("dt", {}, k), h("dd", {}, v)])),
      h("div", { class: "spacer" }), h("button", { class: "btn primary", onclick: () => close() }, "Got it")]);
  }

  async undo() {
    if (this.busy) return;
    const undos = (await store.byCampaign("undo", this.c.id)).sort((a, b) => b.time - a.time);
    if (!undos.length) return toast("Nothing to undo.");
    const u = undos[0];
    this.c = migrate(u.data);
    await store.del("undo", u.id);
    await store.put("campaigns", this.c);
    this.renderAll();
    toast("Last turn undone.");
  }

  async manualSave(name) {
    const c = this.c;
    if (!name) name = await promptBox("Save game", "Save name", `${clockLabel(c)} · ${c.location.name || ""}`.trim(), "Save");
    if (!name) return;
    await store.put("campaigns", c);
    await store.put("saves", { id: uid(), campaignId: c.id, name, kind: "manual", time: Date.now(), turn: c.turn, label: clockLabel(c), data: clone(c) });
    toast(`Saved: ${name}`);
    if (this.tab === "saves") this.renderPanel();
  }

  exportCampaign() {
    const c = this.c;
    store.byCampaign("saves", c.id).then((saves) => {
      const file = { format: "eternal-realms-campaign", version: 1, exported: new Date().toISOString(), campaign: c, saves };
      download(`${c.title.replace(/[^\w\- ]+/g, "").trim() || "campaign"}.erc.json`, JSON.stringify(file));
    });
  }

  async photo() {
    const st = await serverStatus();
    await modal((close) => [h("h3", {}, "Portraits & illustrations"),
      h("p", { class: "muted" }, st.images
        ? "Image generation is available on this server."
        : "No image-generation service is configured on this server, so the game can't paint scenes. The game is fully playable without illustrations. You can upload your own portrait for your character."),
      h("div", { class: "row" },
        h("button", { class: "btn primary", onclick: async () => { await this.uploadPortrait(); close(); } }, "Upload portrait"),
        this.c.player.portrait ? h("button", { class: "btn danger", onclick: async () => { this.c.player.portrait = ""; await store.put("campaigns", this.c); this.renderPanel(); close(); } }, "Remove portrait") : null,
        h("button", { class: "btn ghost", onclick: () => close() }, "Close"))]);
  }

  async uploadPortrait() {
    const f = await pickFile("image/*");
    if (!f) return;
    try { this.c.player.portrait = await imageToPortrait(f); await store.put("campaigns", this.c); this.renderPanel(); toast("Portrait updated."); }
    catch { toast("That file isn't an image."); }
  }

  // ---------------------------------------------------------------- panels
  renderPanel() {
    if (!this.sideOpen) return;
    const tabs = TABS.filter(([id]) => id !== "chat" || this.c.mechanics.mmo);
    this.tabsEl.replaceChildren(...tabs.map(([id, name, ico]) => h("button", { class: `tab ${this.tab === id ? "on" : ""}`, title: name, "aria-label": name, "aria-pressed": String(this.tab === id), onclick: () => { this.tab = id; this.renderPanel(); } }, icon(ico, 18), h("span", { class: "tab-l" }, name))));
    const fn = this[`panel_${this.tab}`] || this.panel_character;
    this.panelEl.replaceChildren(...clean(fn.call(this)));
  }

  panel_character() {
    const c = this.c, P = c.player;
    const portrait = h("button", { class: "portrait", title: "Change portrait", onclick: () => this.uploadPortrait(), style: { cursor: "pointer" } },
      P.portrait ? h("img", { src: P.portrait, alt: P.name }) : initials(P.name || "?"));
    const ident = (o) => h("dl", { class: "kv" }, Object.entries(o).filter(([, v]) => v).map(([k, v]) => [h("dt", {}, k), h("dd", {}, String(v))]));
    return [
      h("div", { class: "row", style: { alignItems: "flex-start", marginBottom: "12px" } }, portrait,
        h("div", { class: "grow" }, h("h3", { style: { margin: 0 } }, P.name),
          h("div", { class: "muted small" }, [P.race, P.cls || P.occupation, P.level != null ? `Level ${P.level}` : P.realm].filter(Boolean).join(" · ")),
          h("div", { class: "muted small" }, genreNames(c.genres, c.customPremise)),
          h("div", { class: "muted small" }, MODE_BY_ID[c.mode]?.name))),
      h("div", { class: "sec" }, Object.entries(P.resources).map(([k, r]) => bar(k, r.cur, r.max, barClass(k))),
        P.level != null ? bar("EXP", P.xp, P.xpNext) : null),
      h("div", { class: "sec" }, h("h3", {}, "Attributes"), ident(P.attributes)),
      h("div", { class: "sec" }, h("h3", {}, "Wealth"), ident(Object.fromEntries(Object.entries(P.currency).map(([k, v]) => [k, fmtN(v)])))),
      h("div", { class: "sec" }, h("h3", {}, "True identity ", h("span", { class: "tag secret" }, "only you & the GM")),
        ident({ Age: P.age, Gender: P.gender, Race: P.race, Occupation: P.occupation, Class: P.cls, Background: P.background, "Social status": P.social, Appearance: P.appearance }),
        P.history ? h("p", { class: "small muted" }, P.history) : null,
        h("label", { class: "f" }, "Secret notes (the GM respects these)",
          h("textarea", { value: P.secretNotes, rows: 2, onchange: async (e) => { P.secretNotes = e.target.value; await store.put("campaigns", c); } }))),
      h("div", { class: "sec" }, h("h3", {}, "Public identity ", h("span", { class: "tag" }, "what others believe")),
        Object.keys(P.publicIdentity).length ? ident(P.publicIdentity) : h("p", { class: "muted small" }, "Nothing set. People judge you by what they see."),
        h("button", { class: "btn sm", onclick: () => this.editPublic() }, "Edit public identity")),
      P.conditions.length ? h("div", { class: "sec" }, h("h3", {}, "Conditions"), P.conditions.map((x) => h("div", { class: "item" }, h("div", { class: "n" }, x.name), x.desc ? h("div", { class: "d" }, x.desc) : null))) : null,
      P.titles.length ? h("div", { class: "sec" }, h("h3", {}, "Titles"), P.titles.map((x) => h("div", { class: "item" }, h("div", { class: "n" }, x.name), h("div", { class: "d" }, x.desc)))) : null,
      P.achievements.length ? h("div", { class: "sec" }, h("h3", {}, "Achievements"), P.achievements.map((x) => h("div", { class: "item" }, h("div", { class: "n" }, x.name), h("div", { class: "d" }, x.desc)))) : null,
      Object.keys(P.reputation).length ? h("div", { class: "sec" }, h("h3", {}, "Reputation"), ident(P.reputation)) : null,
      c.properties.length ? h("div", { class: "sec" }, h("h3", {}, "Property & businesses"), c.properties.map((p) => h("div", { class: "item" }, h("div", { class: "n" }, p.name, p.value ? h("span", { class: "tag gold" }, fmtN(p.value)) : null), h("div", { class: "d" }, p.desc)))) : null,
    ];
  }

  async editPublic() {
    const P = this.c.player;
    const fields = ["Name", "Class", "Level", "Rank", "Occupation", "Reputation", "Other"];
    const res = await modal((close) => {
      const inputs = fields.map((f) => [f, h("input", { type: "text", value: P.publicIdentity[f] || "" })]);
      return [h("h3", {}, "Public identity"),
        h("p", { class: "muted small" }, "What NPCs believe about you. Leave blank to show nothing. The GM keeps your true sheet hidden from them."),
        h("div", { class: "grid g2" }, inputs.map(([f, i]) => h("label", { class: "f" }, f, i))), h("div", { class: "spacer" }),
        h("div", { class: "row", style: { justifyContent: "flex-end" } }, h("button", { class: "btn ghost", onclick: () => close(null) }, "Cancel"),
          h("button", { class: "btn primary", onclick: () => close(Object.fromEntries(inputs.map(([f, i]) => [f, i.value.trim()]).filter(([, v]) => v))) }, "Save"))];
    });
    if (!res) return;
    P.publicIdentity = res;
    await store.put("campaigns", this.c); this.renderPanel();
  }

  panel_inventory() {
    const P = this.c.player;
    const equipped = P.inventory.filter((i) => i.slot), bag = P.inventory.filter((i) => !i.slot);
    const item = (i) => h("div", { class: "item" }, h("div", { class: "n" }, i.name, i.qty > 1 ? ` ×${i.qty}` : "", i.rarity ? h("span", { class: "tag gold" }, i.rarity) : null, i.slot ? h("span", { class: "tag" }, i.slot) : null), i.desc ? h("div", { class: "d" }, i.desc) : null);
    return [h("h3", {}, "Wealth"), h("p", {}, Object.entries(P.currency).map(([k, v]) => `${fmtN(v)} ${k}`).join(" · ") || "None"),
      h("h3", {}, "Equipped"), equipped.length ? equipped.map(item) : h("p", { class: "muted small" }, "Nothing equipped."),
      h("h3", {}, "Carried"), bag.length ? bag.map(item) : h("p", { class: "muted small" }, "Empty."),
      h("p", { class: "dim small" }, "Items only change through play, so nothing disappears without a reason.")];
  }

  panel_skills() {
    const P = this.c.player;
    return [h("h3", {}, "Abilities & techniques"),
      P.abilities.length ? P.abilities.map((a) => h("div", { class: "item" }, h("div", { class: "n" }, a.name, a.secret ? h("span", { class: "tag secret" }, "secret") : null), h("div", { class: "d", style: { whiteSpace: "pre-wrap" } }, a.desc),
        h("div", { class: "row", style: { marginTop: "4px" } }, h("button", { class: "btn sm ghost", onclick: () => this.editAbility(a) }, "Edit")))) : h("p", { class: "muted small" }, "No abilities yet."),
      h("button", { class: "btn primary sm", onclick: () => this.editAbility(null) }, "+ Create ability"),
      h("p", { class: "dim small" }, "Invent spells, techniques, transformations, summons, passives, domains or whole power systems. Your definition becomes canon; the GM won't quietly weaken it.")];
  }

  async editAbility(existing) {
    const P = this.c.player;
    const res = await modal((close) => {
      const name = h("input", { type: "text", value: existing?.name || "", placeholder: "Ghost Iai: Between Worlds" });
      const desc = h("textarea", { rows: 6, value: existing?.desc || "", placeholder: "Effect, requirements, limitations and cost. E.g. 'Suppress my presence completely, then draw and cut in one motion. Requires a sheathed blade and a breath held for 3 seconds. Costs 30 SP. Can't be used twice within a minute.'" });
      const secret = h("input", { type: "checkbox", checked: existing?.secret ?? false });
      return [h("h3", {}, existing ? "Edit ability" : "Create ability"),
        h("label", { class: "f" }, "Name", name), h("div", { class: "spacer" }),
        h("label", { class: "f" }, "Description", desc), h("div", { class: "spacer" }),
        h("label", { class: "f inline" }, secret, "Secret (NPCs don't know you have it)"), h("div", { class: "spacer" }),
        h("div", { class: "row", style: { justifyContent: "space-between" } },
          existing ? h("button", { class: "btn danger", onclick: () => close({ remove: true }) }, "Delete") : h("span"),
          h("div", { class: "row" }, h("button", { class: "btn ghost", onclick: () => close(null) }, "Cancel"),
            h("button", { class: "btn primary", onclick: () => name.value.trim() && close({ name: name.value.trim(), desc: desc.value.trim(), secret: secret.checked }) }, "Save")))];
    });
    if (!res) return;
    if (res.remove) { P.abilities = P.abilities.filter((a) => a !== existing); }
    else if (existing) Object.assign(existing, res);
    else P.abilities.push(res);
    const note = res.remove ? `The player removed the ability "${existing.name}".` : `The player ${existing ? "updated" : "defined"} the ability "${res.name}"${res.secret ? " (secret)" : ""}: ${res.desc}`;
    this.c.log.push({ role: "system", text: note, t: this.c.clock.minutes });
    await store.put("campaigns", this.c);
    this.storyInner.append(this.entryEl(this.c.log.at(-1))); this.scrollEnd();
    this.renderPanel();
  }

  panel_quests() {
    const qs = this.c.quests;
    const group = (st) => qs.filter((q) => q.status === st);
    const q = (x) => h("div", { class: "item" }, h("div", { class: "n" }, x.title, h("span", { class: "tag" }, x.kind)), h("div", { class: "d" }, x.desc),
      x.log.length ? h("ul", { class: "small", style: { margin: "4px 0 0", paddingLeft: "18px" } }, x.log.slice(-5).map((l) => h("li", {}, l.text))) : null);
    return [h("h3", {}, "Active"), group("active").length ? group("active").map(q) : h("p", { class: "muted small" }, "No active quests. The world will offer some, or make your own goals."),
      ...["completed", "failed", "abandoned"].filter((s) => group(s).length).map((s) => [h("h3", {}, s[0].toUpperCase() + s.slice(1)), group(s).map(q)])];
  }

  panel_map() {
    const c = this.c;
    const regions = {};
    for (const [n, l] of Object.entries(c.locations)) (regions[l.region || "Unmapped"] ||= []).push([n, l]);
    return [h("h3", {}, "World map"), h("p", { class: "muted small" }, `You are at ${c.location.name || "an unknown place"}.`),
      Object.keys(regions).length ? Object.entries(regions).map(([r, locs]) => h("div", { class: "region" }, h("div", { class: "rn" }, r),
        h("div", { class: "map-nodes" }, locs.map(([n, l]) => h("div", { class: `node ${n === c.location.name ? "here" : ""} ${l.visited ? "" : "unknown"}`, title: l.desc || "" }, n === c.location.name ? `◉ ${n}` : n))))) : h("p", { class: "muted small" }, "No places recorded yet."),
      h("p", { class: "dim small" }, "Dashed places are ones you've heard of but not visited.")];
  }

  panel_people() {
    const c = this.c;
    const names = Object.keys(c.npcs).sort((a, b) => (c.npcs[b].lastSeen || 0) - (c.npcs[a].lastSeen || 0));
    if (!names.length) return h("p", { class: "muted small" }, "You haven't met anyone notable yet.");
    return [h("h3", {}, "People you know"), names.map((n) => {
      const x = c.npcs[n];
      return h("details", { class: "item" }, h("summary", { style: { cursor: "pointer" } }, h("span", { class: "n" }, n), x.status === "dead" ? h("span", { class: "tag dead" }, "dead") : null, x.role ? h("span", { class: "d" }, ` — ${x.role}`) : null),
        h("dl", { class: "kv small", style: { marginTop: "6px" } }, [["Location", x.location], ["Faction", x.faction], ["Appearance", x.appearance], ["Personality", x.personality], ["Mood", x.mood], ["Notes", x.notes]].filter(([, v]) => v).map(([k, v]) => [h("dt", {}, k), h("dd", {}, v)])),
        x.memories.length ? h("div", { class: "d", style: { marginTop: "6px" } }, "History: ", x.memories.slice(-4).map((m) => m.text).join(" · ")) : null);
    }), h("p", { class: "dim small" }, "Shows what your character has observed. NPC secrets stay hidden.")];
  }

  panel_relations() {
    const c = this.c;
    const names = Object.keys(c.npcs).filter((n) => Object.values(c.npcs[n].rel).some((v) => v));
    if (!names.length) return h("p", { class: "muted small" }, "No relationships have formed yet.");
    return [h("h3", {}, "Relationships"), names.map((n) => {
      const r = c.npcs[n].rel;
      return h("div", { class: "item" }, h("div", { class: "n" }, n, c.npcs[n].status === "dead" ? h("span", { class: "tag dead" }, "dead") : null),
        REL_DIMENSIONS.filter((d) => r[d]).map((d) => h("div", { class: "rel" }, h("span", {}, d), h("div", { class: "track" },
          r[d] > 0 ? h("div", { class: "pos", style: { width: `${r[d] / 2}%` } }) : h("div", { class: "neg", style: { width: `${-r[d] / 2}%` } })), h("span", {}, r[d]))));
    })];
  }

  panel_factions() {
    const f = Object.entries(this.c.factions);
    if (!f.length) return h("p", { class: "muted small" }, "No factions known yet.");
    return [h("h3", {}, "Factions & organizations"), f.map(([n, x]) => h("div", { class: "item" },
      h("div", { class: "n" }, n, x.kind ? h("span", { class: "tag" }, x.kind) : null, x.joined ? h("span", { class: "tag gold" }, x.rank || "member") : null),
      h("div", { class: "rel" }, h("span", {}, "standing"), h("div", { class: "track" }, x.standing >= 0 ? h("div", { class: "pos", style: { width: `${x.standing / 2}%` } }) : h("div", { class: "neg", style: { width: `${-x.standing / 2}%` } })), h("span", {}, x.standing)),
      h("dl", { class: "kv small" }, [["Leader", x.leader], ["Goal", x.goal], ["Resources", x.resources], ["Enemies", x.enemies], ["About", x.description]].filter(([, v]) => v).map(([k, v]) => [h("dt", {}, k), h("dd", {}, v)]))))];
  }

  panel_timeline() {
    const c = this.c;
    const when = (t) => { const d = Math.floor(t / 1440) + 1; const hh = Math.floor((t % 1440) / 60); return `Day ${d}, ${String(hh).padStart(2, "0")}:00`; };
    const items = [...c.events.map((e) => ({ t: e.t, text: e.text, tag: e.scope })), ...c.decisions.map((d) => ({ t: d.t, text: d.text, tag: "decision" }))].sort((a, b) => b.t - a.t);
    return [h("h3", {}, "Campaign timeline"), h("p", { class: "muted small" }, `${clockLabel(c)} · turn ${c.turn}`),
      items.length ? h("div", { class: "timeline" }, items.slice(0, 150).map((e) => h("div", { class: "ev" }, h("div", { class: "when" }, when(e.t), " ", h("span", { class: "tag" }, e.tag)), e.text))) : h("p", { class: "muted small" }, "Nothing recorded yet.")];
  }

  panel_world() {
    const c = this.c;
    const ruleInput = h("input", { type: "text", placeholder: "Add a campaign rule…" });
    const addRule = async () => { const v = ruleInput.value.trim(); if (!v) return; c.rules.push(v); await store.put("campaigns", c); this.renderPanel(); };
    ruleInput.addEventListener("keydown", (e) => { if (e.key === "Enter") addRule(); });
    return [
      h("h3", {}, c.world.name || "The world"),
      c.world.overview ? h("p", { class: "small", style: { whiteSpace: "pre-wrap" } }, c.world.overview) : h("p", { class: "muted small" }, "No world bible written."),
      h("h3", {}, "Campaign rules"), h("p", { class: "dim small" }, "Canon the GM must follow, including your OOC instructions."),
      c.rules.map((r, i) => h("div", { class: "item row" }, h("span", { class: "grow" }, r), h("button", { class: "icon-btn", "aria-label": "Remove rule", onclick: async () => { c.rules.splice(i, 1); await store.put("campaigns", c); this.renderPanel(); } }, "✕"))),
      h("div", { class: "row" }, h("div", { class: "grow" }, ruleInput), h("button", { class: "btn sm", onclick: addRule }, "Add")),
      c.lore.length ? [h("h3", {}, "Lore"), c.lore.slice(-40).reverse().map((l) => h("div", { class: "item" }, l.topic ? h("div", { class: "n" }, l.topic) : null, h("div", { class: "d" }, l.text)))] : null,
      c.facts.length ? [h("h3", {}, "Established facts"), h("ul", { class: "small" }, c.facts.slice(-40).reverse().map((f) => h("li", {}, f.text)))] : null,
      c.mysteries.length ? [h("h3", {}, "Mysteries"), c.mysteries.slice().reverse().map((m) => h("div", { class: "item" }, h("div", { class: "n" }, m.resolved ? "✓ " : "? ", m.q), m.resolved ? h("div", { class: "d" }, m.answer) : h("div", { class: "d" }, "Unresolved")))] : null,
      c.mechanics.mmo && Object.keys(c.mmo.rankings).length ? [h("h3", {}, "Rankings"), Object.entries(c.mmo.rankings).map(([b, r]) => h("div", { class: "item" }, h("div", { class: "n" }, b), h("dl", { class: "kv small" }, Object.entries(r).map(([k, v]) => [h("dt", {}, k), h("dd", {}, v)]))))] : null,
      h("details", { class: "sec", style: { marginTop: "14px" } }, h("summary", { class: "small muted", style: { cursor: "pointer" } }, `Continuity log (${c.rejected.length} rejected state changes)`),
        c.rejected.slice(-30).reverse().map((r) => h("div", { class: "small dim" }, `${r.op?.type || "?"} ${r.op?.target || ""}: ${r.why}`))),
    ];
  }

  panel_chat() {
    const c = this.c;
    return [h("h3", {}, "Server chat"), h("p", { class: "dim small" }, "Everyone here is a simulated player, not a real person."),
      c.mmo.chat.length ? c.mmo.chat.slice(-120).map((m) => h("div", { class: "chat-line" }, h("span", { class: `ch ${m.ch}` }, m.ch), h("span", { class: "who" }, m.who), ": ", m.text)) : h("p", { class: "muted small" }, "Quiet so far."),
      h("p", { class: "dim small" }, "To talk in chat, just write it as an action, e.g. I type in Global chat: \"LF party for the Sunken Crypt\".")];
  }

  async panel_saves_load() {
    const c = this.c;
    const saves = (await store.byCampaign("saves", c.id)).sort((a, b) => b.time - a.time);
    const undos = (await store.byCampaign("undo", c.id)).length;
    return { saves, undos };
  }

  panel_saves() {
    const box = h("div", {}, h("p", { class: "muted small" }, "Loading…"));
    this.panel_saves_load().then(({ saves, undos }) => {
      const c = this.c;
      box.replaceChildren(...clean([
        h("h3", {}, "Save & load"),
        h("div", { class: "row" },
          h("button", { class: "btn primary sm", onclick: () => this.manualSave() }, "Save now"),
          h("button", { class: "btn sm", disabled: !undos, onclick: () => this.undo() }, `Undo last turn (${undos})`),
          h("button", { class: "btn sm", onclick: () => this.branch() }, "Branch from here")),
        h("div", { class: "spacer" }),
        saves.length ? saves.map((s) => h("div", { class: "list-item" }, h("div", { class: "grow" }, h("div", { class: "t" }, s.name), h("div", { class: "s" }, `${s.label || ""} · turn ${s.turn} · ${ago(s.time)}`)),
          h("button", { class: "btn sm", onclick: () => this.loadSave(s) }, "Load"),
          h("button", { class: "icon-btn", "aria-label": "Delete save", onclick: async () => { if (await confirmBox("Delete save?", s.name, "Delete", true)) { await store.del("saves", s.id); this.renderPanel(); } } }, "✕"))) : h("p", { class: "muted small" }, "No saves yet. The game also autosaves after every turn."),
        h("div", { class: "spacer" }),
        h("div", { class: "row" },
          h("button", { class: "btn sm", onclick: () => this.exportCampaign() }, "Export campaign"),
          h("button", { class: "btn sm", onclick: () => this.app.importCampaign() }, "Import campaign"),
          h("button", { class: "btn sm danger", onclick: () => this.resetCampaign() }, "Reset campaign")),
        h("p", { class: "dim small" }, `Campaign ID ${c.id.slice(0, 8)} · storage: ${store.isPersistent() ? "this browser (IndexedDB)" : "memory only — export to keep it"}`)]));
    });
    return box;
  }

  async loadSave(s) {
    if (!(await confirmBox("Load this save?", `Current progress since then will be replaced. Tip: save first, or branch.`, "Load"))) return;
    await store.put("undo", { id: `${this.c.id}:load:${Date.now()}`, campaignId: this.c.id, turn: this.c.turn, time: Date.now(), data: clone(this.c) });
    this.c = migrate(clone(s.data));
    await store.put("campaigns", this.c);
    this.renderAll(); toast(`Loaded: ${s.name}`);
  }

  async branch() {
    const name = await promptBox("Branch campaign", "Name for the new branch", `${this.c.title} (branch)`, "Create branch");
    if (!name) return;
    const b = clone(this.c);
    b.id = uid(); b.title = name; b.parentId = this.c.id; b.branchName = name; b.created = b.updated = Date.now();
    await store.put("campaigns", b);
    toast("Branch created. You're now playing the branch.");
    this.app.play(b);
  }

  async resetCampaign() {
    const saves = await store.byCampaign("saves", this.c.id);
    const start = saves.find((s) => s.kind === "start");
    if (!start) return toast("No starting point saved for this campaign.");
    if (!(await confirmBox("Reset campaign?", "Everything returns to the very beginning (your character as created). Other saves stay available.", "Reset", true))) return;
    this.c = migrate(clone(start.data));
    await store.put("campaigns", this.c);
    for (const u of await store.byCampaign("undo", this.c.id)) await store.del("undo", u.id);
    this.renderAll();
    if (!this.c.log.length) this.begin();
  }
}
