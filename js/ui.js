// Peças de interface sem estado: textos seguros, ícones, datas e gráficos.
import { ATTRS } from './core.js';

export const ATTR_ORDER = ['FOR', 'AGI', 'VIT', 'DIS'];
export const $ = (sel, root = document) => root.querySelector(sel);
export const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => `&#${ch.charCodeAt(0)};`);
export const plural = (n, one, many) => `${n.toLocaleString('pt-BR')} ${n === 1 ? one : many}`;
export const num = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 2 });
export const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
export const shortDay = (key) => key.slice(5).split('-').reverse().join('/');
export const longDay = (key) => new Date(`${key}T12:00`).toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });

export const WEEK = [[1, 'S', 'segunda'], [2, 'T', 'terça'], [3, 'Q', 'quarta'], [4, 'Q', 'quinta'], [5, 'S', 'sexta'], [6, 'S', 'sábado'], [0, 'D', 'domingo']];
const SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
export const daysText = (days) => WEEK.filter(([d]) => days.includes(d)).map(([d]) => SHORT[d]).join(', ');
export const dayPicker = (days) => `<div class="days">${WEEK.map(([d, letter, name]) =>
  `<label><input type="checkbox" name="day" value="${d}" aria-label="${name}" ${days.includes(d) ? 'checked' : ''}><span>${letter}</span></label>`).join('')}</div>`;

export const options = (map, sel) => Object.entries(map)
  .map(([k, v]) => `<option value="${esc(k)}" ${k === String(sel) ? 'selected' : ''}>${esc(v)}</option>`).join('');

const PATHS = {
  FOR: 'M6.5 7.5v9M3 10v4M17.5 7.5v9M21 10v4M6.5 12h11',
  AGI: 'M13 3 5 14h6l-1 7 8-11h-6z',
  DIS: 'M12 3 5 6v5c0 5 3 8 7 10 4-2 7-5 7-10V6zM9 11.5l2 2 4-4',
  VIT: 'M12 20C5 15 3 12 3 8.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 9 1.5C21 12 19 15 12 20z',
  missoes: 'M5 3.5h14v17H5zM9 8.5h6M9 12.5h6M9 16.5h3',
  masmorras: 'M4 21V11a8 8 0 0 1 16 0v10M2.5 21h19M9 21v-9a3 3 0 0 1 6 0v9',
  status: 'M12 2.5 20.5 7.5v9L12 21.5l-8.5-5v-9zM12 12.3a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2zM7.5 17c.8-1.9 2.4-2.8 4.5-2.8s3.7.9 4.5 2.8',
  flame: 'M12 3c1 4 5 5.5 5 10.5a5 5 0 0 1-10 0C7 11 8.5 10 9 8c1.5 1 2 2 2 3.5C12.5 9 12.5 6 12 3z',
  sliders: 'M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5',
  back: 'M15 5l-7 7 7 7', plus: 'M12 5v14M5 12h14', minus: 'M5 12h14', up: 'M6 15l6-6 6 6', down: 'M6 9l6 6 6-6',
  more: 'M5 12h.01M12 12h.01M19 12h.01', check: 'M5 12.5l4.5 4.5L19 7.5', close: 'M6 6l12 12M18 6 6 18',
  play: 'M8 5v14l11-7z', lock: 'M7.5 11V8a4.5 4.5 0 0 1 9 0v3M5.5 11h13v9h-13z', next: 'M9 5l7 7-7 7',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0zM8 5.5H4.5V7A3.5 3.5 0 0 0 8 10.5M16 5.5h3.5V7a3.5 3.5 0 0 1-3.5 3.5M12 13v4M8.5 20h7M10 17h4',
};
PATHS.treinos = PATHS.FOR;
export const icon = (name) => `<svg class="icon ${name === 'more' ? 'dots' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="${PATHS[name]}"/></svg>`;
export const attrTag = (attr) => `<span class="attr">${icon(attr)}${ATTRS[attr]}</span>`;

const HEX = '60,6 107,33 107,87 60,114 13,87 13,33';
// Cada emblema tem seu próprio degradê; um id repetido pegaria a cor de outro.
let emblems = 0;
export function emblem(rank) {
  const id = `em-${emblems += 1}`;
  return `<svg class="emblem" viewBox="0 0 120 120" role="img" aria-label="Rank ${rank}">
  <defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="var(--accent)" stop-opacity=".5"/><stop offset="1" stop-color="var(--accent)" stop-opacity=".06"/></linearGradient></defs>
  <polygon points="${HEX}" fill="none" stroke="var(--accent)" stroke-width="1.5" opacity=".45"/>
  <polygon points="${HEX}" fill="url(#${id})" stroke="var(--accent)" stroke-width="3" transform="translate(9.6 9.6) scale(.84)"/>
  <path d="M60 0v11M60 109v11M7 30l9 5M113 30l-9 5M7 90l9-5M113 90l-9-5" stroke="var(--accent)" stroke-width="2.5"/>
  <text x="60" y="78" text-anchor="middle">${rank}</text></svg>`;
}

// Radar dos quatro atributos; os números ficam ao lado, em texto.
export function radar(attrs) {
  const max = Math.ceil((Math.max(...Object.values(attrs)) + 1) / 5) * 5;
  const dirs = { FOR: [0, -1], AGI: [1, 0], VIT: [0, 1], DIS: [-1, 0] };
  const at = (f) => Object.entries(dirs).map(([k, [x, y]]) => {
    const r = 78 * f(k);
    return `${100 + x * r},${100 + y * r}`;
  }).join(' ');
  return `<svg class="radar" viewBox="0 0 200 200" role="img" aria-label="Gráfico dos atributos">
    ${[1, 0.66, 0.33].map((s) => `<polygon points="${at(() => s)}" class="grid"/>`).join('')}
    <path class="grid" d="M100 22v156M22 100h156"/><polygon points="${at((k) => attrs[k] / max)}" class="area"/></svg>`;
}

// Linha de evolução de carga (uma série, primeiro e último valores rotulados).
export function lineChart(points) {
  const W = 320, H = 120, top = 26, bottom = 100;
  const kgs = points.map((p) => p.kg);
  const lo = Math.min(...kgs), hi = Math.max(...kgs);
  const x = (i) => 14 + (i * (W - 28)) / (points.length - 1);
  const y = (v) => (hi === lo ? (top + bottom) / 2 : bottom - ((v - lo) * (bottom - top)) / (hi - lo));
  const last = points.length - 1;
  const label = (i, anchor) => `<text x="${i ? W - 4 : 4}" y="${y(kgs[i]) - 11}" text-anchor="${anchor}">${num(kgs[i])} kg</text>
    <text class="dim" x="${i ? W - 4 : 4}" y="${H - 3}" text-anchor="${anchor}">${shortDay(points[i].on)}</text>`;
  return `<svg class="line" viewBox="0 0 ${W} ${H}" role="img" aria-label="Evolução da carga: de ${num(kgs[0])} para ${num(kgs[last])} kg">
    <polyline points="${points.map((p, i) => `${x(i)},${y(p.kg)}`).join(' ')}"/>
    ${points.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.kg)}" r="4"><title>${shortDay(p.on)}: ${num(p.kg)} kg</title></circle>`).join('')}
    ${label(0, 'start')}${label(last, 'end')}</svg>`;
}
