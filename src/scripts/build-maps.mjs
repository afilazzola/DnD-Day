// Draws the two story maps as SVG, then renders them to public/maps/*.webp
// with Chrome so the site fonts are used. Run from src/:  node scripts/build-maps.mjs
// Set CHROME if Chrome is not in the default Windows location.
import sharp from 'sharp';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const W = 1200, H = 900;
const INK = '#3a2a1b', PAPER = '#e4d3ae', RED = '#9c2a1c', WATER = '#9fb4b1';

let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const jit = (n) => (rnd() - 0.5) * 2 * n;
const f = (n) => n.toFixed(1);

// Smooth line through points
function curve(p, closed = false) {
  const at = (i) => (closed ? p[(i + p.length) % p.length] : p[Math.max(0, Math.min(p.length - 1, i))]);
  let d = `M${f(p[0][0])} ${f(p[0][1])}`;
  for (let i = 0; i < (closed ? p.length : p.length - 1); i++) {
    const [a, b, c, e] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    d += `C${f(b[0] + (c[0] - a[0]) / 6)} ${f(b[1] + (c[1] - a[1]) / 6)} ${f(c[0] - (e[0] - b[0]) / 6)} ${f(c[1] - (e[1] - b[1]) / 6)} ${f(c[0])} ${f(c[1])}`;
  }
  return d + (closed ? 'Z' : '');
}
// Add small bumps between points so lines look hand drawn
function rough(p, amp, step = 22) {
  const out = [];
  for (let i = 0; i < p.length - 1; i++) {
    const n = Math.max(1, Math.round(Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, j = i || k ? amp : 0;
      out.push([p[i][0] + (p[i + 1][0] - p[i][0]) * t + jit(j), p[i][1] + (p[i + 1][1] - p[i][1]) * t + jit(j)]);
    }
  }
  return [...out, p.at(-1)];
}
const line = (d, w = 2, c = INK, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const shape = (d, fill, w = 2) => `<path d="${d}" fill="${fill}" stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"/>`;
const poly = (p, fill, w = 2) => shape('M' + p.map((q) => q.map(f).join(' ')).join('L') + 'Z', fill, w);

function mountain(x, y, s) {
  const px = x + jit(s * 0.08), top = y - s;
  const L = [[x - s * 0.72, y], [x - s * 0.42, y - s * 0.4 + jit(5)], [x - s * 0.2, y - s * 0.66 + jit(5)], [px, top]];
  const R = [[px, top], [x + s * 0.17, y - s * 0.7 + jit(5)], [x + s * 0.4, y - s * 0.38 + jit(5)], [x + s * 0.74, y]];
  const ridge = [[px, top], [px + s * 0.07, y - s * 0.7], [px - s * 0.05, y - s * 0.45], [px + s * 0.08, y - s * 0.2], [px + s * 0.02, y]];
  const pts = (a) => a.map((q) => q.map(f).join(' ')).join('L');
  let o = `<path d="M${pts(L)}L${pts(R.slice(1))}Z" fill="#d6c29a"/><path d="M${pts(R)}L${pts([...ridge].reverse())}Z" fill="#a78f69"/>`;
  for (let i = 1; i < 9; i++) {
    const t = i / 9;
    o += line(`M${f(px + s * 0.7 * t)} ${f(top + s * t * 0.98)}l${f(-s * 0.13 - jit(4))} ${f(s * 0.16 * (1 - t))}`, 1.4);
  }
  return { y, svg: o + line('M' + pts([...L, ...R.slice(1)]), 2.6) + line('M' + pts(ridge.slice(0, 4)), 1.5) };
}
function tree(x, y, s = 11) {
  const g = ['#8d9665', '#7f8a5b', '#98a06f'][Math.floor(rnd() * 3)];
  return { y, svg: line(`M${f(x)} ${f(y)}v${f(-s * 0.7)}`, 2) + `<ellipse cx="${f(x)}" cy="${f(y - s * 1.25)}" rx="${f(s * 0.72)}" ry="${f(s * 0.88)}" fill="${g}" stroke="${INK}" stroke-width="1.5"/>` };
}
function house(x, y, s, roof = '#a9593c') {
  const h = s * 0.6;
  return { y, svg: poly([[x, y], [x, y - h], [x + s, y - h], [x + s, y]], '#ddc99d', 1.4) + poly([[x - 2, y - h], [x + s * 0.25, y - h - s * 0.5], [x + s * 0.8, y - h - s * 0.5], [x + s + 2, y - h]], roof, 1.4) };
}
function tower(x, y, w, h, fill = '#cdbb95') {
  const c = w / 5;
  let top = `M${x} ${y}V${y - h}`;
  for (let i = 0; i < 5; i++) top += i % 2 ? `v${c}h${c}v${-c}` : `h${c}`;
  return shape(`${top}V${y}Z`, fill, 2) + line(`M${x + w / 2} ${y - h + c * 2.6}v${c * 1.4}`, 2.6);
}
const flame = (x, y, s = 1) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 0C-12-6-9-18-2-25C-2-17 4-18 4-30C13-20 14-6 0 0Z" fill="#cf5a24" stroke="${RED}" stroke-width="1.5"/>`;
function tent(x, y, s = 20) {
  return { y, svg: poly([[x - s, y], [x, y - s * 1.2], [x + s, y]], '#7a2b20', 1.8) + poly([[x - s * 0.28, y], [x, y - s * 1.1], [x + s * 0.28, y]], INK, 1) + line(`M${x} ${y - s * 1.2}v${-s * 0.7}`, 1.8) + `<path d="M${x} ${y - s * 1.9}l${s * 0.75} ${s * 0.22}l${-s * 0.75} ${s * 0.25}Z" fill="${RED}"/>` };
}
const label = (x, y, t, size = 36, o = {}) =>
  `<text x="${x}" y="${y}" font-family="Cinzel" font-weight="${o.weight ?? 700}" font-size="${size}" text-anchor="${o.anchor ?? 'middle'}" fill="${o.fill ?? INK}" stroke="${o.halo ?? PAPER}" stroke-width="${o.haloWidth ?? 9}" stroke-linejoin="round" paint-order="stroke" letter-spacing="${o.space ?? 0.5}" ${o.rotate ? `transform="rotate(${o.rotate} ${x} ${y})"` : ''}>${t}</text>`;
const marker = (x, y, n, fill = RED) =>
  `<circle cx="${x}" cy="${y}" r="25" fill="${fill}" stroke="${PAPER}" stroke-width="4"/><text x="${x}" y="${y + 11}" font-family="Cinzel" font-weight="700" font-size="32" text-anchor="middle" fill="#fff6e2">${n}</text>`;
const arrow = (pts, c, w, dash = '') => line(curve(pts), w, c, `marker-end="url(#head-${c.slice(1)})" ${dash && `stroke-dasharray="${dash}"`}`);
const byDepth = (items) => items.sort((a, b) => a.y - b.y).map((i) => i.svg).join('');

function compass(x, y, r) {
  let o = `<circle cx="${x}" cy="${y}" r="${r * 0.62}" fill="none" stroke="${INK}" stroke-width="2"/>`;
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4, R = i % 2 ? r * 0.55 : r, p = (ang, k) => [x + Math.sin(ang) * k, y - Math.cos(ang) * k];
    o += poly([p(a, R), p(a + 0.4, r * 0.2), [x, y]], INK, 1) + poly([p(a, R), p(a - 0.4, r * 0.2), [x, y]], PAPER, 1.4);
  }
  return o + label(x, y - r - 9, 'N', 30, { haloWidth: 0 });
}
const page = (body) => `<!doctype html><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Cinzel:wght@600;700&display=block" rel="stylesheet"><style>*{margin:0}body{overflow:hidden}</style>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>
<filter id="paper" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".006 .009" numOctaves="6" seed="4"/><feColorMatrix values="0 0 0 0 .42 0 0 0 0 .27 0 0 0 0 .1 1.5 0 0 0 -.52"/></filter>
<filter id="fibre" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 .2 0 0 0 0 .13 0 0 0 0 .05 0 0 0 1 -.42"/></filter>
<radialGradient id="edge" cx=".5" cy=".5" r=".72"><stop offset=".62" stop-color="#6b4722" stop-opacity="0"/><stop offset="1" stop-color="#5a3817" stop-opacity=".5"/></radialGradient>
${[RED, INK, '#2f4b66'].map((c) => `<marker id="head-${c.slice(1)}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10L2.5 5Z" fill="${c}"/></marker>`).join('')}
</defs><rect width="${W}" height="${H}" fill="${PAPER}"/>${body}<rect x="9" y="9" width="${W - 18}" height="${H - 18}" fill="none" stroke="${PAPER}" stroke-width="40"/>
<rect width="${W}" height="${H}" filter="url(#paper)" opacity=".5" style="mix-blend-mode:multiply"/><rect width="${W}" height="${H}" filter="url(#fibre)" opacity=".3"/><rect width="${W}" height="${H}" fill="url(#edge)"/>
<rect x="18" y="18" width="${W - 36}" height="${H - 36}" fill="none" stroke="${INK}" stroke-width="5"/><rect x="29" y="29" width="${W - 58}" height="${H - 58}" fill="none" stroke="${INK}" stroke-width="1.5"/></svg>`;

function ripples(d, land) {
  return [[46, 0.16], [30, 0.22], [15, 0.32]].map(([w, a]) => line(d, w, '#55706f', `opacity="${a}"`) + line(d, w - 3, WATER)).join('') + (land ?? '');
}

function region() {
  seed = 42;
  const coast = curve(rough([[330, -20], [300, 90], [345, 190], [280, 290], [250, 370], [285, 470], [235, 560], [270, 650], [215, 760], [250, 920]], 9));
  const lakePts = [[800, 520], [835, 465], [915, 440], [1005, 455], [1075, 500], [1080, 560], [1010, 605], [920, 598], [845, 580], [800, 520]];
  const lake = curve(rough(lakePts, 5).slice(0, -1), true);
  let o = `<rect width="${W}" height="${H}" fill="${WATER}"/>` + ripples(coast) + `<path d="${coast}L1300 920V-20Z" fill="${PAPER}"/>` + line(coast, 3);
  // Rivers and the lake
  o += [[[985, 250], [960, 320], [990, 380], [955, 445]], [[800, 530], [700, 575], [600, 640], [480, 640], [370, 690], [232, 700]]]
    .map((r) => { const d = curve(rough(r, 6, 40)); return line(d, 9) + line(d, 5, WATER); }).join('');
  o += line('M246 700L214 704', 6, WATER);
  o += `<clipPath id="lake"><path d="${lake}"/></clipPath><path d="${lake}" fill="${WATER}"/><g clip-path="url(#lake)">${ripples(lake)}</g>` + line(lake, 3);
  // Lake road
  o += line(curve(rough([[380, 440], [500, 455], [620, 470], [720, 500], [795, 505]], 4, 50)), 4, '#8a6d45', 'stroke-dasharray="2 9"');
  const things = [];
  for (let i = 0; i < 15; i++) things.push(mountain(425 + i * 52 + jit(12), 170 + jit(16), 76 + jit(14)));
  for (let i = 0; i < 12; i++) if (i < 1 || i > 3) things.push(mountain(420 + i * 64 + jit(12), 238 + jit(12), 88 + jit(16)));
  for (let i = 0; i < 10; i++) things.push(mountain(690 + i * 50 + jit(10), 808 + jit(12), 66 + jit(12)));
  for (let i = 0; i < 80; i++) { const x = 940 + jit(170), y = 350 + jit(42); if (Math.abs(x - 965) > 24) things.push(tree(x, y)); }
  for (let i = 0; i < 60; i++) things.push(tree(410 + jit(110), 585 + jit(32)));
  for (const [x, y] of [[585, 540], [615, 552], [815, 405], [845, 416]]) things.push(house(x, y, 24));
  for (const [x, y] of [[715, 672], [765, 688], [815, 667], [865, 688], [740, 718], [795, 726], [848, 722]]) things.push(tent(x, y));
  o += byDepth(things) + flame(602, 528, 0.9) + flame(632, 540, 0.7) + flame(832, 392, 0.9) + flame(860, 404, 0.6);
  // Athkatla
  const city = [];
  for (let r = 0; r < 5; r++) for (let i = 0; i < 6; i++) city.push(house(278 + i * 21 + jit(5) + (r % 2) * 8, 402 + r * 17 + jit(3), 19));
  o += `<path d="M318 392a28 30 0 0 1 56 0Z" fill="#c79a3f" stroke="${INK}" stroke-width="2"/>` + line('M346 362v-16', 2.5) + byDepth(city);
  o += shape('M268 492V466H420V492Z', '#cdbb95') + line('M268 466H420', 6, INK, 'stroke-dasharray="7 6"') + [262, 332, 404].map((x) => tower(x, 498, 22, 46)).join('');
  // Alandor Keep
  o += shape('M438 300V268H560V300Z', '#cdbb95') + line('M438 268H560', 7, INK, 'stroke-dasharray="8 7"') + tower(424, 304, 26, 50);
  o += tower(562, 262, 34, 96, '#c2b08b') + tower(628, 262, 34, 96, '#c2b08b') + tower(588, 262, 48, 72) + shape('M556 302V246H668V302Z', '#cdbb95') + line('M556 246H668', 7, INK, 'stroke-dasharray="8 7"') + tower(542, 308, 28, 78) + tower(654, 308, 28, 78) + shape('M599 302V284a13 14 0 0 1 26 0V302Z', INK, 1);
  o += line('M579 166v-26', 2.5) + `<path d="M579 140l26 8l-26 9Z" fill="#2f4b66"/>` + line('M645 166v-26', 2.5) + `<path d="M645 140l26 8l-26 9Z" fill="#2f4b66"/>`;
  // Movements
  o += arrow([[425, 425], [520, 420], [600, 440], [652, 474]], '#2f4b66', 7, '16 13');
  o += arrow([[705, 462], [740, 405], [738, 350], [698, 312]], '#2f4b66', 7, '16 13');
  o += arrow([[800, 625], [775, 585], [732, 545]], RED, 10) + arrow([[712, 632], [682, 600], [672, 556]], RED, 10);
  o += compass(130, 165, 62);
  o += label(345, 540, 'Athkatla', 44) + label(545, 368, 'Alandor Keep', 38) + label(942, 532, 'Lake Esmel', 36, { halo: WATER }) + label(560, 704, 'Alandor River', 30, { weight: 600 }) + label(860, 288, 'Cloud Peaks', 34, { weight: 600 }) + label(935, 852, 'Small Teeth', 34, { weight: 600 });
  o += label(1025, 668, 'Blackmantle’s', 32, { fill: RED }) + label(1025, 702, 'army', 32, { fill: RED });
  o += label(128, 560, 'Sea of', 34, { halo: WATER, weight: 600 }) + label(128, 598, 'Swords', 34, { halo: WATER, weight: 600 });
  o += marker(486, 418, 1) + marker(690, 505, 2) + marker(742, 384, 3);
  // Title
  o += `<rect x="60" y="742" width="560" height="104" fill="${PAPER}" stroke="${INK}" stroke-width="3"/><rect x="67" y="749" width="546" height="90" fill="none" stroke="${INK}" stroke-width="1.2"/>` + label(340, 793, 'The Lands of Amn', 42, { haloWidth: 0 }) + label(340, 827, 'One year after the fall of the cathedral', 21, { haloWidth: 0, weight: 600, space: 0 });
  return page(o);
}

function fortress() {
  seed = 77;
  const STONE = '#bfae8b', FLOOR = '#d9c8a2', COL = { pass: '#2f5673', wall: '#6d5530', east: '#a4501c', west: '#5a468a' };
  // Thick wall seen from above, with battlements along both edges
  const wall = (d, w = 26) => line(d, w + 5, INK, 'stroke-linecap="butt"') + line(d, w, STONE) + line(d, w - 5, INK, 'stroke-dasharray="7 9" opacity=".55" style="stroke-linecap:butt"') + line(d, w - 12, STONE);
  const round = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${STONE}" stroke="${INK}" stroke-width="3"/><circle cx="${x}" cy="${y}" r="${r - 6}" fill="none" stroke="${INK}" stroke-width="5" stroke-dasharray="7 7" opacity=".6"/><circle cx="${x}" cy="${y}" r="${r - 12}" fill="${FLOOR}" stroke="${INK}" stroke-width="1.5"/>`;
  // Solid label: where a table starts. Outlined label: its inner section for Act III.
  const tag = (x, y, w, text, c, inner = false) => {
    const rows = text.split('|'), size = inner ? 29 : 36, gap = inner ? 30 : 38, h = rows.length * gap + 22;
    return `<rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="4" fill="${inner ? '#f0e4c6' : c}" stroke="${inner ? c : PAPER}" stroke-width="4"/>` +
      rows.map((t, i) => `<text x="${x}" y="${y + size * 0.35 + (i - (rows.length - 1) / 2) * gap}" font-family="Cinzel" font-weight="700" font-size="${size}" text-anchor="middle" fill="${inner ? c : '#fff6e2'}">${t}</text>`).join('');
  };
  // Left to right: the pass, the wall with its courtyard, then the keep
  let o = shape('M300 610L330 300H700V610Z', FLOOR, 0);
  const m = [];
  for (let r = 0; r < 4; r++) for (let i = 0; i < 17; i++) {
    const x = 40 + i * 71 + (r % 2) * 32 + jit(10);
    if (Math.abs(x - 168) > 92) m.push(mountain(x, 100 + r * 60 + jit(8), 82 + jit(12)));
  }
  for (const y of [350, 420, 490, 560, 630]) m.push(mountain(52 + jit(8), y, 74 + jit(8)), mountain(1172 + jit(6), y, 74 + jit(8)));
  for (const [x, y] of [[285, 350], [282, 425], [288, 500], [282, 570], [290, 640]]) m.push(mountain(x, y, 80 + jit(6)));
  o += byDepth(m);
  // The pass
  const road = curve(rough([[158, 920], [168, 780], [150, 660], [186, 540], [146, 420], [186, 300], [150, 190], [188, 90], [162, -10]], 3, 40));
  o += line(road, 32, INK) + line(road, 27, '#cdb581') + line(road, 2, INK, 'stroke-dasharray="3 12" opacity=".6"');
  // Tunnels from the pass into the courtyard
  o += line(curve([[186, 300], [250, 330], [320, 318], [385, 352]]), 13, INK, 'opacity=".85"') + line(curve([[186, 300], [250, 330], [320, 318], [385, 352]]), 6, '#cdb581', 'stroke-dasharray="1 12"');
  o += shape('M368 374V352a18 20 0 0 1 36 0V374Z', INK, 2);
  // Courtyard
  o += byDepth([[395, 480], [432, 494], [402, 522], [575, 474], [612, 490], [580, 516], [500, 520]].map(([x, y]) => house(x, y, 30)));
  // The wall
  o += wall('M318 575Q510 640 712 600', 32) + round(322, 576, 36) + round(690, 604, 30);
  // Keep: outer defences in front, inner halls behind, one gate between the two sides
  o += shape('M715 300H1095V640H715Z', '#d2bf97') + shape('M715 300H1095V455H715Z', '#c4ae82') + shape('M872 455H938V640H872Z', '#c7b288');
  o += line('M778 300v28M778 428v27M1032 300v28M1032 428v27', 5);
  o += wall('M715 455H1095M872 455V640M938 455V640', 16) + wall('M715 300H1095V640H938M872 640H715V300', 24);
  o += [[715, 300], [1095, 300], [1095, 640], [715, 640]].map(([x, y]) => round(x, y, 34)).join('') + round(872, 640, 28) + round(938, 640, 28) + round(905, 385, 46) + round(905, 385, 26);
  // Gate and the ramp down to the plain
  const ramp = curve([[905, 668], [900, 710], [850, 738], [780, 742], [752, 790], [762, 920]]);
  o += line(ramp, 36, INK) + line(ramp, 30, '#cdb581') + line(ramp, 2, INK, 'stroke-dasharray="3 12" opacity=".6"');
  o += line('M886 652h38', 15, INK) + line('M886 652h38', 8, '#8a5a2c', 'stroke-dasharray="5 4"');
  // The army on the plain
  [[232, 752], [390, 766], [560, 752], [806, 790], [940, 764]].forEach(([x, y]) => {
    for (let r = 0; r < 3; r++) for (let i = 0; i < 8; i++) o += `<rect x="${f(x + i * 13 + jit(1.5))}" y="${f(y + r * 14 + jit(1.5))}" width="8" height="9" fill="${RED}" stroke="${INK}" stroke-width="1"/>`;
    o += line(`M${x + 50} ${y}v-30`, 2.5) + `<path d="M${x + 50} ${y - 30}l28 9l-28 10Z" fill="${RED}"/>`;
  });
  o += [[[415, 716], [408, 670]], [[545, 716], [540, 680]], [[655, 712], [648, 668]], [[990, 730], [990, 688]], [[212, 730], [184, 690]]].map((p) => arrow(p, RED, 10)).join('');
  o += tag(167, 470, 232, 'Mountain|Pass', COL.pass) + tag(510, 612, 206, 'The Wall', COL.wall) + tag(790, 552, 118, 'West|Keep', COL.west) + tag(1016, 552, 118, 'East|Keep', COL.east);
  o += tag(280, 262, 150, 'Tunnels', COL.pass, true) + tag(520, 410, 196, 'Courtyard', COL.wall, true) + tag(788, 378, 116, 'West|Halls', COL.west, true) + tag(1022, 378, 116, 'East|Halls', COL.east, true);
  o += label(905, 594, 'Gate', 25, { haloWidth: 7 }) + label(470, 852, 'Blackmantle’s army', 40, { fill: RED });
  o += compass(1122, 775, 34);
  return page(o);
}

fs.mkdirSync('public/maps', { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'maps-'));
for (const [name, html] of Object.entries({ amn: region(), 'alandor-keep': fortress() })) {
  const src = path.join(tmp, `${name}.html`), png = path.join(tmp, `${name}.png`);
  fs.writeFileSync(src, html);
  execFileSync(CHROME, ['--headless=new', '--hide-scrollbars', '--force-device-scale-factor=2', `--window-size=${W},${H}`, '--virtual-time-budget=8000', `--user-data-dir=${path.join(tmp, 'profile')}`, `--screenshot=${png}`, pathToFileURL(src).href], { stdio: 'ignore' });
  await sharp(png).extract({ left: 0, top: 0, width: W * 2, height: H * 2 }).resize(1800).webp({ quality: 80 }).toFile(`public/maps/${name}.webp`);
}
fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
