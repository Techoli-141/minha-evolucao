/* ============================================================
   app.js — navegação entre áreas, modo foco, configurações,
   notificações e backup. É o último arquivo a carregar.
   ============================================================ */
{
const ORDEM = ['saude', 'desafios', 'metas', 'financeiro'];
let atual = 'inicio';

/* ---------- Modo foco ----------
   Guarda {area, desde}. Com foco ligado, as outras áreas ficam
   escondidas da navegação e, para sair, é preciso confirmar
   e esperar alguns segundos (um pequeno freio contra a distração). */
let foco = read('evo.focus', null);
const setFoco = f => { foco = f; write('evo.focus', f); };

/* ---------- Mostrar uma área ---------- */
function show(area, push = true) {
  if (!['inicio', 'config', ...ORDEM].includes(area)) area = 'inicio';
  if (foco && ORDEM.includes(area) && area !== foco.area) return pedirSaida(area);
  atual = area;
  document.querySelectorAll('main[data-area]').forEach(m => m.hidden = m.dataset.area !== area);
  $('areaName').textContent = area === 'inicio' ? 'Minha evolução' : area === 'config' ? 'Configurações' : AREAS[area].nome;
  $('bBack').hidden = area === 'inicio';
  if (push && location.hash.slice(1) !== area) history.replaceState(null, '', area === 'inicio' ? location.pathname : '#' + area);
  if (area === 'inicio') renderHome();
  else if (area === 'config') renderConfig();
  else AREAS[area].render();
  renderNav();
  scrollTo(0, 0);
}

function renderNav() {
  const itens = ['inicio', ...ORDEM.filter(a => !foco || a === foco.area)];
  $('nav').innerHTML = itens.map(a => `<button type="button" data-go="${a}" class="${a === atual ? 'on' : ''}">
    <svg><use href="#i-${a === 'inicio' ? 'home' : a}"/></svg>${a === 'inicio' ? 'Início' : AREAS[a].nome}</button>`).join('');
  $('focusTag').hidden = !foco;
  if (foco) $('focusTag').textContent = 'Foco: ' + AREAS[foco.area].nome;
}

function renderHome() {
  $('tiles').innerHTML = ORDEM.map(a => {
    const A = AREAS[a];
    const cls = foco ? (foco.area === a ? 'focused' : 'locked') : '';
    return `<button type="button" class="tile ${cls}" data-go="${a}" style="--c:${A.cor}">
      <svg><use href="#i-${a}"/></svg><b>${A.nome}</b><span>${esc(A.resumo())}</span></button>`;
  }).join('');
  if (foco) {
    const dias = diffDays(foco.desde, today());
    $('homeSub').textContent = `Você está focado em ${AREAS[foco.area].nome}. O resto pode esperar.`;
    $('focusBox').innerHTML = `<h3>Modo foco ligado</h3><p>Focado em ${esc(AREAS[foco.area].nome)} ${dias ? `há ${dias} dia${dias > 1 ? 's' : ''}` : 'desde hoje'}. As outras áreas ficam escondidas.</p>
      <div class="chips"><button type="button" class="acc" data-go="${foco.area}">Abrir ${esc(AREAS[foco.area].nome)}</button><button type="button" class="ghost" id="bSairFoco">Sair do foco</button></div>`;
  } else {
    $('homeSub').textContent = 'Escolha uma área da sua vida para desenvolver.';
    $('focusBox').innerHTML = `<h3>Modo foco</h3><p>Escolha uma área para focar. As outras somem da navegação até você decidir sair.</p>
      <div class="chips">${ORDEM.map(a => `<button type="button" class="ghost" data-focus="${a}">Focar em ${AREAS[a].nome}</button>`).join('')}</div>`;
  }
}

/* ---------- Sair do foco: confirma e espera 5 segundos ---------- */
let contagem = null;
function pedirSaida(destino) {
  const nome = AREAS[foco.area].nome;
  $('dlgText').textContent = destino
    ? `Você escolheu focar em ${nome}. Abrir ${AREAS[destino].nome} agora vai tirar você do foco. Tem certeza?`
    : `Você escolheu focar em ${nome}. Quer mesmo sair do foco?`;
  const yes = $('dlgYes');
  let s = 5;
  yes.disabled = true;
  yes.textContent = `Sair do foco (${s})`;
  clearInterval(contagem);
  contagem = setInterval(() => {
    s--;
    if (s > 0) yes.textContent = `Sair do foco (${s})`;
    else { clearInterval(contagem); yes.disabled = false; yes.textContent = 'Sair do foco'; }
  }, 1000);
  yes.onclick = () => { $('dlg').close(); setFoco(null); show(destino || 'inicio'); };
  $('dlg').showModal();
}
$('dlgNo').addEventListener('click', () => { clearInterval(contagem); $('dlg').close(); });

/* ---------- Cliques de navegação (delegados) ---------- */
document.addEventListener('click', ev => {
  const go = ev.target.closest('[data-go]');
  if (go) return show(go.dataset.go);
  const f = ev.target.closest('[data-focus]');
  if (f) { setFoco({ area: f.dataset.focus, desde: today() }); return show(f.dataset.focus); }
  if (ev.target.closest('#bSairFoco')) return pedirSaida(null);
});
$('bBack').addEventListener('click', () => show('inicio'));
$('bConfig').addEventListener('click', () => show('config'));
addEventListener('hashchange', () => show(location.hash.slice(1) || 'inicio', false));

/* ---------- Configurações ---------- */
function renderConfig() {
  $('cKcal').value = cfg.kcalAlvo ?? '';
  $('cProt').value = cfg.protAlvo ?? '';
  $('cCarb').value = cfg.carbAlvo ?? '';
  $('cFat').value = cfg.fatAlvo ?? '';
  $('cHeight').value = cfg.height ?? '';
  $('cDays').value = cfg.days ?? 2;
  notifInfo();
}
$('fMacro').addEventListener('submit', ev => {
  ev.preventDefault();
  cfg = { ...cfg, kcalAlvo: num($('cKcal').value), protAlvo: num($('cProt').value), carbAlvo: num($('cCarb').value),
          fatAlvo: num($('cFat').value), height: num($('cHeight').value), days: num($('cDays').value) || 2 };
  $('cfgStatus').textContent = store.saveCfg() ? 'Configurações salvas.' : 'Não consegui salvar.';
});

/* ---------- Notificações ---------- */
let swReg = null;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then(r => { swReg = r; }).catch(() => {});

function notifInfo(msg) {
  const ok = 'Notification' in window;
  const st = ok ? Notification.permission : 'indisponível';
  $('notifStatus').textContent = msg || (st === 'granted' ? 'Lembretes ativados. Você recebe um aviso quando passar dos dias sem registro de saúde.'
    : st === 'denied' ? 'Notificações bloqueadas. Libere nas configurações do navegador para este site.'
    : ok ? 'Toque em "Ativar lembretes" para receber avisos no celular.' : 'Este navegador não mostra notificações.');
  $('bNotif').style.display = st === 'granted' ? 'none' : '';
}

async function pedirSync() {
  // Pede ao Chrome para acordar o app de tempos em tempos (cerca de 1x por dia)
  try { await (swReg || await navigator.serviceWorker.ready).periodicSync?.register('lembrete', { minInterval: 12 * 60 * 60 * 1000 }); } catch {}
}
$('bNotif').addEventListener('click', async () => {
  if (!('Notification' in window)) return notifInfo();
  if (await Notification.requestPermission() === 'granted') await pedirSync();
  notifInfo();
});
$('bTest').addEventListener('click', async () => {
  if (window.Notification?.permission !== 'granted') return notifInfo('Ative os lembretes primeiro.');
  (swReg || await navigator.serviceWorker.ready).showNotification('Minha evolução', { body: 'Assim vão chegar seus lembretes!', icon: 'icon-192.png', badge: 'icon-192.png' });
});

function checkOverdue() {
  if (window.Notification?.permission !== 'granted') return;
  pedirSync();
  const last = entries.map(e => e.date).sort().at(-1);
  const d = last ? diffDays(last, today()) : null;
  if (d == null || d < (cfg.days || 2) || localStorage.getItem('evo.notified') === today()) return;
  localStorage.setItem('evo.notified', today());
  navigator.serviceWorker?.ready.then(r => r.showNotification('Minha evolução', { body: `Já faz ${d} dias sem registro. Bora lançar o de hoje?`, icon: 'icon-192.png' }));
}

/* ---------- Backup de tudo (os dados moram só neste aparelho) ---------- */
$('bExport').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify({ versao: 3, entries, cfg, metas, fin }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `minha-evolucao-${today()}.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

$('fImport').addEventListener('change', async ev => {
  const f = ev.target.files[0];
  if (!f) return;
  try {
    const d = JSON.parse(await f.text());
    if (!Array.isArray(d.entries)) throw 0;
    // Junta sem duplicar: só entra o que tiver um id novo
    const junta = (atuais, novos) => { const ids = new Set(atuais.map(x => x.id)); return atuais.concat((novos || []).filter(x => x && x.id && !ids.has(x.id))); };
    entries = junta(entries, d.entries.filter(e => e.date));
    metas = junta(metas, d.metas);
    fin = junta(fin, (d.fin || []).filter(x => x.date && x.value));
    if (d.cfg) cfg = { ...cfg, ...d.cfg };
    store.saveEntries(); store.saveCfg(); store.saveMetas(); store.saveFin();
    renderConfig();
    notifInfo('Backup restaurado.');
  } catch { notifInfo('Esse arquivo não parece um backup do app.'); }
  ev.target.value = '';
});

/* ---------- Início ---------- */
store.load();
shareWithSW();
let pedido = location.hash.slice(1);
if (foco && ORDEM.includes(pedido) && pedido !== foco.area) pedido = foco.area;
show(pedido || (foco ? foco.area : 'inicio'));
checkOverdue();
}
