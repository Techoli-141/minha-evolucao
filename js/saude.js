/* ============================================================
   saude.js — peso, cintura, dieta, macronutrientes, treino e corrida
   ============================================================ */
{
const DIETA = { ok: 'Dentro', parcial: 'Parcial', fora: 'Fora' };

// Ritmo em minutos por km (ex.: 6:24)
const pace = m => { let mm = Math.floor(m), ss = Math.round((m - mm) * 60); if (ss === 60) { mm++; ss = 0; } return `${mm}:${String(ss).padStart(2, '0')}`; };

function render() {
  window.renderTreino?.();
  const list = sortedEntries();
  const days = byDay(list);
  const t = today();

  // Lembrete
  const last = list.at(-1)?.date;
  const since = last ? diffDays(last, t) : null;
  const r = $('remind');
  if (since != null && since >= (cfg.days || 2)) { r.style.display = 'block'; r.textContent = `Já faz ${since} dias sem registro. Bora lançar o de hoje?`; }
  else r.style.display = 'none';

  // Macros de hoje × metas diárias
  const h = days[t] || { prot: 0, carb: 0, fat: 0, kcal: 0, water: 0 };
  const alvo = [['Calorias', h.kcal, cfg.kcalAlvo, 'kcal'], ['Proteína', h.prot, cfg.protAlvo, 'g'], ['Carboidrato', h.carb, cfg.carbAlvo, 'g'], ['Gordura', h.fat, cfg.fatAlvo, 'g']];
  const temAlvo = alvo.some(a => a[2]);
  $('macroHint').textContent = temAlvo ? 'Soma de tudo que você lançou hoje.' : 'Defina suas metas diárias de macros na engrenagem, no topo.';
  $('macros').innerHTML = alvo.map(([n, v, a, u]) => {
    const pct = a ? v / a * 100 : 0;
    const over = a && v > a * 1.05 && n !== 'Proteína';
    return barRow(n, pct, a ? `${fmt(v, 0)} / ${fmt(a, 0)} ${u}` : `${fmt(v, 0)} ${u}`, over ? 'over' : '');
  }).join('') + barRow('Água', h.water / 3 * 100, `${fmt(h.water)} L`);

  // Esta semana (segunda a domingo)
  const mon = mondayOf(t);
  const wk = Array.from({length: 7}, (_, i) => addDays(mon, i));
  const dd = wk.map(d => days[d]);
  $('wDiet').textContent = `${dd.filter(d => d?.diet === 'ok').length}/7`;
  $('wTrain').textContent = dd.reduce((s, d) => s + (d?.train || 0), 0);
  $('wKm').textContent = fmt(dd.reduce((s, d) => s + (d?.km || 0), 0));
  const ws = weightsOf(list);
  const before = ws.filter(e => e.date < mon).at(-1);
  const inWeek = ws.filter(e => e.date >= mon && e.date <= wk[6]).at(-1);
  if (before && inWeek) {
    const dv = inWeek.weight - before.weight;
    $('wDelta').textContent = (dv > 0 ? '+' : '') + fmt(dv);
    $('wDelta').className = dv > 0 ? 'up' : 'down';
  } else { $('wDelta').textContent = '–'; $('wDelta').className = ''; }
  $('days').innerHTML = wk.map((d, i) => {
    const x = days[d];
    const marks = [x?.train ? 'treino' : '', x?.km ? fmt(x.km) + ' km' : ''].filter(Boolean).join('<br>');
    return `<div class="day${d === t ? ' hoje' : ''}"><b>${SEMANA[(i + 1) % 7]}</b><i class="${x?.diet || ''}"></i>${marks || '&nbsp;'}</div>`;
  }).join('');

  // Km por mês no ano
  const year = new Date().getFullYear();
  const monthKm = Array(12).fill(0);
  for (const e of list) if (e.km && parseDay(e.date).getFullYear() === year) monthKm[parseDay(e.date).getMonth()] += e.km;
  const max = Math.max(...monthKm, 1);
  $('barsTitle').textContent = `Km por mês em ${year}`;
  $('kmBars').innerHTML = monthKm.map((k, i) => barRow(MESES[i], k / max * 100, `${fmt(k)} km`, i === new Date().getMonth() ? 'now' : '')).join('');

  drawWeight($('chartSaude'));

  // Histórico
  const rows = [...list].reverse();
  $('histWrap').innerHTML = rows.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Data</th><th>Peso</th><th>Dieta</th><th>Treino</th><th>Corrida</th><th>Observação</th><th></th></tr></thead><tbody>${
    rows.map(e => {
      const k = kcalOf(e);
      const macros = [e.prot ? 'P ' + fmt(e.prot, 0) : '', e.carb ? 'C ' + fmt(e.carb, 0) : '', e.fat ? 'G ' + fmt(e.fat, 0) : ''].filter(Boolean).join(' ');
      return `<tr><td>${esc(brDate(e.date))}</td>
      <td>${e.weight != null ? fmt(e.weight) + ' kg' : ''}${e.waist != null ? ' · cintura ' + fmt(e.waist) : ''}</td>
      <td>${e.diet ? DIETA[e.diet] || '' : ''}${macros ? ' · ' + macros : ''}${k ? ' · ' + fmt(k, 0) + ' kcal' : ''}${e.water ? ' · ' + fmt(e.water) + ' L' : ''}</td>
      <td>${esc(e.train || '')}${e.trainMin ? ' · ' + fmt(e.trainMin, 0) + ' min' : ''}</td>
      <td>${e.km ? fmt(e.km, 2) + ' km' : ''}${e.km && e.min ? ' · ' + pace(e.min / e.km) + ' /km' : ''}</td>
      <td>${esc(e.note)}</td><td><button class="ghost" data-del="${esc(e.id)}">Apagar</button></td></tr>`;
    }).join('')
  }</tbody></table></div>` : '<p class="empty">Nenhum registro ainda. Comece pelo seu peso de hoje.</p>';
}

/* ---------- Salvar um registro ---------- */
$('fDate').value = today();
$('fEntry').addEventListener('submit', ev => {
  ev.preventDefault();
  const e = {
    id: newId('e'),
    date: $('fDate').value || today(),
    weight: num($('fWeight').value),
    waist: num($('fWaist').value),
    diet: document.querySelector('input[name=diet]:checked')?.value || '',
    prot: num($('fProt').value),
    carb: num($('fCarb').value),
    fat: num($('fFat').value),
    kcal: num($('fKcal').value),
    water: num($('fWater').value),
    train: $('fTrain').value,
    trainMin: num($('fTrainMin').value),
    km: num($('fKm').value),
    min: num($('fMin').value),
    note: $('fNote').value.trim(),
    saved: Date.now()
  };
  const campos = ['weight', 'waist', 'diet', 'prot', 'carb', 'fat', 'kcal', 'water', 'train', 'km', 'note'];
  if (!campos.some(k => e[k])) { $('status').textContent = 'Preencha pelo menos uma coisa: peso, dieta, macros, treino ou corrida.'; return; }
  entries.push(e);
  $('status').textContent = store.saveEntries() ? 'Registro salvo.' : 'Não consegui salvar. O armazenamento pode estar cheio.';
  ['fWeight', 'fWaist', 'fProt', 'fCarb', 'fFat', 'fKcal', 'fWater', 'fTrainMin', 'fKm', 'fMin', 'fNote'].forEach(id => $(id).value = '');
  $('fTrain').value = '';
  $('dNone').checked = true;
  render();
});

$('histWrap').addEventListener('click', ev => {
  const b = ev.target.closest('[data-del]');
  if (!b || !confirmTap(b)) return;
  entries = entries.filter(e => e.id !== b.dataset.del);
  store.saveEntries();
  render();
});

const saudeObserver = new ResizeObserver(() => drawWeight($('chartSaude')));
saudeObserver.observe($('chartSaude'));

AREAS.saude = {
  nome: 'Saúde', cor: '#4fd18b', desc: 'Peso, dieta, macros, treino e corrida',
  render,
  resumo() {
    const w = weightsOf(sortedEntries()).at(-1);
    return w ? `Último peso: ${fmt(w.weight)} kg (${brShort(w.date)})` : 'Nenhum registro ainda';
  }
};
}
