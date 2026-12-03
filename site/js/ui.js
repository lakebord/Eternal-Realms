// Small DOM helpers shared by all screens.

export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "html") el.innerHTML = v;
    else if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (k === "style" && typeof v === "object") for (const [sk, sv] of Object.entries(v)) { if (sk.startsWith("--")) el.style.setProperty(sk, String(sv)); else el.style[sk] = sv; }
    else if (k in el && typeof v !== "string") el[k] = v;
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    el.append(kid instanceof Node ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function inline(s) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, "$1<i>$2</i>")
    .replace(/(^|\s)_(?!\s)(.+?)_(?=\s|$|[.,!?;:])/g, "$1<i>$2</i>");
}

// Turns GM narration into HTML: paragraphs, NPC dialogue lines ( Name: "..." ), OOC notes.
export function renderNarration(text) {
  const out = [];
  const paras = String(text || "").replace(/\r/g, "").split(/\n{2,}|\n(?=[^\n]{1,60}:\s*["“])/);
  for (let p of paras) {
    p = p.trim();
    if (!p) continue;
    const m = /^([^\n:"“]{1,60}):\s*(["“][\s\S]*)$/.exec(p);
    if (m) {
      out.push(`<div class="dl"><span class="who">${esc(m[1].trim())}</span><span class="say">${inline(m[2]).replace(/\n/g, "<br>")}</span></div>`);
    } else if (/^\(GM\)/.test(p)) {
      out.push(`<p class="ooc">${inline(p).replace(/\n/g, "<br>")}</p>`);
    } else {
      out.push(`<p>${inline(p).replace(/\n/g, "<br>")}</p>`);
    }
  }
  return out.join("");
}

export function toast(msg, ms = 2600) {
  document.querySelectorAll(".toast").forEach((x) => x.remove());
  const t = h("div", { class: "toast", role: "status" }, msg);
  document.body.append(t);
  setTimeout(() => { t.classList.add("out"); setTimeout(() => t.remove(), 250); }, ms);
}

export function modal(build, { wide = false, cls = "" } = {}) {
  return new Promise((resolve) => {
    let closed = false;
    const close = (v) => {
      if (closed) return; closed = true;
      document.removeEventListener("keydown", onKey);
      back.classList.add("closing");
      setTimeout(() => back.remove(), 160);
      resolve(v);
    };
    const box = h("div", { class: `modal ${cls}`, role: "dialog", "aria-modal": "true", style: wide ? { maxWidth: "760px" } : null });
    const back = h("div", { class: "modal-back", onclick: (e) => { if (e.target === back) close(undefined); } }, box);
    const onKey = (e) => { if (e.key === "Escape") close(undefined); };
    document.addEventListener("keydown", onKey);
    box.append(...[].concat(build(close)));
    document.body.append(back);
    const f = box.querySelector("input, textarea, select, button.primary");
    f?.focus();
  });
}

export function confirmBox(title, body, okLabel = "Confirm", danger = false) {
  return modal((close) => [
    h("h3", {}, title), h("p", { class: "muted" }, body),
    h("div", { class: "row", style: { justifyContent: "flex-end" } },
      h("button", { class: "btn ghost", onclick: () => close(false) }, "Cancel"),
      h("button", { class: `btn ${danger ? "danger" : "primary"}`, onclick: () => close(true) }, okLabel)),
  ]);
}

export function promptBox(title, label, value = "", okLabel = "OK") {
  return modal((close) => {
    const inp = h("input", { type: "text", value });
    const ok = () => close(inp.value.trim());
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") ok(); });
    return [h("h3", {}, title), h("label", { class: "f" }, label, inp), h("div", { class: "spacer" }),
      h("div", { class: "row", style: { justifyContent: "flex-end" } },
        h("button", { class: "btn ghost", onclick: () => close(null) }, "Cancel"),
        h("button", { class: "btn primary", onclick: ok }, okLabel))];
  });
}

export function download(filename, text, type = "application/json") {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = h("a", { href: url, download: filename });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function pickFile(accept) {
  return new Promise((resolve) => {
    const inp = h("input", { type: "file", accept, style: { display: "none" } });
    inp.addEventListener("change", () => { resolve(inp.files[0] || null); inp.remove(); });
    document.body.append(inp); inp.click();
  });
}

export function readFileText(file) {
  return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(r.error); r.readAsText(file); });
}

// Shrinks an uploaded image to a small square portrait data URL.
export function imageToPortrait(file, size = 256) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const cv = document.createElement("canvas"); cv.width = cv.height = size;
      const s = Math.min(img.width, img.height);
      cv.getContext("2d").drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(img.src);
      resolve(cv.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => reject(new Error("Not an image"));
    img.src = URL.createObjectURL(file);
  });
}

