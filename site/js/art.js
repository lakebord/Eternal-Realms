// Hand-built artwork: icon set, genre emblems, animated landscape scenes and ember particles.
// Everything is SVG/canvas generated in code, so it is crisp at any size and needs no downloads.

const NS = "http://www.w3.org/2000/svg";

// ---------------------------------------------------------------- icons (24×24, stroke)
const ICONS = {
  play: "M7 4.5v15l12-7.5z",
  continue: "M5 4v16M9 4.5v15l11-7.5z",
  folder: "M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z",
  globe: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18",
  books: "M4 4h4v16H4zM10 4h4v16h-4zM15.5 5.2l3.9-1 3.6 15.5-3.9 1z",
  person: "M12 4a4 4 0 1 0 0 8a4 4 0 1 0 0-8M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7",
  gear: "M12 8.5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7M19.4 13.5l1.6 1.2-2 3.4-1.9-.7a7 7 0 0 1-2 1.2L14.8 21h-4l-.3-2.4a7 7 0 0 1-2-1.2l-1.9.7-2-3.4 1.6-1.2a7 7 0 0 1 0-2.3L4.6 10l2-3.4 1.9.7a7 7 0 0 1 2-1.2L10.8 3h4l.3 2.1a7 7 0 0 1 2 1.2l1.9-.7 2 3.4-1.6 1.2a7 7 0 0 1 0 2.3z",
  back: "M15 5l-7 7 7 7",
  close: "M6 6l12 12M18 6L6 18",
  save: "M5 3h11l4 4v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM8 3v5h7V3M7 21v-7h10v7",
  help: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7v.5M12 17.2v.3",
  panel: "M4 4h16v16H4zM14 4v16",
  menu: "M4 7h16M4 12h16M4 17h16",
  bag: "M6 8h12l1 12H5zM9 8V6.5a3 3 0 0 1 6 0V8",
  sparkle: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z",
  scroll: "M7 4h11a2 2 0 0 1 2 2v1h-4M7 4a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7M7 4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2M11 9h5M11 13h5",
  map: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14",
  people: "M9 5a3.5 3.5 0 1 0 0 7a3.5 3.5 0 1 0 0-7M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6M16 5.3a3.4 3.4 0 0 1 0 6.4M18 14.4c2 .8 3.5 2.8 3.5 5.6",
  heart: "M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.2 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z",
  banner: "M6 3v18M6 4h12l-3 4.5 3 4.5H6",
  clock: "M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M12 7v5l3.5 2",
  chat: "M4 5h16v11H9l-5 4z",
  download: "M12 4v11M7.5 10.5L12 15l4.5-4.5M5 20h14",
  upload: "M12 15V4M7.5 8.5L12 4l4.5 4.5M5 20h14",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  edit: "M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4",
  branch: "M6 3v12M6 15a3 3 0 1 0 0 6a3 3 0 1 0 0-6M18 3a3 3 0 1 0 0 6a3 3 0 1 0 0-6M18 9c0 5-12 3-12 6",
  plus: "M12 5v14M5 12h14",
  undo: "M9 7L4 12l5 5M4 12h11a5 5 0 0 1 0 10h-2",
  quill: "M20 4C11 5 7 11 5 20M20 4c-1 5-4 8-9 9M8 14l3 1",
  crown: "M4 18h16M4 18L3 7l5 4 4-6 4 6 5-4-1 11",
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4z",
};

