// Original vector drawings for the example. All plates use the same 360-unit square.
import type { Specimen } from './specimens.js';

type Pair = [number, number];
const { sin, cos, abs, exp } = Math;
const point = (x: number, y: number) => `${x.toFixed(2)} ${y.toFixed(2)}`;

function stroke(d: string, color: string, width: number, opacity = 1) {
  return `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" opacity="${opacity}"/>`;
}

function wood(d: string, width: number) {
  return stroke(d, '#674328', width) + stroke(d, '#ab7b45', width * .74) +
    stroke(d, '#edd28b', width * .26, .8);
}

// A rippled rim and a central cleft define the profile of each ginkgo blade.
// Narrow sectors vary in tone along the folds. Their edges double as veins.
function ginkgo(prefix: string, small: boolean) {
  let drawing = wood('M176 337 C138 283 159 203 122 174', 4.4) +
    wood('M178 338 C153 255 167 192 192 158', 4.7) +
    wood('M179 338 Q164 261 216 234', 4.2);
  const blade = (x: number, y: number, rotation: number, length: number, phase: number,
    dark: string, base: string, light: string) => {
    const id = prefix + phase;
    const edge = (t: number, scale = 1) => {
      const angle = t * 1.38;
      const folds = .022 * sin(t * 18 + phase) + .014 * sin(t * 42) + .009 * sin(t * 86 + phase);
      const gap = .24 * exp(-abs(15 * t)) + .074 * exp(-abs(45 * (t - .62)));
      const r = length * scale * (1 - .13 * t ** 4 - .65 * t ** 12 + folds - gap);
      return point(r * sin(angle), -r * cos(angle) - 6 * t);
    };
    const n = small ? 48 : 128;
    let rim = '';
    let folds = '';
    for (let i = 0; i < n; i++) {
      const t = -1 + 2 * i / n;
      const a = edge(t);
      const b = edge(t + 2 / n);
      rim += ` L${a}`;
      const tone = sin(i * 5 + phase) + .8 * cos(t * 24);
      const color = tone < 0 ? dark : '#fff3a2';
      const density = (.08 + .11 * abs(tone)).toFixed(2);
      const bend = point(length * .33 * sin(t * .78), -length * .29);
      folds += `<path d="M0 0 Q${bend} ${a} L${b} Q${bend} 0 0" fill="${color}" opacity="${density}"/>`;
      folds += stroke(`M0 0 Q${bend} ${a}`, i % 3 === 0 ? '#fff6b8' : dark, small ? 1 : .53, .58);
      if (!small) folds += stroke(`M${edge(t, .61)} L${edge(t + 1 / n)}`, dark, .32, .62);
    }
    const outline = `M0 0${rim} L${edge(1)} Z`;
    return `<g transform="translate(${x} ${y}) rotate(${rotation})">
      <radialGradient id="${id}" cx=".5" cy="1" r="1">
        <stop stop-color="${dark}"/><stop offset=".62" stop-color="${base}"/>
        <stop offset="1" stop-color="${light}"/>
      </radialGradient>
      <path d="${outline}" fill="url(#${id})" stroke="${dark}" stroke-width="1.15"/>
      ${folds}
      </g>`;
  };
  drawing += blade(124, 177, -39, 121, 1, '#3c512c', '#83943e', '#c4be5c');
  drawing += blade(191, 160, 23, 145, 2, '#425c2b', '#a8b443', '#ddcd5d');
  drawing += blade(211, 235, 60, 127, 3, '#254728', '#708731', '#b7b63d');
  return drawing;
}

function palm() {
  let drawing = wood('M152 344 L180 192', 8);
  for (let i = -15; i <= 15; i++) {
    const angle = i * 6.7;
    const length = 172 - .23 * i ** 2 + sin(i * 50) * 7;
    const color = i % 2 ? '#587b47' : '#466947';
    const split = length * .82;
    drawing += `<g transform="translate(180 204) rotate(${angle})">
      <path d="M0 0 L-8 -86 L-3 -${length} L0 -${split} L4 -${length - 4} L8 -86 Z" fill="${color}" stroke="#2c5339" stroke-width=".8"/>
      <path d="M0 0 L-8 -86 L-3 -${length} L0 -${split} Z" fill="#b4c17f" opacity=".8"/>
      ${stroke(`M0 0 L0 -${split}`, '#f6df92', .9)}
      </g>`;
  }
  return drawing;
}

