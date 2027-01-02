// Draws the ink pictures on the lore page as SVG and renders them to
// public/lore/*.webp with Chrome. They share the parchment look of the maps.
// Run from src/:  node scripts/build-lore.mjs [scene ...]
// Set CHROME if Chrome is not in the default Windows location.
// To use your own picture instead, replace the .webp file and don't re-run that scene.
import sharp from 'sharp';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const W = 1200, H = 900;
const INK = '#33251a', MID = '#a68c63', PALE = '#cdb98e', PAPER = '#e4d3ae', RED = '#9c2a1c';

let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const jit = (n) => (rnd() - 0.5) * 2 * n;
const f = (n) => n.toFixed(1);
const range = (n, fn) => Array.from({ length: n }, (_, i) => fn(i)).join('');
const fill = (d, c = INK, extra = '') => `<path d="${d}" fill="${c}" ${extra}/>`;
const line = (d, w = 4, c = INK, extra = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const pts = (p) => 'M' + p.map((q) => q.map(f).join(' ')).join('L');
const disc = (x, y, r, c = PALE) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const at = (x, y, s, body, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">${body}</g>`;

// Outline through the given points with a slightly uneven, hand-cut edge
function jag(p, rough, depth = 4) {
  for (let k = 0; k < depth; k++, rough *= 0.5) p = p.flatMap((a, i) => (p[i + 1] ? [a, [(a[0] + p[i + 1][0]) / 2 + jit(rough * 0.3), (a[1] + p[i + 1][1]) / 2 + jit(rough)]] : [a]));
  return p;
}
const land = (p, rough, c) => fill(`${pts(jag(p, rough))}L1260 960H-60Z`, c);
function peak(x, y, w, h, c = PALE, shade = MID) {
  const L = jag([[x - w, y], [x - w * 0.42, y - h * 0.5], [x, y - h]], h * 0.06), R = jag([[x, y - h], [x + w * 0.42, y - h * 0.54], [x + w, y]], h * 0.06);
  const ridge = jag([[x + w * 0.1, y], [x - w * 0.06, y - h * 0.36], [x + w * 0.1, y - h * 0.66], [x, y - h]], h * 0.06);
  return fill(`${pts([...L, ...R.slice(1)])}Z`, c) + fill(`${pts([...R, ...ridge])}Z`, shade);
}
const waves = (rows) => rows.map(([y, w, c]) => range(9, () => { const x = 60 + rnd() * 1040; return line(`M${f(x)} ${f(y + jit(12))}q${w / 4} ${-w / 9} ${w / 2} 0t${w / 2} 0`, 3.5, c); })).join('');
const flag = (x, y, h, c = RED, d = 1) => line(`M${x} ${y}V${y - h}`, Math.max(2.5, h / 28)) + fill(`M${x} ${y - h}l${d * h * 0.42} ${h * 0.12}l${-d * h * 0.42} ${h * 0.14}Z`, c);
const flame = 'M0 0C-44-14-46-58-20-90C-22-68-8-62-4-74C4-100-8-116-2-142C26-118 26-92 24-78C32-82 34-92 34-100C56-62 46-14 0 0Z';
function crenel(x, y, w, h, c = INK, teeth = 7) {
  const t = w / teeth;
  return fill(`M${x} ${y}V${y - h}` + range(teeth, (i) => (i % 2 ? `v${f(t * 0.8)}h${f(t)}v${f(-t * 0.8)}` : `h${f(t)}`)) + `V${y}Z`, c);
}
const tower = (x, y, w, h, c = INK) => crenel(x - w * 0.12, y - h + w * 0.5, w * 1.24, w * 0.5, c, 7) + `<rect x="${x}" y="${y - h + w * 0.4}" width="${w}" height="${h - w * 0.4}" fill="${c}"/><rect x="${x + w * 0.43}" y="${y - h + w * 0.95}" width="${w * 0.14}" height="${w * 0.4}" rx="${w * 0.07}" fill="${PAPER}"/>`;
// Rows of spears with a few heads below them: an army with very little drawing
const host = (y, gap, len, c = INK) => range(Math.ceil(W / gap) + 1, (i) => { const x = i * gap + jit(gap * 0.25), t = y + jit(len * 0.1), k = len / 5; return line(`M${f(x + k)} ${f(t + len)}l${f(jit(5))} ${f(-len * 1.5)}`, len / 26, c) + fill(`M${f(x - k * 1.4)} ${f(t + len * 2.6)}V${f(t + k * 2)}q0 ${f(-k * 1.4)} ${f(k * 0.8)} ${f(-k * 1.6)}q${f(-k * 0.5)} ${f(-k * 1.8)} ${f(k * 0.6)} ${f(-k * 2.2)}q${f(k * 1.1)} ${f(k * 0.4)} ${f(k * 0.6)} ${f(k * 2.2)}q${f(k * 0.8)} ${f(k * 0.2)} ${f(k * 0.8)} ${f(k * 1.6)}V${f(t + len * 2.6)}Z`, c); });

const people = {
  ranger: 'M-9-93a11 13 0 0 1 20 4l-3 10C22-68 21-40 27 0H-26C-22-40-24-68-8-79Z',
  knight: 'M-11-92a11 12 0 0 1 22 0v12L20-72L21-36L14-34L12 0H2L0-32L-2 0H-13L-14-34L-22-38V-70L-11-80Z',
  mage: 'M-22-92L-8-97L4-132L11-97L22-90L10-87L9-79C22-70 20-40 26 0H-25C-21-40-22-68-8-79L-9-88Z',
  dwarf: 'M-14-70a14 15 0 0 1 28 0v9C30-52 28-30 32 0H-31C-28-30-30-52-14-61Z',
};
const gear = {
  ranger: line('M34-116C60-84 58-44 32-14', 4) + line('M34-116L32-14', 1.5) + line('M10-66L46-66', 7),
  knight: fill('M-42-72H-14V-44Q-16-30-28-24Q-40-30-42-44Z') + line('M24-40L40-116', 4.5) + line('M17-68L27-46', 8),
  mage: line('M34 0V-126', 4.5) + `<circle cx="34" cy="-136" r="8" fill="${RED}"/>` + line('M12-68L33-60', 7),
  dwarf: line('M36 0V-92', 5) + fill('M36-84L14-100Q2-78 14-56L36-72L58-56Q70-78 58-100Z'),
};
const person = (x, y, s, k) => at(x, y, s, fill(people[k]) + gear[k]);

const page = (body) => `<!doctype html><meta charset="utf-8"><style>*{margin:0}body{overflow:hidden}</style>
<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>
<filter id="paper" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".006 .009" numOctaves="6" seed="4"/><feColorMatrix values="0 0 0 0 .42 0 0 0 0 .27 0 0 0 0 .1 1.5 0 0 0 -.52"/></filter>
<filter id="fibre" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="9"/><feColorMatrix values="0 0 0 0 .2 0 0 0 0 .13 0 0 0 0 .05 0 0 0 1 -.42"/></filter>
<filter id="hand" x="0" y="0" width="1" height="1"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="3" seed="5"/><feDisplacementMap in="SourceGraphic" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>
<radialGradient id="edge" cx=".5" cy=".5" r=".72"><stop offset=".62" stop-color="#6b4722" stop-opacity="0"/><stop offset="1" stop-color="#5a3817" stop-opacity=".45"/></radialGradient>
</defs><rect width="${W}" height="${H}" fill="${PAPER}"/><g filter="url(#hand)">${body}</g>
<path d="M0 0H${W}V${H}H0ZM34 34V${H - 34}H${W - 34}V34Z" fill="${PAPER}" fill-rule="evenodd"/>
<rect width="${W}" height="${H}" filter="url(#paper)" opacity=".5" style="mix-blend-mode:multiply"/><rect width="${W}" height="${H}" filter="url(#fibre)" opacity=".3"/><rect width="${W}" height="${H}" fill="url(#edge)"/>
<rect x="33" y="33" width="${W - 66}" height="${H - 66}" fill="none" stroke="${INK}" stroke-width="4"/></svg>`;

const ship = (sail) => fill('M4-300C96-286 146-226 132-112C86-134 0-134-66-112C-76-196-56-262 4-300Z', sail) + line('M20-292C48-240 52-180 44-128M-26-262C-38-220-40-170-32-122', 3, PAPER, 'opacity=".7"') + line('M22-340V-30', 10) + line('M22-322L-172-60M22-322L190-68', 3) +
  fill('M-226-128C-212-64-176-46-120-44H130C184-46 208-72 222-150C228-176 256-184 264-160C250-164 244-154 242-140C240-50 206 18 142 22H-130C-198 18-236-54-226-128Z') + range(8, (i) => `<circle cx="${-112 + i * 33}" cy="-42" r="15" fill="${PALE}" stroke="${INK}" stroke-width="5"/>`);
const wyvern = fill('M0 0C-14-10-30-44-62-50C-50-38-52-26-56-14C-44-20-36-14-34-4C-26-8-18-2-12 6C-30 14-52 12-74 26C-50 26-24 24 0 14C10 14 22 6 34 4L46 8L40-4C30-8 20-4 12-2C22-20 40-34 70-36C46-48 14-34 0 0Z');
const airship = fill('M-100 0C-70-36 70-36 100 0C70 36-70 36-100 0ZM-90 0L-132-26V26ZM-48 50H48L36 74H-38Z') + line('M-40 24V52M0 30V52M40 24V52', 4) + line('M-76-6C-40-22 40-22 76-6', 3, PALE);

function landing() {
  seed = 21;
  return page(disc(600, 480, 215) + fill(pts(jag([[760, 640], [860, 500], [900, 400], [1010, 372], [1260, 330]], 22)) + 'V640Z', MID) + tower(1010, 384, 46, 120, MID) + crenel(1050, 380, 130, 40, MID, 9) +
    line('M40 640H1160', 4) + at(300, 636, 0.27, ship(INK)) + at(190, 638, 0.18, ship(INK)) + at(560, 726, 1.25, ship(RED)) + waves([[700, 70, MID], [770, 90, INK], [820, 110, INK]]) + at(330, 210, 0.75, airship) + at(500, 150, 0.4, airship));
}
function bridge() {
  seed = 64;
  const arch = (x) => `M${x} 850V600a115 115 0 0 1 230 0V850Z`, deck = (x) => 470 - 0.00021 * (x + 60) * (1260 - x);
  return page(disc(790, 270, 150) + at(760, 250, 1.7, wyvern) + at(400, 170, 0.95, airship) + peak(1010, 640, 300, 190) + peak(140, 640, 280, 150) +
    fill(`M-60 850V470Q600 326 1260 470V850Z${arch(110)}${arch(485)}${arch(860)}`, INK, 'fill-rule="evenodd"') + range(34, (i) => `<rect x="${i * 38 - 40}" y="${f(deck(i * 38 - 40) - 16)}" width="22" height="34" fill="${INK}"/>`) +
    [412, 787].map((x) => line(`M${x} 622l22 34l-22 34l-22-34ZM${x} 690v62M${x - 22} 716l44 22`, 7, '#d8604a')).join('') + line('M-20 850H1220', 5) + waves([[800, 90, MID], [835, 80, INK]]) +
    [520, 600, 690].map((x) => person(x, deck(x) - 6, 0.8, 'dwarf')).join(''));
}
function cathedral() {
  seed = 33;
  const lancet = (x, y, w, h) => fill(`M${x - w / 2} ${y}V${y - h * 0.6}Q${x - w / 2} ${y - h * 0.9} ${x} ${y - h}Q${x + w / 2} ${y - h * 0.9} ${x + w / 2} ${y - h * 0.6}V${y}Z`, PAPER);
  const star = (x, y, r) => fill(`M${x} ${y - r}Q${x + 4} ${y - 4} ${x + r} ${y}Q${x + 4} ${y + 4} ${x} ${y + r}Q${x - 4} ${y + 4} ${x - r} ${y}Q${x - 4} ${y - 4} ${x} ${y - r}Z`, RED);
  let o = disc(600, 440, 250);
  for (const [x, y, bx, by] of [[150, 330, 300, 190], [300, 130, 420, 180], [900, 130, 780, 180], [1050, 330, 900, 190]]) o += line(`M600 330Q${bx} ${by} ${x} ${y}`, 5, RED) + star(x, y, 46);
  for (const s of [-1, 1]) for (const k of [0, 1]) o += line(`M${600 + s * (270 + k * 75)} 780V${590 + k * 50}Q${600 + s * (240 + k * 60)} ${520 + k * 40} ${600 + s * 150} ${490 + k * 60}`, 15) + fill(`M${600 + s * (270 + k * 75) - 16} ${590 + k * 50}l16-62l16 62Z`);
  o += fill('M400 780V560H800V780Z') + fill('M505 780V400L600 285L695 400V780Z');
  for (const x of [410, 680]) o += `<rect x="${x}" y="300" width="110" height="480" fill="${INK}"/>` + fill(`M${x - 8} 302L${x + 55} 110L${x + 118} 302Z`) + line(`M${x + 55} 116V84`, 5) + lancet(x + 34, 420, 20, 84) + lancet(x + 76, 420, 20, 84) + lancet(x + 34, 570, 20, 96) + lancet(x + 76, 570, 20, 96);
  o += `<circle cx="600" cy="470" r="58" fill="${PAPER}"/>` + range(12, (i) => { const a = (i * Math.PI) / 6; return line(`M${f(600 + Math.cos(a) * 18)} ${f(470 + Math.sin(a) * 18)}L${f(600 + Math.cos(a) * 58)} ${f(470 + Math.sin(a) * 58)}`, 5); }) + `<circle cx="600" cy="470" r="18" fill="none" stroke="${INK}" stroke-width="5"/>`;
  return page(o + lancet(600, 782, 74, 170) + line('M600 625V780', 4) + land([[-60, 790], [300, 776], [600, 782], [900, 774], [1260, 792]], 8, INK));
}
function athkatla() {
  seed = 12;
  let o = disc(600, 400, 260) + peak(170, 660, 300, 230) + peak(1040, 660, 320, 270) + peak(850, 660, 230, 170);
  o += fill(pts(jag([[110, 690], [190, 650], [300, 590], [420, 500], [520, 430], [680, 430], [800, 510], [920, 590], [1020, 650], [1100, 690]], 10)) + 'Z', MID);
  // Stepped rows of rooftops, darkest at the top of the hill
  for (let r = 0; r < 6; r++) {
    const y = 660 - r * 42, half = 400 - r * 58;
    for (let x = 600 - half; x < 600 + half - 20; ) { const w = 34 + rnd() * 30, h = 38 + rnd() * 34; o += fill(`M${f(x)} ${y}V${f(y - h)}l${f(w / 2)} ${f(-w * 0.45)}l${f(w / 2)} ${f(w * 0.45)}V${y}Z`, r % 2 ? INK : '#6b5238') + (rnd() < 0.7 ? `<rect x="${f(x + w / 2 - 3)}" y="${f(y - h + 8)}" width="6" height="11" fill="${PAPER}"/>` : ''); x += w + 1; }
  }
  o += fill('M516 440V340H684V440Z') + fill('M530 342a70 74 0 0 1 140 0Z', RED) + line('M600 268V226', 5) + range(5, (i) => `<rect x="${534 + i * 30}" y="366" width="12" height="40" rx="6" fill="${PAPER}"/>`) + fill('M452 470V330L472 250L492 330V470ZM712 470V310L730 210L748 310V470Z');
  o += crenel(190, 684, 820, 46, INK, 41) + [[180, 0], [560, 0], [960, 0]].map(([x]) => tower(x, 690, 60, 118)).join('') + fill('M612 690h-44v-34a22 24 0 0 1 44 0Z', PAPER) + line('M40 690H1160', 5);
  return page(o + at(270, 780, 0.34, ship(INK)) + at(890, 800, 0.42, ship(INK)) + waves([[730, 80, MID], [790, 100, INK], [830, 100, INK]]) + line('M330 250q16-16 30 0q14-16 30 0M250 310q12-12 22 0q10-12 22 0M830 190q14-14 26 0q12-14 26 0', 4));
}
function farms() {
  seed = 58;
  let o = disc(420, 500, 190) + peak(180, 640, 260, 130) + peak(520, 640, 240, 100);
  o += line('M800 420C770 340 860 300 820 220C790 160 850 120 830 40M890 430C940 350 880 310 930 230C970 170 910 120 940 40M740 440C700 380 740 340 700 280C670 230 710 190 690 130', 9, MID);
  o += land([[-60, 640], [400, 622], [800, 650], [1260, 630]], 8, PALE);
  o += at(720, 470, 1.15, fill(flame, RED)) + at(820, 440, 1.6, fill(flame, RED)) + at(930, 470, 1.25, fill(flame, RED));
  o += fill('M640 720V500L600 512L720 366L752 398L800 420L850 392L880 420L940 360L1050 512L1010 500V720Z') + line('M640 500L738 372M1010 500L936 366', 12) + range(3, (i) => `<rect x="${686 + i * 100}" y="546" width="46" height="54" fill="${PAPER}"/>` + line(`M${709 + i * 100} 546v54M${686 + i * 100} 573h46`, 6)) + fill('M836 720V636h54V720Z', PAPER);
  o += land([[-60, 736], [400, 748], [700, 716], [1260, 720]], 7, INK);
  o += range(7, (i) => line(`M${70 + i * 76} ${752 - i * 3}v-84`, 10)) + line('M40 698L560 682M40 726L560 708', 6);
  return page(o);
}
function plains() {
  seed = 90;
  let o = disc(600, 400, 230, '#c4583f') + peak(190, 470, 320, 160) + peak(1000, 470, 340, 190) + range(5, (i) => flag(130 + i * 235 + jit(20), 520, 130, INK, i % 2 ? 1 : -1));
  const siege = (x, s) => at(x, 540, s, fill('M-44 0L-34-190V-214H-20V-200H-7V-214H7V-200H20V-214H34V-190L44 0Z', MID) + line('M-38-60H38M-36-120H36', 6, PAPER));
  o += siege(300, 1) + siege(900, 1.15) + host(500, 21, 28, MID) + host(545, 32, 40, '#6b5238');
  o += land([[-60, 850], [240, 740], [480, 680], [600, 668], [740, 680], [980, 740], [1260, 850]], 7, INK);
  return page(o + person(428, 700, 1.75, 'ranger') + person(550, 684, 1.8, 'knight') + person(672, 684, 1.75, 'mage') + person(790, 700, 1.7, 'dwarf'));
}
function alandorKeep() {
  seed = 7;
  let o = disc(400, 260, 120) + peak(330, 700, 300, 420) + peak(600, 700, 280, 340) + peak(1120, 700, 240, 330) + peak(70, 700, 190, 500, MID, '#6b5238');
  o += line('M206 470L222 530L196 590L226 660L200 710', 15, PAPER);
  o += crenel(280, 720, 440, 130, INK, 27) + tower(262, 724, 62, 200) + tower(480, 724, 58, 184);
  o += tower(842, 500, 138, 390) + flag(911, 118, 72, INK) + tower(770, 560, 76, 290) + tower(976, 560, 76, 290) + crenel(720, 720, 400, 230, INK, 23) + tower(690, 724, 72, 310) + tower(1072, 724, 72, 310);
  o += fill('M862 722V632a48 52 0 0 1 96 0V722Z', PAPER) + line('M886 600V720M910 584V720M934 600V720M864 640H956M864 680H956', 5) + [770, 805, 990, 1025].map((x) => `<rect x="${x}" y="560" width="12" height="36" rx="6" fill="${PAPER}"/>`).join('');
  o += land([[-60, 716], [600, 722], [1260, 716]], 5, PALE) + line('M40 720H1160', 4) + [150, 420, 640, 1040].map((x, i) => flag(x, 850, 120, RED, i % 2 ? -1 : 1)).join('');
  return page(o + host(775, 40, 42));
}

const scenes = { landing, bridge, cathedral, athkatla, farms, plains, 'alandor-keep': alandorKeep };
const wanted = process.argv.slice(2);
fs.mkdirSync('public/lore', { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'lore-'));
for (const name of wanted.length ? wanted : Object.keys(scenes)) {
  const src = path.join(tmp, `${name}.html`), png = path.join(tmp, `${name}.png`);
  fs.writeFileSync(src, scenes[name]());
  execFileSync(CHROME, ['--headless=new', '--hide-scrollbars', `--window-size=${W},${H + 100}`, `--user-data-dir=${path.join(tmp, 'profile')}`, `--screenshot=${png}`, pathToFileURL(src).href], { stdio: 'ignore' });
  await sharp(png).extract({ left: 0, top: 0, width: W, height: H }).webp({ quality: 82 }).toFile(`public/lore/${name}.webp`);
}
fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
