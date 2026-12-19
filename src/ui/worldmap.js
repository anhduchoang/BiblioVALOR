// Countries' collaboration world map: countries shaded by documents, arcs for shared documents.
import { WORLD, WORLD_WIDTH, WORLD_HEIGHT } from '../core/world-map.js';
import { fixVars } from './charts.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function worldMapSvg(collab, { maxLinks = 40 } = {}) {
  const byName = new Map(collab.countries.map((c) => [c.mapName, c]));
  const maxDocs = Math.max(1, ...collab.countries.map((c) => c.documents));
  const centre = new Map(WORLD.map((w) => [w.name, w.c]));
  const mapNameOf = new Map(collab.countries.map((c) => [c.country, c.mapName]));
  let s = `<svg viewBox="0 0 ${WORLD_WIDTH} ${WORLD_HEIGHT}" class="chart worldmap" role="img" aria-label="Countries' collaboration world map">`;
  s += `<rect x="0" y="0" width="${WORLD_WIDTH}" height="${WORLD_HEIGHT}" fill="var(--soft)" rx="8"/>`;
  for (const w of WORLD) {
    const c = byName.get(w.name);
    const op = c ? 0.25 + 0.75 * Math.sqrt(c.documents / maxDocs) : 0;
    const tip = c ? `${w.name}: ${c.documents} documents, ${c.partners} partner countries` : w.name;
    if (w.d) s += `<path d="${w.d}" fill="${c ? 'var(--data2)' : 'var(--muted-fill)'}" fill-opacity="${c ? op.toFixed(2) : 0.35}" stroke="var(--bg)" stroke-width=".5"><title>${esc(tip)}</title></path>`;
    else if (c) s += `<circle cx="${w.c[0]}" cy="${w.c[1]}" r="4" fill="var(--data2)" fill-opacity="${op.toFixed(2)}"><title>${esc(tip)}</title></circle>`;
  }
  const links = collab.links.slice(0, maxLinks);
  const maxL = Math.max(1, ...links.map((l) => l.documents));
  for (const l of links) {
    const a = centre.get(mapNameOf.get(l.a));
    const b = centre.get(mapNameOf.get(l.b));
    if (!a || !b) continue;
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2 - Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.22;
    s += `<path d="M${a[0]},${a[1]} Q${mx},${my} ${b[0]},${b[1]}" fill="none" stroke="var(--accent)" stroke-opacity=".7" stroke-width="${(0.8 + 4 * (l.documents / maxL)).toFixed(2)}" stroke-linecap="round"><title>${esc(l.a)} and ${esc(l.b)}: ${l.documents} shared documents</title></path>`;
  }
  const missing = collab.countries.filter((c) => !centre.has(c.mapName)).map((c) => c.country);
  s += '</svg>';
  return { svg: fixVars(s), missing };
}
