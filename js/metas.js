/* ============================================================
   metas.js — metas de qualquer área, com valor alvo e progresso
   ============================================================ */
{
const NOMES = { saude: 'Saúde', financeiro: 'Financeiro', desafios: 'Desafios', pessoal: 'Pessoal' };

function render() {
  const t = today();
  // Abertas primeiro, depois pelo prazo mais próximo
  const list = [...metas].sort((a, b) => (a.done - b.done) || (a.deadline || '9999').localeCompare(b.deadline || '9999'));
  $('metaCards').innerHTML = list.length ? list.map(m => {
    const pct = m.target ? Math.min(100, (m.current || 0) / m.target * 100) : (m.done ? 100 : 0);
    const prazo = m.deadline ? (diffDays(t, m.deadline) >= 0 ? `faltam ${diffDays(t, m.deadline)} dias` : 'prazo passou') : 'sem prazo';
    const valor = m.target ? `${fmt(m.current || 0, (m.current || 0) % 1 ? 1 : 0)} de ${fmt(m.target, m.target % 1 ? 1 : 0)} ${esc(m.unit || '')}` : '';
    return `<div class="mcard${m.done ? ' done' : ''}">
      <h3>${esc(m.title)}</h3>
      <span class="meta-l">${esc(NOMES[m.area] || m.area)} · ${esc(prazo)}${valor ? ' · ' + valor : ''}</span>
      <div class="goal" style="margin:0"><i style="width:${pct}%"></i></div>
      <div class="row">
        ${m.target && !m.done ? `<input type="number" step="any" inputmode="decimal" id="add-${esc(m.id)}" placeholder="somar ao progresso" aria-label="Valor para somar">
        <button type="button" data-add="${esc(m.id)}">Somar</button>` : ''}
        <button type="button" class="ghost" data-done="${esc(m.id)}">${m.done ? 'Reabrir' : 'Concluir'}</button>
        <button type="button" class="ghost" data-del="${esc(m.id)}">Apagar</button>
      </div>
    </div>`;
  }).join('') : '<p class="empty">Nenhuma meta ainda. Crie a primeira acima.</p>';
}

$('fMeta').addEventListener('submit', ev => {
  ev.preventDefault();
  const title = $('mTitle').value.trim();
  if (!title) return;
  metas.push({ id: newId('m'), title, area: $('mArea').value, target: num($('mTarget').value), current: 0,
               unit: $('mUnit').value.trim(), deadline: $('mDeadline').value || null, done: false, created: today() });
  store.saveMetas();
  ['mTitle', 'mTarget', 'mUnit', 'mDeadline'].forEach(id => $(id).value = '');
  render();
});

$('metaCards').addEventListener('click', ev => {
  const b = ev.target.closest('button');
  if (!b) return;
  const id = b.dataset.add || b.dataset.done || b.dataset.del;
  const m = metas.find(x => x.id === id);
  if (!m) return;
  if (b.dataset.add) {
    const v = num(document.getElementById('add-' + id)?.value);
    if (v == null) return;
    m.current = (m.current || 0) + v;
    if (m.target && m.current >= m.target) m.done = true;
  } else if (b.dataset.done) {
    m.done = !m.done;
  } else if (b.dataset.del) {
    if (!confirmTap(b)) return;
    metas = metas.filter(x => x.id !== id);
  }
  store.saveMetas();
  render();
});

AREAS.metas = {
  nome: 'Metas', cor: '#4fb3e8', desc: 'Objetivos de qualquer área',
  render,
  resumo() {
    const abertas = metas.filter(m => !m.done).length;
    return metas.length ? `${abertas} em andamento · ${metas.length - abertas} concluídas` : 'Nenhuma meta ainda';
  }
};
}