export function icon(name, size = 20, cls = "") {
  const svg = document.createElementNS(NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", size); svg.setAttribute("height", size);
  svg.setAttribute("class", `ico ${cls}`);
  svg.setAttribute("aria-hidden", "true");
  const p = document.createElementNS(NS, "path");
  p.setAttribute("d", ICONS[name] || ICONS.sparkle);
  p.setAttribute("fill", name === "play" || name === "continue" ? "currentColor" : "none");
  p.setAttribute("stroke", "currentColor"); p.setAttribute("stroke-width", "1.7");
  p.setAttribute("stroke-linecap", "round"); p.setAttribute("stroke-linejoin", "round");
  svg.append(p);
  return svg;
}

// ---------------------------------------------------------------- genre emblems (64×64)
const EMBLEMS = {
  "classic-fantasy": `<path d="M32 6l4 6v30h-8V12z"/><path d="M20 42h24M32 42v10M28 52h8M26 58h12"/><path d="M14 28c6-8 14-8 18-2M50 28c-6-8-14-8-18-2" opacity=".5"/>`,
  "dark-fantasy": `<path d="M18 20c0-8 6-14 14-14s14 6 14 14c0 6-3 9-6 11v7H24v-7c-3-2-6-5-6-11z"/><circle cx="26" cy="20" r="3.5"/><circle cx="38" cy="20" r="3.5"/><path d="M28 38v6M32 38v6M36 38v6M10 54l12-6M54 54l-12-6M22 56h20"/>`,
  "isekai": `<circle cx="32" cy="32" r="22"/><path d="M32 10c12 6 12 38 0 44M32 10c-12 6-12 38 0 44" opacity=".6"/><path d="M32 22a10 10 0 1 1-10 10"/><path d="M32 28a4 4 0 1 1-4 4"/>`,
  "vrmmorpg": `<path d="M8 26c0-5 4-8 9-8h30c5 0 9 3 9 8v8c0 5-4 8-9 8h-6l-4-5h-10l-4 5h-6c-5 0-9-3-9-8z"/><path d="M16 30h12M36 30h12" opacity=".6"/><path d="M22 50l-4 6M42 50l4 6M32 6v8M24 10l3 5M40 10l-3 5"/>`,
  "modern": `<path d="M8 56h48M12 56V30h12v26M24 56V14h16v42M40 56V24h12v32"/><path d="M28 20h3M33 20h3M28 27h3M33 27h3M28 34h3M33 34h3M15 36h5M15 43h5M44 30h5M44 37h5" opacity=".7"/>`,
  "modern-awakening": `<ellipse cx="32" cy="30" rx="14" ry="22"/><ellipse cx="32" cy="30" rx="7" ry="14" opacity=".6"/><path d="M8 56h48M14 56V44M50 56V44M22 56v-6M42 56v-6"/>`,
  "cultivation": `<path d="M32 8c6 8 6 16 0 22-6-6-6-14 0-22z"/><path d="M32 30c-8-2-16 0-20 8 8 4 16 2 20-8zM32 30c8-2 16 0 20 8-8 4-16 2-20-8z"/><path d="M14 46c6 4 12 6 18 6s12-2 18-6M20 56h24"/>`,
  "zombie": `<circle cx="32" cy="32" r="6"/><path d="M32 26c-2-6 0-12 6-16M38 35c6 2 12 0 15-6M26 35c-6 3-9 9-8 15"/><path d="M38 10c4 4 4 10 0 14M53 29c-2 5-7 8-12 7M18 50c-3-4-1-10 3-13" opacity=".6"/>`,
  "medieval-survival": `<path d="M32 6l20 7v14c0 14-9 24-20 29C21 51 12 41 12 27V13z"/><path d="M32 6v50M12 27h40" opacity=".55"/>`,
  "cyberpunk": `<path d="M8 32c6-10 14-15 24-15s18 5 24 15c-6 10-14 15-24 15S14 42 8 32z"/><circle cx="32" cy="32" r="8"/><path d="M32 24v-14M40 32h16M32 40v16M8 32h16M44 20l6-6M20 44l-6 6" opacity=".55"/>`,
  "scifi": `<circle cx="32" cy="32" r="13"/><ellipse cx="32" cy="32" rx="27" ry="8" transform="rotate(-20 32 32)"/><circle cx="52" cy="12" r="2"/><circle cx="12" cy="52" r="1.5"/>`,
  "superhero": `<path d="M32 6l7 16 17 2-13 11 4 17-15-9-15 9 4-17L8 24l17-2z"/><path d="M24 31c4-3 12-3 16 0" opacity=".6"/>`,
  "kingdom": `<path d="M10 46l-2-28 12 10 12-18 12 18 12-10-2 28z"/><path d="M10 52h44"/><circle cx="32" cy="36" r="3"/><circle cx="20" cy="38" r="2"/><circle cx="44" cy="38" r="2"/>`,
  "academy": `<path d="M4 24l28-12 28 12-28 12z"/><path d="M16 30v12c4 5 10 7 16 7s12-2 16-7V30M56 26v16"/>`,
  "crime": `<rect x="14" y="10" width="26" height="40" rx="3"/><rect x="24" y="16" width="26" height="40" rx="3" transform="rotate(10 37 36)"/><path d="M33 33l4 5-4 5-4-5z"/>`,
  "horror": `<path d="M26 26h12v28H26z"/><path d="M32 26v-5"/><path d="M32 21c-3-4-2-8 0-12 2 4 3 8 0 12z"/><path d="M20 56h24M14 30c-4 4-4 10 0 14M50 30c4 4 4 10 0 14" opacity=".55"/>`,
  "historical": `<path d="M10 18l22-10 22 10zM12 22h40M12 54h40M8 58h48"/><path d="M17 26v24M27 26v24M37 26v24M47 26v24"/>`,
  "economic": `<path d="M8 56h48M8 56V8"/><path d="M12 46l12-12 9 7 18-21"/><path d="M44 20h7v7"/><path d="M16 56V50M26 56V44M36 56V46M46 56V36" opacity=".5"/>`,
  "post-apoc": `<circle cx="32" cy="32" r="5"/><path d="M32 26l-7-13a17 17 0 0 1 14 0zM37 35l14 2a17 17 0 0 1-7 12zM27 35l-7 14a17 17 0 0 1-7-12z"/><circle cx="32" cy="32" r="24" opacity=".45"/>`,
  "custom": `<path d="M32 6l4 12 12 4-12 4-4 12-4-12-12-4 12-4z"/><path d="M50 38l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM14 40l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5z"/>`,
};

export function emblem(genreId, size = 56, cls = "") {
  const span = document.createElement("span");
  span.className = `emblem ${cls}`;
  span.innerHTML = `<svg viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">${EMBLEMS[genreId] || EMBLEMS.custom}</svg>`;
  return span;
}

// Colour pairs for genre cards and scene palettes.
export const GENRE_COLORS = {
  "classic-fantasy": ["#c99a3d", "#3a2a12"], "dark-fantasy": ["#b03a3a", "#1d0a0c"], "isekai": ["#8f7ef0", "#1e1640"],
  "vrmmorpg": ["#41c3dc", "#0b2632"], "modern": ["#b8c4cf", "#1b2129"], "modern-awakening": ["#6f8cff", "#121a3d"],
  "cultivation": ["#d9bd76", "#1a2a22"], "zombie": ["#9da84a", "#1a1c0e"], "medieval-survival": ["#b98a52", "#24180e"],
  "cyberpunk": ["#ff3fa4", "#1a0b24"], "scifi": ["#69c8ff", "#0b1830"], "superhero": ["#f0c23c", "#3a1112"],
  "kingdom": ["#d6a74a", "#2a1a0c"], "academy": ["#8fc79a", "#132a1c"], "crime": ["#c8a46a", "#200c0e"],
  "horror": ["#9a9a92", "#0c0c0c"], "historical": ["#c9a46b", "#261c12"], "economic": ["#6fd19a", "#0e241a"],
  "post-apoc": ["#c9a24a", "#231a0b"], "custom": ["#e1b0ff", "#22132e"],
};

// ---------------------------------------------------------------- landscapes
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 100000) / 100000; };
}
function ridge(r, w, base, amp, steps, rough = 0.5) {
  let d = `M0 900 L0 ${base}`;
  let y = base;
  for (let i = 1; i <= steps; i++) {
    const x = (w / steps) * i;
    y = base - amp * (0.3 + r() * 0.7) * (i % 2 ? 1 : rough);
    d += ` L${x.toFixed(0)} ${y.toFixed(0)}`;
  }
  return d + ` L${w} 900 Z`;
}
function castle(x, ground, s, fill) {
  const t = (cx, top, wdt) => `<rect x="${cx - wdt / 2}" y="${top}" width="${wdt}" height="${ground - top}"/><path d="M${cx - wdt / 2 - 4} ${top} L${cx} ${top - wdt * 1.3} L${cx + wdt / 2 + 4} ${top} Z"/>`;
  return `<g fill="${fill}" transform="translate(${x} 0) scale(${s} 1) translate(${-x} 0)">
    <rect x="${x - 70}" y="${ground - 70}" width="140" height="70"/>
    ${t(x - 80, ground - 120, 28)}${t(x + 80, ground - 120, 28)}${t(x, ground - 175, 34)}${t(x - 35, ground - 110, 20)}${t(x + 38, ground - 128, 22)}
    <rect x="${x - 72}" y="${ground - 82}" width="144" height="12"/></g>`;
}
function city(r, x0, x1, ground, fill, windowColor, maxH = 260) {
  let g = `<g>`;
  let x = x0;
  while (x < x1) {
    const w = 26 + r() * 46, hgt = 60 + r() * maxH;
    g += `<rect x="${x.toFixed(0)}" y="${(ground - hgt).toFixed(0)}" width="${w.toFixed(0)}" height="${hgt.toFixed(0)}" fill="${fill}"/>`;
    if (r() > 0.6) g += `<rect x="${(x + w / 2 - 1).toFixed(0)}" y="${(ground - hgt - 30).toFixed(0)}" width="2" height="30" fill="${fill}"/>`;
    for (let wy = ground - hgt + 10; wy < ground - 10; wy += 14)
      for (let wx = x + 5; wx < x + w - 6; wx += 10)
        if (r() > 0.78) g += `<rect x="${wx.toFixed(0)}" y="${wy.toFixed(0)}" width="3" height="4" fill="${windowColor}" opacity="${(0.4 + r() * 0.6).toFixed(2)}"/>`;
    x += w + 2 + r() * 6;
  }
  return g + `</g>`;
}
function pagoda(x, ground, fill) {
  let g = `<g fill="${fill}">`;
  let w = 110, y = ground;
  for (let i = 0; i < 5; i++) {
    const hgt = 34 - i * 3;
    g += `<rect x="${x - w / 2 + 12}" y="${y - hgt}" width="${w - 24}" height="${hgt}"/><path d="M${x - w / 2 - 14} ${y - hgt + 4} Q${x} ${y - hgt - 22} ${x + w / 2 + 14} ${y - hgt + 4} L${x + w / 2 - 6} ${y - hgt - 6} L${x - w / 2 + 6} ${y - hgt - 6} Z"/>`;
    y -= hgt + 8; w -= 16;
  }
  return g + `<rect x="${x - 2}" y="${y - 40}" width="4" height="44"/></g>`;
}
function ruins(r, x0, x1, ground, fill) {
  let g = `<g fill="${fill}">`;
  let x = x0;
  while (x < x1) {
    const w = 30 + r() * 50, hgt = 50 + r() * 180;
    const bite = r() * w * 0.6;
    g += `<path d="M${x} ${ground} L${x} ${ground - hgt} L${x + bite} ${ground - hgt + 20 + r() * 30} L${x + w * 0.7} ${ground - hgt * (0.6 + r() * 0.3)} L${x + w} ${ground - hgt * (0.4 + r() * 0.4)} L${x + w} ${ground} Z"/>`;
    x += w + 10 + r() * 30;
  }
  return g + `</g>`;
}
function deadTrees(r, x0, x1, ground, fill) {
  let g = `<g stroke="${fill}" stroke-linecap="round" fill="none">`;
  for (let x = x0; x < x1; x += 70 + r() * 120) {
    const hgt = 90 + r() * 120;
    g += `<path stroke-width="7" d="M${x} ${ground} L${x + 4} ${ground - hgt}"/>`;
    for (let k = 0; k < 4; k++) {
      const by = ground - hgt * (0.45 + r() * 0.5), dir = r() > 0.5 ? 1 : -1;
      g += `<path stroke-width="3" d="M${x + 2} ${by} q${dir * 20} -10 ${dir * (30 + r() * 30)} -${20 + r() * 30}"/>`;
    }
  }
  return g + `</g>`;
}
function traveller(x, ground, fill) {
  return `<path fill="${fill}" d="M${x} ${ground} L${x + 4} ${ground - 40} Q${x + 2} ${ground - 58} ${x + 10} ${ground - 66} Q${x + 18} ${ground - 72} ${x + 24} ${ground - 64} Q${x + 30} ${ground - 56} ${x + 26} ${ground - 40} L${x + 34} ${ground} Z"/>
    <path stroke="${fill}" stroke-width="2.4" d="M${x + 36} ${ground} L${x + 30} ${ground - 70}"/>`;
}
function islands(r, fill, glow) {
  let g = "";
  for (const [x, y, s] of [[560, 150, 0.75], [1450, 170, 1], [1000, 420, 0.55]]) {
    g += `<g transform="translate(${x} ${y}) scale(${s})" fill="${fill}">
      <path d="M-60 0 Q0 -14 60 0 L30 18 L10 50 L-4 70 L-16 40 L-40 16 Z"/>
      <path d="M-30 -2 L-26 -40 L-18 -2 M10 -4 L16 -32 L22 -4" />
      <rect x="40" y="2" width="3" height="${60 + r() * 60}" fill="${glow}" opacity=".35"/></g>`;
  }
  return g;
}