function broadLeaf(prefix: string, maple: boolean) {
  const shape = maple
    ? 'M180 268 L113 280 L121 264 L74 262 L87 246 L18 190 L39 184 L26 141 L76 154 L72 135 L118 183 L96 78 L126 94 L133 63 L145 71 L181 9 L209 69 L227 57 L232 92 L264 78 L239 177 L289 134 L286 154 L332 138 L318 183 L344 192 L274 242 L285 260 L232 262 L244 279 Z'
    : 'M172 296 C160 313 139 305 144 287 C150 267 119 284 106 265 C91 241 140 241 116 226 C92 212 70 221 66 192 C62 158 132 213 96 166 C62 124 90 107 109 122 C147 152 130 106 116 96 C100 80 102 48 137 65 C168 85 134 14 178 13 C227 9 188 85 219 62 C250 37 268 78 237 106 C215 129 229 144 246 124 C271 98 302 149 250 177 C205 201 262 171 274 179 C304 196 275 227 241 224 C209 221 225 248 241 243 C284 232 272 281 226 277 C196 271 224 307 201 309 C186 311 186 294 172 296 Z';
  const base = maple ? '#d34a24' : '#638841';
  const dark = maple ? '#8a2413' : '#284824';
  const light = maple ? '#f49a31' : '#b4bd53';
  const veins = maple ? '#ffd07d' : '#dfd579';
  const tips: Pair[] = maple
    ? [[33, 187], [36, 149], [102, 89], [179, 14], [257, 84], [325, 145], [338, 189]]
    : [[107, 257], [71, 191], [91, 128], [120, 71], [178, 14], [239, 68], [266, 136], [278, 191], [257, 253]];
  let marks = '';
  for (const [x, y] of tips) {
    const origin = maple ? 265 : y + 40 + (Math.abs(x - 180) < 10 ? 236 : 0);
    for (let j = 1; j <= 10; j++) {
      const ratio = .1 + .077 * j;
      const a = point(180 + (x - 180) * ratio, origin + (y - origin) * ratio);
      const b = point(180 + (x - 180) * ratio + (x > 180 ? 30 : -30), origin + (y - origin) * ratio - 38);
      marks += stroke(`M${a} L${b}`, veins, .64, .48);
    }
    marks += stroke(`M180 ${origin} L${x} ${y}`, dark, 3, .46);
    marks += stroke(`M180 ${origin} L${x} ${y}`, veins, 1.5);
  }
  const id = prefix + 'blade';
  return `<g transform="rotate(${maple ? 8 : 13} 180 180)">
    <linearGradient id="${id}" x1="0" x2="1" y1="0" y2=".6">
      <stop stop-color="${light}"/><stop offset=".57" stop-color="${base}"/><stop offset="1" stop-color="${dark}"/>
    </linearGradient>
    <clipPath id="${id}-clip"><path d="${shape}"/></clipPath>
    ${wood('M163 344 Q183 309 180 236', 5)}
    <path d="${shape}" fill="url(#${id})" stroke="${dark}" stroke-width="1.4"/>
    <g clip-path="url(#${id}-clip)">${marks}</g>
    </g>`;
}

function pine() {
  let drawing = wood('M68 336 Q177 178 210 137 M125 255 L119 196 M157 208 L234 218', 9);
  const buds: Pair[] = [[118, 197], [232, 218], [206, 143]];
  buds.forEach(([x, y], i) => {
    let needles = '';
    for (let j = 0; j < 46; j++) {
      const distance = 79 + 37 * (.5 + .5 * sin(43 * j));
      const angle = j * 2.98 - 66;
      const style = ['#264e44', '#426b50', '#6e925f', '#3c6654'][j % 4]!;
      needles += `<g transform="rotate(${angle})">` +
        stroke(`M0 0 Q-11 -67 -5 -${distance}`, style, 2.15) +
        stroke(`M0 0 Q-5 -58 8 -${distance - 4}`, style, 1.25) + '</g>';
    }
    drawing += `<g transform="translate(${x} ${y}) rotate(${[-42, 75, 12][i]})">
      ${needles}${wood('M0 5 L0 -16', 6)}</g>`;
  });
  return drawing;
}

function yew() {
  const twig = (x: number, y: number, rotation: number, count: number) => {
    let leaves = wood(`M0 0 L0 -${count * 8 + 6}`, 4);
    for (let i = 0; i < count; i++) {
      for (const side of [-1, 1]) {
        const length = 46 + sin(i * .32) * 8 + sin(i * 7) * 5;
        const angle = side * (58 + 10 * cos(i * 5) - 26 * i / count);
        const color = i % 2 === 0 ? '#275535' : '#446c3c';
        leaves += `<g transform="translate(0 -${i * 8}) rotate(${angle})">
          <path d="M0 0 Q-9 -29 0 -${length} Q7 -29 0 0" fill="${color}" stroke="#1b4329" stroke-width=".8"/>
          ${stroke(`M0 0 L0 -${length - 1}`, '#acb970', .75)}</g>`;
      }
    }
    return `<g transform="translate(${x} ${y}) rotate(${rotation})">${leaves}</g>`;
  };
  const fruit = (x: number, y: number) => `<g transform="translate(${x} ${y})">
    <circle r="14" fill="#912211"/><circle cx="-2" cy="-2" r="12" fill="#dc4526"/>
    <ellipse cx="1" cy="-3" rx="6" ry="5" fill="#5b230f"/><circle cx="-8" cy="-7" r="2" fill="#ffe1a0"/></g>`;
  return wood('M90 341 L177 178', 8) + twig(114, 295, -16, 18) +
    twig(152, 237, 68, 18) + twig(160, 213, 23, 19) +
    fruit(157, 202) + fruit(185, 222) + fruit(91, 211) + fruit(214, 142);
}

export function plate(specimen: Specimen, small = false) {
  const prefix = `${small ? 'mini' : 'detail'}-${specimen.id}-`;
  let drawing: string;
  switch (specimen.id) {
    case 'ginkgo': drawing = ginkgo(prefix, small); break;
    case 'palm': drawing = palm(); break;
    case 'oak': drawing = broadLeaf(prefix, false); break;
    case 'maple': drawing = broadLeaf(prefix, true); break;
    case 'pine': drawing = pine(); break;
    case 'yew': drawing = yew(); break;
  }
  return `<svg aria-hidden="true" viewBox="0 0 360 360" stroke-linecap="round" stroke-linejoin="round">${drawing}</svg>`;
}
