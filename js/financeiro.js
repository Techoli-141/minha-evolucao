/* ============================================================
   financeiro.js — entradas e gastos, resumo por mês e categoria
   ============================================================ */
{
const CATS = {
  out: ['Alimentação', 'Mercado', 'Transporte', 'Casa', 'Contas', 'Saúde', 'Academia', 'Lazer', 'Compras', 'Peças de PC', 'Outros'],
  in: ['Salário', 'Montagem de PC', 'Vendas', 'Freelas', 'Outros']
};
let mes = today().slice(0, 7); // mês visível, ex.: "2026-12"

function fillCats() {
  const tipo = document.querySelector('input[name=ftype]:checked').value;
  $('fiCat').innerHTML = CATS[tipo].map(c => `<option>${c}</option>`).join('');
}

function render() {
  const [y, m] = mes.split('-').map(Number);
  $('finMonthTitle').textContent = `${MESES_LONGOS[m - 1]} de ${y}`;
  const list = fin.filter(f => f.date.startsWith(mes)).sort((a, b) => b.date.localeCompare(a.date));
  const ent = list.filter(f => f.type === 'in').reduce((s, f) => s + f.value, 0);
  const sai = list.filter(f => f.type === 'out').reduce((s, f) => s + f.value, 0);
  $('fIn').textContent = brl(ent);
  $('fOut').textContent = brl(sai);
  $('fBal').textContent = brl(ent - sai);
  $('fBal').className = ent - sai < 0 ? 'up' : 'down';

  // Gastos por categoria, do maior para o menor
  const porCat = {};
  for (const f of list) if (f.type === 'out') porCat[f.cat] = (porCat[f.cat] || 0) + f.value;
  const cats = Object.entries(porCat).sort((a, b) => b[1] - a[1]);
  const max = cats[0]?.[1] || 1;
  $('catBars').innerHTML = cats.length ? cats.map(([c, v]) => barRow(c, v / max * 100, brl(v))).join('') : '<p class="empty">Sem gastos neste mês.</p>';

  $('finList').innerHTML = list.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Data</th><th>Descrição</th><th>Valor</th><th></th></tr></thead><tbody>${
    list.map(f => `<tr><td>${esc(brShort(f.date))}</td><td>${esc(f.desc || f.cat)}${f.desc ? `<br><span class="status">${esc(f.cat)}</span>` : ''}</td>
      <td class="${f.type === 'in' ? 'down' : 'up'}">${f.type === 'in' ? '+' : '−'} ${esc(brl(f.value))}</td>
      <td><button class="ghost" data-del="${esc(f.id)}">Apagar</button></td></tr>`).join('')
  }</tbody></table></div>` : '<p class="empty">Nenhum lançamento neste mês.</p>';
}

document.querySelectorAll('input[name=ftype]').forEach(r => r.addEventListener('change', fillCats));
fillCats();
$('fiDate').value = today();

$('fFin').addEventListener('submit', ev => {
  ev.preventDefault();
  const value = num($('fiValue').value);
  if (!value || value <= 0) { $('finStatus').textContent = 'Informe um valor maior que zero.'; return; }
  const f = { id: newId('f'), date: $('fiDate').value || today(), type: document.querySelector('input[name=ftype]:checked').value,
              cat: $('fiCat').value, value, desc: $('fiDesc').value.trim() };
  fin.push(f);
  $('finStatus').textContent = store.saveFin() ? 'Lançamento salvo.' : 'Não consegui salvar.';
  $('fiValue').value = ''; $('fiDesc').value = '';
  mes = f.date.slice(0, 7);
  render();
});

const mudaMes = n => { const [y, m] = mes.split('-').map(Number); const d = new Date(y, m - 1 + n, 1); mes = ymd(d).slice(0, 7); render(); };
$('bPrevM').addEventListener('click', () => mudaMes(-1));
$('bNextM').addEventListener('click', () => mudaMes(1));

$('finList').addEventListener('click', ev => {
  const b = ev.target.closest('[data-del]');
  if (!b || !confirmTap(b)) return;
  fin = fin.filter(f => f.id !== b.dataset.del);
  store.saveFin();
  render();
});

AREAS.financeiro = {
  nome: 'Financeiro', cor: '#ff7a1a', desc: 'Entradas, gastos e saldo do mês',
  render,
  resumo() {
    const m = today().slice(0, 7);
    const l = fin.filter(f => f.date.startsWith(m));
    if (!l.length) return 'Nenhum lançamento este mês';
    const s = l.reduce((a, f) => a + (f.type === 'in' ? f.value : -f.value), 0);
    return `Saldo do mês: ${brl(s)}`;
  }
};
}