const SCENES = {
  fantasy: { sky: ["#0d1022", "#2b2140", "#a5653a"], moon: "#f3dfa8", far: "#2a2440", mid: "#1a1729", near: "#0c0b14", glow: "#e7b765", feature: "castle" },
  dark: { sky: ["#07060a", "#1f0c12", "#5a1d1d"], moon: "#e6c9c0", far: "#1f1216", mid: "#140b0e", near: "#060406", glow: "#c24848", feature: "ruins" },
  isekai: { sky: ["#0b0d26", "#2a2260", "#c27aa8"], moon: "#e8e0ff", far: "#2a2560", mid: "#1a1740", near: "#0b0a1e", glow: "#b6a6ff", feature: "castle" },
  mmo: { sky: ["#051019", "#0d2c3d", "#2f8ea0"], moon: "#c9f6ff", far: "#123546", mid: "#0b2230", near: "#051018", glow: "#5fd0e6", feature: "castle" },
  modern: { sky: ["#0a0d12", "#1b2430", "#5d6b7d"], moon: "#e8eef5", far: "#1e2632", mid: "#141a22", near: "#090c10", glow: "#ffd28a", feature: "city" },
  awakening: { sky: ["#070a1c", "#1a2050", "#4b3ea0"], moon: "#dfe6ff", far: "#1b2350", mid: "#11163a", near: "#070920", glow: "#7f9bff", feature: "city" },
  cultivation: { sky: ["#0b1210", "#1c2c26", "#9c8a55"], moon: "#f5ecc8", far: "#20322b", mid: "#15221d", near: "#0a110e", glow: "#e2c37d", feature: "pagoda" },
  zombie: { sky: ["#0b0c08", "#20221a", "#6b6438"], moon: "#e6e2b8", far: "#23251b", mid: "#171811", near: "#0a0a07", glow: "#b5b05a", feature: "ruins" },
  wasteland: { sky: ["#0e0b07", "#2a1e10", "#9a6a2c"], moon: "#f2d9a0", far: "#2b2014", mid: "#1c150d", near: "#0d0a06", glow: "#e0a84a", feature: "ruins" },
  medieval: { sky: ["#0d0d12", "#272130", "#8d6a45"], moon: "#efdcb5", far: "#272230", mid: "#1a1620", near: "#0b0a0e", glow: "#d9a45a", feature: "castle" },
  historical: { sky: ["#0d0c10", "#2a2230", "#a07a4a"], moon: "#f0dcb0", far: "#2a2430", mid: "#1b1720", near: "#0c0a0e", glow: "#d9b06b", feature: "castle" },
  kingdom: { sky: ["#0d0c12", "#2b2236", "#b07a3a"], moon: "#f3dca0", far: "#2c2436", mid: "#1c1724", near: "#0c0a10", glow: "#e2ae55", feature: "castle" },
  cyber: { sky: ["#06040c", "#1d0b2c", "#7a1d6a"], moon: "#ffd1ef", far: "#1d1030", mid: "#120a20", near: "#07050c", glow: "#ff3fa4", feature: "city" },
  scifi: { sky: ["#03060f", "#0b1a33", "#21507a"], moon: "#cfe9ff", far: "#0f2038", mid: "#0a1628", near: "#040912", glow: "#7fd3ff", feature: "city" },
  hero: { sky: ["#0c0a10", "#251a2c", "#9c4a2c"], moon: "#ffe2a0", far: "#262036", mid: "#18142a", near: "#0a0810", glow: "#f0c23c", feature: "city" },
  academy: { sky: ["#0a0f10", "#1a2a2a", "#6f8a6a"], moon: "#eaf5e0", far: "#1d2c2a", mid: "#13201e", near: "#090f0e", glow: "#9ec7a4", feature: "castle" },
  crime: { sky: ["#08070a", "#1e1416", "#5e2a26"], moon: "#f0d8c0", far: "#1e1618", mid: "#140e10", near: "#080607", glow: "#e0a85a", feature: "city" },
  horror: { sky: ["#050505", "#141414", "#3a3a36"], moon: "#e8e8de", far: "#161616", mid: "#0e0e0e", near: "#050505", glow: "#a3a39a", feature: "trees" },
  economic: { sky: ["#070d0b", "#13261f", "#3b7a5c"], moon: "#e0f5ea", far: "#15281f", mid: "#0e1c16", near: "#060d0a", glow: "#6fd19a", feature: "city" },
  custom: { sky: ["#0c0814", "#2a1a40", "#a06ab0"], moon: "#f3e0ff", far: "#2a1d40", mid: "#1a122a", near: "#0b0712", glow: "#e1b0ff", feature: "castle" },
};

