// Policy uptake input: export the merged data with columns to fill, and read the filled file back.
import { h, card, field, select, exportButtons, pct } from './dom.js';
import { store, records, policyData } from './state.js';
import { POLICY_COLUMNS, mergedExport, parsePolicyTable } from '../core/policy.js';

/** Card with the merged-data export. withPolicy shows the policy uptake column choices. */
export function exportCard(go, route, { withPolicy = true, title = 'Export the merged data' } = {}) {
  const st = store.state;
  const chosen = (st.settings.policyColumns ||= POLICY_COLUMNS.filter((c) => c.default).map((c) => c.key));
  const add = st.settings.policyExportOn ?? withPolicy;
  const recs = records();
  const pd = policyData();
  const csv = () => mergedExport(recs, { policyColumns: add ? chosen : [], prefill: pd.values });
  const toggle = (key, on) => {
    st.settings.policyColumns = on ? [...new Set([...chosen, key])] : chosen.filter((k) => k !== key);
    store.save();
    go(route);
  };
  return card(title,
    h('p', {}, `One row for each of the ${recs.length} documents after merging and screening, with its BiblioVALOR id, DOI, title, year, authors, source, databases, citations, keywords and affiliations.`),
    h('div', { class: 'checks' }, h('label', {}, h('input', { type: 'checkbox', checked: !!add, onchange: (e) => { st.settings.policyExportOn = e.target.checked; store.save(); go(route); } }), 'Add empty columns for policy uptake, to fill in and upload again')),
    add ? h('div', { class: 'checks' }, POLICY_COLUMNS.map((c) => h('label', { title: c.help }, h('input', { type: 'checkbox', checked: chosen.includes(c.key), onchange: (e) => toggle(c.key, e.target.checked) }), `${c.label} (${c.key})`))) : null,
    h('div', { class: 'row' }, h('span', {}, add ? 'Template with the merged data:' : 'Merged data:'), exportButtons(add ? 'bibliovalor-policy-template.csv' : 'bibliovalor-merged.csv', csv, 'text/csv')),
    add ? h('ol', { class: 'small' },
      h('li', {}, 'Copy or download the file and open it in Excel, LibreOffice or Google Sheets.'),
      h('li', {}, 'Fill in the policy uptake columns for the documents you have data on. Leave a cell empty when you do not know; empty is not the same as 0.'),
      h('li', {}, 'Keep the bibliovalor_id and doi columns as they are, so each row finds its document. You can add columns of your own with numbers.'),
      h('li', {}, 'Save as CSV and upload it under Policy uptake data on the Weighted impact analysis screen.'),
      pd.filled ? h('li', {}, `Values you have already uploaded (${pd.filled} documents) are written into the file, so nothing is lost.`) : null,
    ) : null,
  );
}

/** Card for uploading the filled file and choosing which column measures policy uptake. */
export function policyUploadCard(go, route) {
  const st = store.state;
  const pd = policyData();
  const msg = h('p', { class: 'warn small' });
  const input = h('input', { type: 'file', accept: '.csv,.txt', class: 'hidden', onchange: async (e) => {
    const f = e.target.files[0];
    if (!f) return;
    const t = parsePolicyTable(await f.text());
    if (!t.numeric.length || !t.rows.length) {
      msg.textContent = t.warnings.join(' ') || 'No rows with numbers were found.';
      return;
    }
    const prefer = t.numeric.find((c) => c === 'policy_mentions') || t.numeric[0];
    st.policy = { name: f.name, map: {}, table: t, measure: prefer };
    store.changed('analysis');
    go(route);
  } });
  const sample = pd.name.startsWith('synthetic-');
  return card('Policy uptake data',
    pd.name
      ? h('div', {},
          h('p', {}, `Using ${pd.name}${sample ? ' (made-up counts that go with the sample)' : ''}: ${pd.matched} rows matched to documents${pd.unmatched ? `, ${pd.unmatched} did not match` : ''}; ${pd.filled} of ${records().length} documents (${pct(pd.filled / Math.max(1, records().length))}) have a value for the measure.`),
          pd.numeric.length > 1 ? field('Column used as the policy uptake measure', select(pd.numeric.map((c) => [c, POLICY_COLUMNS.find((x) => x.key === c)?.label ? `${POLICY_COLUMNS.find((x) => x.key === c).label} (${c})` : c]), pd.measure, (v) => { st.policy.measure = v; store.changed('analysis'); go(route); })) : h('p', { class: 'muted small' }, `Measure: ${pd.measure || 'policy mentions'}.`),
          pd.filled < records().length * 0.5 ? h('p', { class: 'muted small' }, 'Documents without a value count as 0 in the score. If many are simply not checked yet, say so when you report the results.') : null,
        )
      : h('p', {}, 'No policy uptake data yet. Without it, policy uptake is left out of the score.'),
    h('p', { class: 'muted small' }, 'Upload the template you filled in, or any CSV with a bibliovalor_id, DOI or title column and at least one column of numbers (for example an Overton or Altmetric export).'),
    h('div', { class: 'row' }, h('button', { class: 'btn small', onclick: () => input.click() }, pd.name ? 'Upload a new file' : 'Upload a filled file'), pd.name ? h('button', { class: 'btn small ghost', onclick: () => { st.policy = { name: '', map: {}, table: null, measure: '' }; store.changed('analysis'); go(route); } }, 'Remove') : null, input),
    msg,
  );
}
