// Movable labels on fixed charts (thematic map, factorial map, cluster maps).
// The points stay where the analysis put them; only their text can be dragged, with a thin line back to the point.
import { h } from './dom.js';
import { store } from './state.js';

const NS = 'http://www.w3.org/2000/svg';
// chart key -> { labelId: [dx, dy] }, kept in the saved work and in project files
const memo = {
  get: (key) => (store.state.views ||= {}).labels?.[key],
  set: (key, val) => {
    const v = (store.state.views ||= {});
    (v.labels ||= {})[key] = val;
  },
};

/** A chart whose labels (text.draglabel) can be dragged. svgText: an SVG string; key: remembers moved labels. */
export function chartBox(svgText, key) {
  const box = h('div', { class: 'chartbox', html: svgText });
  const reset = h('button', { class: 'btn small ghost', onclick: () => {
    const saved = memo.get(key) || {};
    for (const k of Object.keys(saved)) delete saved[k];
    enable(box, key);
  } }, 'Put labels back');
  enable(box, key);
  return h('div', {}, box, h('div', { class: 'row' }, h('span', { class: 'muted small' }, 'Drag a label to move it where it is easier to read.'), reset));
}

function enable(box, key) {
  const svg = box.querySelector?.('svg');
  if (!svg) return;
  const saved = memo.get(key) || {};
  memo.set(key, saved);
  let leaders = svg.querySelector('g.leaders');
  if (!leaders) {
    leaders = document.createElementNS(NS, 'g');
    leaders.setAttribute('class', 'leaders');
    svg.insertBefore(leaders, svg.firstChild);
  }
  const toSvg = (e) => {
    const m = svg.getScreenCTM();
    if (!m) return [e.clientX, e.clientY];
    const p = svg.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    const q = p.matrixTransform(m.inverse());
    return [q.x, q.y];
  };
  svg.querySelectorAll('text.draglabel').forEach((t, k) => {
    if (!t.dataset.x0) {
      t.dataset.x0 = t.getAttribute('x');
      t.dataset.y0 = t.getAttribute('y');
    }
    const x0 = +t.dataset.x0;
    const y0 = +t.dataset.y0;
    const ax = +t.dataset.ax;
    const ay = +t.dataset.ay;
    const id = `${k}|${t.textContent}`;
    let line = t._leader;
    if (!line) {
      line = document.createElementNS(NS, 'line');
      line.setAttribute('class', 'leader');
      line.style.stroke = 'var(--muted)';
      leaders.append(line);
      t._leader = line;
    }
    const setOff = ([dx, dy]) => {
      t.setAttribute('x', (x0 + dx).toFixed(1));
      t.setAttribute('y', (y0 + dy).toFixed(1));
      const far = Math.hypot(dx, dy) > 10;
      line.style.display = far ? '' : 'none';
      if (far) {
        let bx = x0 + dx;
        let by = y0 + dy - 4;
        try {
          const b = t.getBBox();
          bx = Math.min(Math.max(ax, b.x), b.x + b.width);
          by = Math.min(Math.max(ay, b.y), b.y + b.height);
        } catch {}
        line.setAttribute('x1', ax);
        line.setAttribute('y1', ay);
        line.setAttribute('x2', bx.toFixed(1));
        line.setAttribute('y2', by.toFixed(1));
      }
    };
    setOff(saved[id] || [0, 0]);
    if (t._wired) return;
    t._wired = true;
    let drag = null;
    t.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      drag = { p: toSvg(e), off: saved[id] || [0, 0] };
      t.setPointerCapture?.(e.pointerId);
      t.classList.add('dragging');
    });
    t.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const [x, y] = toSvg(e);
      saved[id] = [drag.off[0] + x - drag.p[0], drag.off[1] + y - drag.p[1]];
      setOff(saved[id]);
    });
    const end = () => {
      if (drag) store.save();
      drag = null;
      t.classList.remove('dragging');
    };
    t.addEventListener('pointerup', end);
    t.addEventListener('pointercancel', end);
    // Arrow keys move a focused label too.
    t.setAttribute('tabindex', '0');
    t.addEventListener('keydown', (e) => {
      const step = e.shiftKey ? 10 : 2;
      const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (!d) return;
      e.preventDefault();
      const o = saved[id] || [0, 0];
      saved[id] = [o[0] + d[0], o[1] + d[1]];
      setOff(saved[id]);
      store.save();
    });
  });
}
