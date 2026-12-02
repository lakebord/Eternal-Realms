// Client side of the AI Game Master: talks to /api/gm, streams the narration as it is
// written, then parses and validates the structured result.

export class GMError extends Error {
  constructor(message, code = "error", retryable = true) { super(message); this.code = code; this.retryable = retryable; }
}

let statusCache = null;
export async function serverStatus(force = false) {
  if (statusCache && !force) return statusCache;
  try {
    const r = await fetch("/api/status", { cache: "no-store" });
    if (!r.ok) throw new Error(String(r.status));
    statusCache = { reachable: true, ...(await r.json()) };
  } catch {
    statusCache = { reachable: false, server_key: false, user_keys_allowed: false, access_code_required: false };
  }
  return statusCache;
}

export function aiAvailable(status, settings) {
  if (!status.reachable) return false;
  return status.server_key || (status.user_keys_allowed && !!settings.userKey);
}

// Pulls the (possibly unfinished) value of "narration" out of a partial JSON document.
export function partialNarration(raw) {
  const m = /"narration"\s*:\s*"/.exec(raw);
  if (!m) return "";
  let i = m.index + m[0].length, out = "";
  while (i < raw.length) {
    const ch = raw[i];
    if (ch === '"') break;
    if (ch === "\\") {
      const n = raw[i + 1];
      if (n === undefined) break;
      if (n === "u") {
        const hex = raw.slice(i + 2, i + 6);
        if (hex.length < 4) break;
        out += String.fromCharCode(parseInt(hex, 16)); i += 6; continue;
      }
      out += { n: "\n", t: "\t", r: "", b: "", f: "", '"': '"', "\\": "\\", "/": "/" }[n] ?? n;
      i += 2; continue;
    }
    out += ch; i++;
  }
  return out;
}

export async function callGM({ mode, context, input = "", settings, onText, signal }) {
  const headers = { "content-type": "application/json" };
  if (settings.userKey) headers["x-user-key"] = settings.userKey;
  if (settings.accessCode) headers["x-access-code"] = settings.accessCode;

  let res;
  try {
    res = await fetch("/api/gm", {
      method: "POST", headers, signal,
      body: JSON.stringify({ mode, context, input, model: settings.model, effort: settings.effort }),
    });
  } catch (e) {
    if (e.name === "AbortError") throw new GMError("Cancelled.", "aborted", true);
    throw new GMError("Couldn't reach the game server. Check your connection and try again.", "network", true);
  }
  if (!res.ok && !(res.headers.get("content-type") || "").includes("ndjson")) {
    let msg = `Server error (${res.status}).`, code = "http";
    try { const j = await res.json(); msg = j.error || msg; code = j.code || code; } catch {}
    throw new GMError(msg, code, !["not_configured", "access_code", "auth"].includes(code));
  }

  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "", raw = "", final = null;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
        if (!line) continue;
        let evt; try { evt = JSON.parse(line); } catch { continue; }
        if (evt.t) { raw += evt.t; onText?.(raw); }
        else if (evt.error) throw new GMError(evt.error, evt.code || "upstream", evt.code !== "auth");
        else if (evt.done) final = evt;
      }
    }
  } catch (e) {
    if (e instanceof GMError) throw e;
    if (e.name === "AbortError") throw new GMError("Cancelled.", "aborted", true);
    throw new GMError("The connection dropped mid-reply. Your turn was not applied; try again.", "interrupted", true);
  }
  if (!final) throw new GMError("The reply was cut off before it finished. Your turn was not applied; try again.", "interrupted", true);
  if (final.stop === "max_tokens") throw new GMError("The Game Master's reply was too long and got cut off. Try again.", "max_tokens", true);
  let data;
  try { data = JSON.parse(final.text); } catch { throw new GMError("The Game Master sent a reply the game couldn't read. Try again.", "invalid", true); }
  return { data, usage: final.usage, model: final.model };
}

// Closes an unfinished JSON document (open strings, arrays, objects) so it can be parsed
// while it is still streaming. Returns null if nothing usable yet.
export function partialJSON(raw) {
  const stack = [];
  let inStr = false, esc = false, lastSafe = -1;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === "\\") esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === "{" || ch === "[") stack.push(ch);
    else if (ch === "}" || ch === "]") { stack.pop(); lastSafe = i; }
    else if (ch === ",") lastSafe = i - 1;
  }
  let text = raw;
  if (inStr) {
    if (esc) text = text.slice(0, -1);
    text = text.replace(/\\u[0-9a-fA-F]{0,3}$/, "");
    text += '"';
  }
  const attempt = (t, st) => {
    let out = t.replace(/[,:]\s*$/, "");
    for (let i = st.length - 1; i >= 0; i--) out += st[i] === "{" ? "}" : "]";
    try { return JSON.parse(out); } catch { return undefined; }
  };
  let v = attempt(text, stack);
  if (v !== undefined) return v;
  // Fall back to the last complete value.
  if (lastSafe >= 0) {
    const cut = raw.slice(0, lastSafe + 1);
    const st2 = [];
    let s2 = false, e2 = false;
    for (const ch of cut) {
      if (s2) { if (e2) e2 = false; else if (ch === "\\") e2 = true; else if (ch === '"') s2 = false; continue; }
      if (ch === '"') s2 = true; else if (ch === "{" || ch === "[") st2.push(ch); else if (ch === "}" || ch === "]") st2.pop();
    }
    v = attempt(cut, st2);
    if (v !== undefined) return v;
  }
  return null;
}

export function normalizeSegments(d) {
  const segs = Array.isArray(d?.segments) ? d.segments : [];
  return segs.filter((x) => x && typeof x.text === "string" && x.text.trim())
    .map((x) => ({ type: x.type === "dialogue" && x.speaker ? "dialogue" : "narration", speaker: x.type === "dialogue" ? String(x.speaker || "").trim() : "", text: x.text.trim().replace(/^["“]|["”]$/g, "") }));
}

// Defensive normalisation of a Game Master result (structured outputs should already match).
export function normalizeTurn(d) {
  const arr = (x) => (Array.isArray(x) ? x : []);
  return {
    beats: typeof d?.beats === "string" ? d.beats : "",
    present: arr(d?.present).filter((p) => p && typeof p.name === "string").slice(0, 30)
      .map((p) => ({ name: p.name, label: String(p.label || p.name), voice: String(p.voice || "") })),
    ooc_reply: typeof d?.ooc_reply === "string" ? d.ooc_reply : "",
    segments: Array.isArray(d?.segments) ? normalizeSegments(d) : null,
    system_notices: arr(d?.system_notices).filter((s) => typeof s === "string").slice(0, 20),
    show_stats: !!d?.show_stats,
    combat: {
      active: !!d?.combat?.active,
      round: Number(d?.combat?.round) || 0,
      enemies: arr(d?.combat?.enemies).filter((e) => e && typeof e.name === "string").slice(0, 30)
        .map((e) => ({ name: e.name, condition: String(e.condition || ""), hp_pct: Number.isFinite(e.hp_pct) ? e.hp_pct : -1 })),
    },
    ops: arr(d?.ops).slice(0, 120),
    memory_note: typeof d?.memory_note === "string" ? d.memory_note : "",
    awaiting: typeof d?.awaiting === "string" ? d.awaiting : "",
  };
}
