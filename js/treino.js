/* ============================================================
   treino.js — ficha de treino de segunda a sexta
   Aparece no topo da área Saúde: mostra o treino do dia, deixa
   marcar cada exercício, anotar a carga e registrar o treino.

   Para mudar a ficha, edite a lista PLANO abaixo:
   [nome, séries x repetições, observação opcional]
   ============================================================ */
const PLANO = {
  1: { nome: 'Peito e tríceps', tipo: 'Musculação', ex: [
    ['Supino reto com barra', '4 × 6–8', 'descanso 2 min'],
    ['Supino inclinado com halteres', '3 × 8–10'],
    ['Crucifixo na máquina (peck deck)', '3 × 12'],
    ['Paralelas (mergulho)', '3 × até 2 antes da falha'],
    ['Tríceps na polia com corda', '3 × 12'],
    ['Tríceps francês com halter', '3 × 10'],
    ['Elevação de pernas na barra', '3 × 12', 'abdômen'],
    ['Prancha', '3 × 45 s', 'abdômen'] ] },
  2: { nome: 'Costas e bíceps', tipo: 'Musculação', ex: [
    ['Barra fixa (ou puxada na frente)', '4 × 6–10', 'descanso 2 min'],
    ['Remada curvada com barra', '4 × 8'],
    ['Remada unilateral com halter', '3 × 10 cada lado'],
    ['Pulldown com braço estendido', '3 × 12'],
    ['Rosca direta com barra', '3 × 10'],
    ['Rosca martelo', '3 × 12'],
    ['Corrida leve', '20–30 min', 'depois do treino, ritmo de conversa'] ] },
  3: { nome: 'Pernas', tipo: 'Musculação', ex: [
    ['Agachamento livre', '4 × 6–8', 'descanso 2–3 min'],
    ['Leg press', '3 × 10–12'],
    ['Cadeira extensora', '3 × 12–15'],
    ['Stiff', '3 × 10'],
    ['Mesa flexora', '3 × 12'],
    ['Panturrilha em pé', '4 × 15'],
    ['Abdominal na polia (crunch)', '3 × 15', 'abdômen'],
    ['Prancha lateral', '3 × 30 s cada lado', 'abdômen'] ] },
  4: { nome: 'Ombros e trapézio', tipo: 'Musculação', ex: [
    ['Desenvolvimento militar com barra', '4 × 6–8', 'descanso 2 min'],
    ['Elevação lateral com halteres', '4 × 12–15'],
    ['Crucifixo inverso', '3 × 15'],
    ['Face pull na polia', '3 × 15'],
    ['Encolhimento com halteres', '3 × 12'],
    ['Corrida leve', '20–30 min', 'depois do treino, ritmo de conversa'] ] },
  5: { nome: 'Corpo todo + abdômen', tipo: 'Funcional / HIIT', ex: [
    ['Levantamento terra', '3 × 5', 'descanso 2–3 min'],
    ['Supino inclinado com barra', '3 × 8'],
    ['Puxada na frente', '3 × 10'],
    ['Afundo com halteres', '3 × 10 cada perna'],
    ['Roda abdominal', '3 × 10', 'abdômen'],
    ['Abdominal bicicleta', '3 × 20', 'abdômen'],
    ['Prancha', '3 × 60 s', 'abdômen'],
    ['HIIT na esteira ou bike', '10–15 min', '30 s forte / 60 s leve'] ] }
};
const DIAS_TREINO = { 1: 'Seg', 2: 'Ter', 3: 'Qua', 4: 'Qui', 5: 'Sex' };

{
// Dia escolhido nas abas (começa no dia de hoje; no fim de semana, segunda)
let dia = null;
const hojeNum = () => new Date().getDay();
const exKey = nome => nome.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-');

// Marcações de hoje e cargas ficam no aparelho
const getChecks = () => { const c = read('evo.treinoCheck', {}); return c.date === today() ? c : { date: today(), feitos: {} }; };
const cargas = () => read('evo.cargas', {});

window.renderTreino = function () {
  const h = hojeNum();
  if (dia == null) dia = PLANO[h] ? h : 1;
  const T = PLANO[dia];
  const checks = getChecks();
  const cg = cargas();
  const ehHoje = dia === h;
  const feitos = ehHoje ? (checks.feitos[dia] || []) : [];
  const jaRegistrado = ehHoje && entries.some(e => e.date === today() && e.treinoDia === dia);

  $('treinoTabs').innerHTML = Object.entries(DIAS_TREINO).map(([n, l]) =>
    `<label><input type="radio" name="tdia" value="${n}" ${+n === dia ? 'checked' : ''}><span>${l}${+n === h ? ' · hoje' : ''}</span></label>`).join('');
  $('treinoTitulo').textContent = T.nome;
  $('treinoInfo').textContent = ehHoje ? `${feitos.length} de ${T.ex.length} feitos hoje.`
    : PLANO[h] ? 'Prévia de outro dia.'
    : 'Hoje é fim de semana: descanso, ou uma corrida mais longa e tranquila. Abaixo, a prévia da semana.';
  $('treinoLista').innerHTML = T.ex.map(([nome, sr, obs], i) => {
    const k = exKey(nome);
    const ok = feitos.includes(i);
    const semCarga = /corrida|prancha|hiit|bicicleta|elevação de pernas|paralelas|barra fixa|roda/i.test(nome);
    return `<div class="ex${ok ? ' feito' : ''}">
      <label class="exchk"><input type="checkbox" data-ex="${i}" ${ok ? 'checked' : ''} ${ehHoje ? '' : 'disabled'}><span><b>${esc(nome)}</b><em>${esc(sr)}${obs ? ' · ' + esc(obs) : ''}</em></span></label>
      ${semCarga ? '' : `<label class="carga">kg<input type="number" step="0.5" min="0" inputmode="decimal" data-carga="${k}" value="${cg[k] ?? ''}" aria-label="Carga de ${esc(nome)}"></label>`}
    </div>`;
  }).join('');
  $('bTreinoFeito').hidden = !ehHoje;
  $('bTreinoFeito').disabled = jaRegistrado;
  $('bTreinoFeito').textContent = jaRegistrado ? 'Treino de hoje registrado' : 'Registrar treino de hoje';
};

$('treinoTabs').addEventListener('change', ev => { dia = +ev.target.value; renderTreino(); });

$('treinoLista').addEventListener('change', ev => {
  const chk = ev.target.closest('[data-ex]');
  if (chk) {
    const c = getChecks();
    const l = new Set(c.feitos[dia] || []);
    chk.checked ? l.add(+chk.dataset.ex) : l.delete(+chk.dataset.ex);
    c.feitos[dia] = [...l];
    write('evo.treinoCheck', c);
    return renderTreino();
  }
  const cg = ev.target.closest('[data-carga]');
  if (cg) { const all = cargas(); const v = num(cg.value); if (v == null) delete all[cg.dataset.carga]; else all[cg.dataset.carga] = v; write('evo.cargas', all); }
});

// Cria um registro de treino em Saúde, com o nome do treino do dia
$('bTreinoFeito').addEventListener('click', () => {
  const T = PLANO[dia];
  const feitos = (getChecks().feitos[dia] || []).length;
  entries.push({ id: newId('e'), date: today(), train: T.tipo, treinoDia: dia,
                 note: `${T.nome} (${feitos}/${T.ex.length} exercícios)`, saved: Date.now() });
  store.saveEntries();
  AREAS.saude.render();
});
}
