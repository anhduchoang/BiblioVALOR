// App shell: navigation by #hash, screen rendering, first-visit sample.
import { h, rememberPlace, restorePlace } from './dom.js';
import { store, records } from './state.js';
import { viewProject, viewUpload, viewMerge, viewClean, viewScreen, loadSample } from './views-data.js';
import { viewPerformance, viewCoword, viewCoauthor } from './views-analysis.js';
import { viewValidation, viewReport, runCheck } from './views-validation.js';
import { viewThematicMap, viewEvolution, viewFactorial, viewCocitation, viewCoupling, viewHistoriograph, viewWorldMap } from './views-structure.js';
import { viewImpact } from './views-impact.js';
import { viewK2K } from './views-k2k.js';
import { viewAbout, viewFormats, viewPublications } from './views-about.js';
import { viewSettings } from './views-settings.js';
import { viewGuide, helpLink } from './guide.js';
import { projectButtons } from './project-io.js';
import { decorateFigures, watchFigures } from './figure-export.js';
import { setPalette } from './charts.js';

// Navigation: groups, optional headings, then screens. depth indents a link under a heading.
const NAV = [
  { group: 'Prepare' },
  { route: 'project', label: 'Project', view: viewProject },
  { route: 'upload', label: 'Upload', view: viewUpload },
  { route: 'merge', label: 'Merge', view: viewMerge },
  { route: 'clean', label: 'Clean', view: viewClean },
  { route: 'screening', label: 'Screening & PRISMA', view: viewScreen },
  { group: 'Analyse' },
  { route: 'performance', label: '1. Performance', view: viewPerformance },
  { heading: '2. Conceptual structure' },
  { heading: '2.1 Network approach', depth: 1 },
  { route: 'coword', label: 'Co-occurrence network', view: viewCoword, depth: 2 },
  { route: 'thematic', label: 'Thematic map', view: viewThematicMap, depth: 2 },
  { route: 'evolution', label: 'Thematic evolution', view: viewEvolution, depth: 2 },
  { heading: '2.2 Factorial approach', depth: 1 },
  { route: 'factorial', label: 'Factorial analysis', view: viewFactorial, depth: 2 },
  { heading: '3. Intellectual structure' },
  { route: 'cocitation', label: 'Co-citation network', view: viewCocitation, depth: 1 },
  { route: 'coupling', label: 'Bibliographic coupling', view: viewCoupling, depth: 1 },
  { route: 'historiograph', label: 'Historiograph', view: viewHistoriograph, depth: 1 },
  { heading: '4. Social structure' },
  { route: 'coauthorship', label: 'Collaboration network', view: viewCoauthor, depth: 1 },
  { route: 'worldmap', label: "Countries' collaboration map", view: viewWorldMap, depth: 1 },
  { route: 'impact', label: '5. Weighted impact analysis', view: viewImpact },
  { group: 'Keywords' },
  { route: 'k2k', label: 'K2K keyword analysis', view: viewK2K },
  { group: 'Check' },
  { route: 'validation', label: 'Validation', view: viewValidation },
  { route: 'report', label: 'Report & export', view: viewReport },
  { group: 'Settings' },
  { route: 'settings', label: 'Settings and connections', view: viewSettings },
  { group: 'About' },
  { route: 'about', label: 'Information', view: viewAbout },
  { route: 'formats', label: 'Supported documents', view: viewFormats },
  { route: 'publications', label: "Team's publications", view: viewPublications },
  { group: 'Help' },
  { route: 'guide', label: 'User guide', view: viewGuide },
];
const ROUTES = NAV.filter((n) => n.route);
const ALIAS = { screen: 'screening', coauthor: 'coauthorship', cooccurrence: 'coword', collaboration: 'coauthorship' };

const main = document.getElementById('main');
const nav = document.getElementById('nav');
const banner = document.getElementById('banner');
let current = 'project';
let lastRendered = null;


function go(name) {
  name = ALIAS[name] || name;
  if (location.hash.slice(1) !== name) {
    history.replaceState(null, '', `#${name}`);
  }
  render(name);
}