export function bar(label, cur, max, cls = "") {
  const pct = max > 0 ? Math.max(0, Math.min(100, (cur / max) * 100)) : 0;
  return h("div", { class: `bar ${cls}` },
    h("div", { class: "lbl" }, h("span", {}, label), h("span", {}, `${fmtN(cur)}/${fmtN(max)}`)),
    h("div", { class: "track" }, h("div", { class: "fill", style: { width: `${pct}%` } })));
}
export const fmtN = (n) => (Number.isInteger(n) ? n.toLocaleString("en-US") : (Math.round(n * 100) / 100).toLocaleString("en-US"));
export const barClass = (k) => (/^(hp|health)$/i.test(k) ? "hp" : /^(mp|mana|qi|power)$/i.test(k) ? "mp" : /^(sp|stamina|energy)$/i.test(k) ? "sp" : "");

export function ago(ts) {
  const s = Math.floor((Date.now() - ts) / 1000);
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(ts).toLocaleDateString();
}

// ---------------------------------------------------------------- story rendering

// Splits older plain-text narration ( Name: "..." lines ) into narration/dialogue segments.
export function segmentsFromText(text) {
  const segs = [];
  const paras = String(text || "").replace(/\r/g, "").split(/\n{2,}|\n(?=[^\n]{1,60}:\s*["“])/);
  for (let p of paras) {
    p = p.trim();
    if (!p) continue;
    const m = /^([^\n:"“]{1,60}):\s*["“]([\s\S]*?)["”]?\s*$/.exec(p);
    if (m) segs.push({ type: "dialogue", speaker: m[1].trim(), text: m[2].trim() });
    else segs.push({ type: "narration", speaker: "", text: p });
  }
  return segs;
}

export function segmentsToText(segs) {
  return segs.map((s) => (s.type === "dialogue" ? `${s.speaker}: "${s.text}"` : s.text)).join("\n\n");
}

export function speakerHue(name) {
  let x = 0;
  for (const ch of String(name).toLowerCase()) x = (x * 31 + ch.charCodeAt(0)) >>> 0;
  return x % 360;
}
export function initials(name) {
  const w = String(name).replace(/^(the|a|an)\s+/i, "").split(/\s+/).filter(Boolean);
  return ((w[0]?.[0] || "?") + (w.length > 1 ? w[w.length - 1][0] : "")).toUpperCase();
}

const paraHTML = (t) => inline(t).replace(/\n/g, "<br>");

// Renders segments; consecutive lines from the same speaker share one speech block.
export function renderSegments(segs, { roleOf = () => "" } = {}) {
  const out = [];
  let i = 0;
  while (i < segs.length) {
    const s = segs[i];
    if (s.type !== "dialogue") {
      out.push(h("p", { class: "prose", html: paraHTML(s.text) }));
      i++; continue;
    }
    const lines = [s.text];
    let j = i + 1;
    while (j < segs.length && segs[j].type === "dialogue" && segs[j].speaker === s.speaker) lines.push(segs[j++].text);
    const hue = speakerHue(s.speaker);
    const role = roleOf(s.speaker);
    out.push(h("div", { class: "speech", style: { "--hue": hue } },
      h("div", { class: "avatar", "aria-hidden": "true" }, initials(s.speaker)),
      h("div", { class: "speech-body" },
        h("div", { class: "speaker" }, s.speaker, role ? h("span", { class: "role" }, role) : null),
        lines.map((l) => h("p", { class: "words", html: `“${paraHTML(l)}”` })))));
    i = j;
  }
  return out;
}
