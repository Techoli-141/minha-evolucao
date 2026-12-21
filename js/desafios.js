/* ============================================================
   desafios.js — o desafio de peso com prazo (a aposta!)
   Os dados vêm dos registros de Saúde; aqui só se compara com o plano.
   ============================================================ */
{
function render() {
  const list = sortedEntries();
  const ws = weightsOf(list);
  const now = ws.at(-1)?.weight ?? null;
  const cur = now ?? cfg.start;
  const t = today();
  const left = diffDays(t, cfg.deadline);

  $('dTitle').textContent = `Desafio: ${fmt(cfg.goal, cfg.goal % 1 ? 1 : 0)} kg`;
  $('dHeadline').innerHTML = left >= 0
    ? `Faltam <b>${left}</b> dias, até ${esc(brDate(cfg.deadline))}.`
    : `O desafio terminou em ${esc(brDate(cfg.deadline))}.`;
  $('sNow').textContent = fmt(now);
  const falta = cur - cfg.goal;
  $('sLeft').textContent = falta > 0 ? fmt(falta) : '0';
  $('sPace').textContent = falta > 0 && left > 0 ? fmt(falta / (left / 7), 2) : '–';
  const waists = list.filter(e => e.waist != null);
  const w0 = waists[0]?.waist, w1 = waists.at(-1)?.waist;
  $('sWaist').textContent = w1 != null ? fmt(w1) : '–';
  $('sWaistLbl').textContent = w0 != null && w1 != null && w0 !== w1 ? `cintura (cm), ${fmt(w0 - w1)} a menos` : 'cintura (cm)';

  const p = Math.max(0, Math.min(100, (cfg.start - cur) / ((cfg.start - cfg.goal) || 1) * 100));
  $('goalBar').style.width = p + '%';
  if (now == null) {
    $('goalTxt').textContent = `Plano: de ${fmt(cfg.start)} kg para ${fmt(cfg.goal)} kg. Registre seu peso em Saúde para acompanhar.`;
  } else if (falta <= 0) {
    $('goalTxt').innerHTML = `<span class="pill">Meta alcançada!</span> Agora é manter.`;
  } else {
    const lw = ws.at(-1);
    const dif = lw.weight - planned(lw.date);
    const tag = dif <= 0.2 ? 'No ritmo' : dif <= 1 ? 'Um pouco atrás' : 'Atrás do plano';
    $('goalTxt').innerHTML = `<span class="pill">${tag}</span> ${Math.round(p)}% do caminho. ` +
      (dif > 0.2 ? `Você está ${esc(fmt(dif))} kg acima do plano para ${esc(brShort(lw.date))}.` : `O plano para ${esc(brShort(lw.date))} era ${esc(fmt(planned(lw.date)))} kg.`);
  }

  drawWeight($('chartDesafio'));

  // Uma linha por semana do desafio
  const days = byDay(list);
  const rows = [];
  for (let s = mondayOf(cfg.startDate), n = 1; s <= cfg.deadline && n <= 60; s = addDays(s, 7), n++) {
    const ds = Array.from({length: 7}, (_, i) => addDays(s, i));
    const dd = ds.map(d => days[d]).filter(Boolean);
    const wk = ws.filter(e => e.date >= s && e.date <= ds[6]);
    rows.push({ n, s, end: ds[6], atual: t >= s && t <= ds[6], futura: s > t,
      dieta: dd.filter(d => d.diet === 'ok').length, treinos: dd.reduce((a, d) => a + d.train, 0),
      km: dd.reduce((a, d) => a + d.km, 0),
      avg: wk.length ? wk.reduce((a, e) => a + e.weight, 0) / wk.length : null,
      plano: planned(ds[6] > cfg.deadline ? cfg.deadline : ds[6]) });
  }
  $('weeksWrap').innerHTML = `<div class="scroll"><table class="stack"><thead><tr><th>Semana</th><th>Dieta dentro</th><th>Treinos</th><th>Corrida</th><th>Peso médio</th><th>Plano no fim</th></tr></thead><tbody>${
    rows.map(r => `<tr class="${r.atual ? 'atual' : ''}"><td>${r.n} · ${esc(brShort(r.s))} a ${esc(brShort(r.end))}</td><td>${r.futura ? '' : r.dieta + '/7'}</td><td>${r.futura ? '' : r.treinos}</td><td>${r.futura ? '' : fmt(r.km) + ' km'}</td><td>${r.avg != null ? fmt(r.avg) + ' kg' : ''}</td><td>${fmt(r.plano)} kg</td></tr>`).join('')
  }</tbody></table></div>`;

  $('gStart').value = cfg.start ?? '';
  $('gStartDate').value = cfg.startDate ?? '';
  $('gWeight').value = cfg.goal ?? '';
  $('gEnd').value = cfg.deadline ?? '';
}

$('fGoal').addEventListener('submit', ev => {
  ev.preventDefault();
  const novo = {
    start: num($('gStart').value) ?? PADRAO.start,
    startDate: $('gStartDate').value || PADRAO.startDate,
    goal: num($('gWeight').value) ?? PADRAO.goal,
    deadline: $('gEnd').value || PADRAO.deadline
  };
  if (novo.deadline <= novo.startDate) { $('goalStatus').textContent = 'A data limite precisa ser depois da data de início.'; return; }
  cfg = { ...cfg, ...novo };
  $('goalStatus').textContent = store.saveCfg() ? 'Desafio salvo.' : 'Não consegui salvar.';
  render();
});

const desafioObserver = new ResizeObserver(() => drawWeight($('chartDesafio')));
desafioObserver.observe($('chartDesafio'));

AREAS.desafios = {
  nome: 'Desafios', cor: '#f4c542', desc: 'A aposta: peso com prazo',
  render,
  resumo() {
    const left = diffDays(today(), cfg.deadline);
    return left >= 0 ? `${fmt(cfg.goal, 0)} kg · faltam ${left} dias` : 'Desafio encerrado';
  }
};
}