function render(name) {
  // Guide pages are "guide", "guide/<page>" or "guide/<page>/<anchor>".
  const [base, ...rest] = String(name || '').split('/');
  const arg = rest.join('/');
  const route = ROUTES.find((r) => r.route === base) || ROUTES[0];
  current = route.route;
  // Remember which analyses were opened, so the methods text can describe them.
  try {
    const v = store.state.views;
    if (current !== 'guide' && !v.visited.includes(current)) {
      v.visited.push(current);
      store.save();
    }
  } catch {}
  try {
    drawNav();
    drawBanner();
  } catch (err) {
    console.error(err);
  }
  // Redrawing the screen that is already open (after ticking a box, changing a
  // setting...) keeps the reader where they were: same scroll position, same focus.
  const same = name === lastRendered;
  lastRendered = name;
  const keep = same ? rememberPlace(main) : null;
  if (!same) {
    main.innerHTML = '';
    main.append(h('p', { class: 'muted' }, 'Working…'));
  }
  // let the browser paint before heavy screens compute
  setTimeout(() => {
    try {
      setPalette(store.state.settings.display?.palette);
      const el = route.view(go, arg);
      main.innerHTML = '';
      const help = helpLink(current);
      if (help) main.append(help);
      main.append(el);
      decorateFigures(main);
    } catch (err) {
      console.error(err);
      main.innerHTML = '';
      main.append(errorCard('Something went wrong on this screen', err));
    }
    if (keep) restorePlace(main, keep);
    else {
      main.focus({ preventScroll: true });
      window.scrollTo({ top: 0 });
    }
    try {
      window.claude?.hot?.snapshot?.(() => ({ route: current }));
    } catch {}
  }, 10);
}

function errorCard(title, err) {
  return h('div', { class: 'card' },
    h('h3', {}, title),
    h('p', {}, String(err?.message || err)),
    h('p', { class: 'muted' }, 'Your data is kept. Try another screen, or change the settings that were last edited. If this keeps happening, clear the saved work and start again with the sample.'),
    h('p', {}, h('button', { class: 'btn small', onclick: () => { store.reset(); location.hash = 'project'; location.reload(); } }, 'Clear saved work and reload')),
  );
}

function drawNav() {
  nav.innerHTML = '';
  const n = records().length;
  for (const item of NAV) {
    if (item.group) nav.append(h('div', { class: 'navgroup' }, item.group));
    else if (item.heading) nav.append(h('div', { class: `navhead d${item.depth || 0}` }, item.heading));
    else nav.append(h('a', { href: `#${item.route}`, class: `${item.route === current ? 'on' : ''} d${item.depth || 0}`, 'aria-current': item.route === current ? 'page' : null }, item.label));
  }
  nav.append(h('div', { class: 'navcount muted' }, store.state.files.length ? `${n} documents in analysis` : 'No data yet'));
}

function drawBanner() {
  const sample = store.state.files.some((f) => f.name.startsWith('synthetic-'));
  const open = store.state.files.some((f) => f.name === 'learning-styles-openalex.json');
  banner.innerHTML = '';
  banner.hidden = !sample && !open;
  if (sample || open)
    banner.append(
      h('span', {}, sample ? 'You are looking at made-up sample data with known answers. ' : 'You are looking at the open sample: works citing Pashler et al. (2008), from OpenAlex. '),
      h('button', { class: 'btn small', onclick: () => { store.reset(); go('upload'); } }, 'Clear it and upload your own'),
    );
}

addEventListener('hashchange', () => render(ALIAS[location.hash.slice(1)] || location.hash.slice(1) || 'project'));

let started = false;
async function start(data = {}) {
  if (started) return;
  started = true;
  window.__bvStarted = true;
  try {
    const slot = document.getElementById('topactions');
    if (slot) slot.append(projectButtons(() => go('upload'), { compact: true }));
    watchFigures(main);
  } catch (err) {
    console.error(err);
  }
  let restored = false;
  try {
    restored = store.restore();
    if (restored) records(); // check that saved work from an older version still loads
  } catch (err) {
    console.error('Saved work could not be loaded, starting with the sample instead', err);
    store.reset();
    restored = false;
  }
  // A bare address (no #screen) always opens the Project screen. An explicit hash opens that screen;
  // data.route only comes back from the demo viewer's own reload.
  const want = location.hash.slice(1) || data?.route || 'project';
  if (!restored) {
    main.innerHTML = '';
    main.append(h('p', { class: 'muted' }, 'Loading the synthetic sample…'));
    try {
      await loadSample();
      for (const k of ['position', 'bridges', 'rising', 'stability', 'sensitivity', 'contradictions']) {
        try {
          runCheck(k);
        } catch (err) {
          console.error(err);
        }
      }
    } catch (err) {
      console.error(err);
    }
  }
  go(ALIAS[want] || want);
}

function boot() {
  const hot = window.claude?.hot;
  if (hot?.ready) {
    try {
      hot.ready((d) => start(d || {}));
    } catch (err) {
      console.error(err);
    }
    // Some viewers never call ready; start anyway after a short wait.
    setTimeout(() => start(hot.data ?? {}), 1500);
  } else start(hot?.data ?? {});
}

try {
  boot();
} catch (err) {
  console.error(err);
  main.innerHTML = '';
  main.append(errorCard('BiblioVALOR could not start', err));
}