function moonSvg(cx, cy, r, P, id) {
  const c = (dx, dy, cr, o) => `<circle cx="${cx + dx * r}" cy="${cy + dy * r}" r="${cr * r}" fill="#000" opacity="${o}"/>`;
  return `<circle cx="${cx}" cy="${cy}" r="${r * 2.6}" fill="url(#${id}moon)"/>
  <g class="moon"><circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#${id}mb)" opacity=".95"/>
  ${c(-0.3, -0.2, 0.18, 0.07)}${c(0.28, 0.15, 0.24, 0.06)}${c(-0.1, 0.42, 0.12, 0.08)}${c(0.38, -0.38, 0.09, 0.07)}${c(-0.48, 0.18, 0.08, 0.06)}</g>`;
}

// A full landscape. variant "hero" = the title screen (many worlds at once), otherwise one theme.
// Painted backdrops (ForgeGUI), one per visual theme; "sm" is a small thumbnail for cards.
export const paintUrl = (theme, small = false) => `/img/bg/${theme}${small ? "-sm" : ""}.webp`;

export function scene(theme = "fantasy", { variant = "theme", seed = 7, stars = 90, moon = true, paint = false } = {}) {
  const P = SCENES[theme] || SCENES.fantasy;
  const r = rng(seed * 9973 + theme.length * 131);
  const W = 1600, G = 900;
  const id = `s${Math.floor(r() * 1e6)}`;
  let starDots = "";
  for (let i = 0; i < stars; i++) {
    const x = r() * W, y = r() * 520, rad = r() * 1.4 + 0.3;
    starDots += `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${rad.toFixed(2)}" class="star" style="animation-delay:${(r() * 5).toFixed(2)}s"/>`;
  }
  let features = "";
  const ground = 760;
  if (variant === "hero") {
    features += castle(340, ground - 40, 1, P.mid);
    features += city(r, 1020, 1480, ground - 30, P.mid, "#ffd28a", 240);
    features += pagoda(760, ground - 70, P.mid);
  } else {
    const f = P.feature;
    if (f === "castle") features += castle(1150, ground - 30, 1.1, P.mid);
    else if (f === "city") features += city(r, 700, 1600, ground - 20, P.mid, P.glow, 280);
    else if (f === "pagoda") features += pagoda(1180, ground - 40, P.mid);
    else if (f === "ruins") features += ruins(r, 800, 1600, ground - 20, P.mid);
    else if (f === "trees") features += deadTrees(r, 200, 1600, ground - 10, P.mid);
  }
  const portal = variant === "hero" ? `<g class="portal"><ellipse cx="1180" cy="300" rx="70" ry="110" fill="none" stroke="${P.glow}" stroke-width="3" opacity=".8"/><ellipse cx="1180" cy="300" rx="52" ry="88" fill="url(#${id}pg)" /></g>` : "";
  const isl = variant === "hero" ? islands(r, P.far, P.glow) : "";
  const svg = `<svg class="scene-svg" viewBox="0 0 ${W} ${G}" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
  <defs>
    <linearGradient id="${id}sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.sky[0]}"/><stop offset=".55" stop-color="${P.sky[1]}"/><stop offset="1" stop-color="${P.sky[2]}"/></linearGradient>
    <radialGradient id="${id}moon"><stop offset="0" stop-color="${P.moon}" stop-opacity=".55"/><stop offset="1" stop-color="${P.moon}" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}pg"><stop offset="0" stop-color="${P.glow}" stop-opacity=".55"/><stop offset="1" stop-color="${P.glow}" stop-opacity="0"/></radialGradient>
    <radialGradient id="${id}mb" cx=".38" cy=".35" r=".75"><stop offset="0" stop-color="#fffaf0"/><stop offset=".55" stop-color="${P.moon}"/><stop offset="1" stop-color="${P.moon}" stop-opacity=".75"/></radialGradient>
    <linearGradient id="${id}fog" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${P.sky[2]}" stop-opacity="0"/><stop offset="1" stop-color="${P.sky[2]}" stop-opacity=".35"/></linearGradient>
  </defs>
  <rect width="${W}" height="${G}" fill="url(#${id}sky)"/>
  <g fill="#fff">${starDots}</g>
  ${moon ? moonSvg(variant === "hero" ? 800 : 380, variant === "hero" ? 230 : 210, variant === "hero" ? 88 : 64, P, id) : ""}
  <ellipse cx="800" cy="640" rx="1100" ry="200" fill="${P.glow}" opacity=".10"/>
  ${portal}${isl}
  <path d="${ridge(r, W, 560, 160, 14, 0.55)}" fill="${P.far}" opacity=".9"/>
  <rect y="520" width="${W}" height="260" fill="url(#${id}fog)"/>
  <g class="layer-mid">${features}</g>
  <path d="${ridge(r, W, ground, 50, 22, 0.7)}" fill="${P.mid}"/>
  <path d="M0 ${G} L0 ${ground + 40} Q260 ${ground - 10} 520 ${ground + 20} L640 ${ground + 30} L640 ${G} Z" fill="${P.near}"/>
  ${variant === "hero" ? traveller(560, ground + 26, P.near) : ""}
  <path d="M0 ${G} L0 ${G - 60} Q800 ${G - 120} ${W} ${G - 50} L${W} ${G} Z" fill="${P.near}"/>
  </svg>`;
  const wrap = document.createElement("div");
  wrap.className = `scene-art theme-${theme}`;
  wrap.innerHTML = svg + `<div class="fog fog1"></div><div class="fog fog2"></div>`;
  if (paint) {
    // The painting covers the drawn scene once it loads; if it is missing, the drawn scene stays.
    const img = document.createElement("img");
    img.className = "paint"; img.alt = ""; img.decoding = "async";
    img.onload = () => img.classList.add("on");
    img.onerror = () => img.remove();
    img.src = paintUrl(theme);
    wrap.insertBefore(img, wrap.querySelector(".fog"));
  }
  return wrap;
}

// Rising embers on a canvas. Returns a stop() function.
export function embers(canvas, color = "#e7b765", count = 46) {
  const ctx = canvas.getContext("2d");
  if (!ctx || matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  let w = 0, hgt = 0, raf = 0, alive = true;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const resize = () => { w = canvas.clientWidth; hgt = canvas.clientHeight; canvas.width = w * dpr; canvas.height = hgt * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
  resize();
  const ps = Array.from({ length: count }, () => spawn(true));
  function spawn(initial) { return { x: Math.random() * w, y: initial ? Math.random() * hgt : hgt + 10, r: Math.random() * 1.8 + 0.4, vy: -(Math.random() * 0.35 + 0.12), vx: (Math.random() - 0.5) * 0.2, a: Math.random() * 0.6 + 0.2, ph: Math.random() * 6.28 }; }
  const tick = () => {
    if (!alive) return;
    ctx.clearRect(0, 0, w, hgt);
    for (const p of ps) {
      p.y += p.vy; p.ph += 0.02; p.x += p.vx + Math.sin(p.ph) * 0.15;
      if (p.y < -10) Object.assign(p, spawn(false));
      ctx.globalAlpha = p.a * (0.6 + 0.4 * Math.sin(p.ph * 2));
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 6.283); ctx.fill();
    }
    raf = requestAnimationFrame(tick);
  };
  window.addEventListener("resize", resize);
  tick();
  return () => { alive = false; cancelAnimationFrame(raf); window.removeEventListener("resize", resize); };
}

// Decorative gold corner flourishes for framed panels.
export function ornament() {
  const s = document.createElement("span");
  s.className = "ornament";
  s.innerHTML = `<svg viewBox="0 0 220 16" aria-hidden="true"><path d="M0 8h88M132 8h88" stroke="currentColor" stroke-width="1" opacity=".5"/><path d="M110 2l6 6-6 6-6-6z" fill="currentColor"/><path d="M96 8h6M118 8h6" stroke="currentColor" stroke-width="1.5"/><circle cx="90" cy="8" r="1.6" fill="currentColor"/><circle cx="130" cy="8" r="1.6" fill="currentColor"/></svg>`;
  return s;
}
