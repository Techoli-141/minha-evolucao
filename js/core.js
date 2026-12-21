/* ============================================================
   core.js — a base do app. Tudo aqui é usado pelas áreas.

   DADOS (todos salvos no próprio celular, em localStorage):
   - entries: registros de saúde
       {id, date, weight, waist, diet, prot, carb, fat, kcal, water,
        train, trainMin, km, min, note, saved}
   - cfg: configurações e o desafio
       {start, startDate, goal, deadline, height, days,
        kcalAlvo, protAlvo, carbAlvo, fatAlvo}
   - metas: [{id, title, area, target, current, unit, deadline, done}]
   - fin:   [{id, date, type: 'in'|'out', cat, value, desc}]

   Cada área (saude.js, desafios.js…) se registra em AREAS com:
     nome, descrição, cor, render() e resumo() para a tela inicial.
   ============================================================ */

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num = v => { const n = parseFloat(String(v ?? '').replace(',', '.')); return isFinite(n) ? n : null; };
const fmt = (n, d = 1) => n == null ? '–' : n.toLocaleString('pt-BR', {minimumFractionDigits: d, maximumFractionDigits: d});
const brl = n => (n ?? 0).toLocaleString('pt-BR', {style: 'currency', currency: 'BRL'});
const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

const MESES = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
const MESES_LONGOS = ['janeiro','fevereiro','março','abril','maio','junho','julho','agosto','setembro','outubro','novembro','dezembro'];
const SEMANA = ['dom','seg','ter','qua','qui','sex','sáb'];

/* ---------- Datas (sempre no fuso local, formato "2026-12-21") ---------- */
const ymd = d => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const today = () => ymd(new Date());
const parseDay = s => { const [y,m,d] = s.split('-').map(Number); return new Date(y, m-1, d); };
const addDays = (s, n) => { const d = parseDay(s); d.setDate(d.getDate() + n); return ymd(d); };
const diffDays = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 864e5);
const brDate = s => parseDay(s).toLocaleDateString('pt-BR');
const brShort = s => parseDay(s).toLocaleDateString('pt-BR', {day: '2-digit', month: '2-digit'});
const mondayOf = s => addDays(s, -((parseDay(s).getDay() + 6) % 7)); // semana começa na segunda

/* ---------- Estado ---------- */
const PADRAO = { start: 90, startDate: '2026-12-21', goal: 80, deadline: '2027-02-28', height: null, days: 2,
                 kcalAlvo: 2100, protAlvo: null, carbAlvo: null, fatAlvo: null };
let entries = [];
let cfg = { ...PADRAO };
let metas = [];
let fin = [];

const read = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch { return fallback; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };

const store = {
  load() {
    entries = read('evo.entries', []);
    if (!Array.isArray(entries)) entries = [];
    const saved = read('evo.cfg', null);
    if (saved) cfg = { ...PADRAO, ...Object.fromEntries(Object.entries(saved).filter(([k, v]) => v != null && k in PADRAO)) };
    if (!saved?.deadline) cfg.goal = PADRAO.goal; // meta da 1ª versão: assume o desafio
    if (saved && !('kcalAlvo' in saved)) cfg.kcalAlvo = PADRAO.kcalAlvo; // meta de 2.100 kcal por dia
    metas = read('evo.metas', []);
    fin = read('evo.fin', []);
  },
  saveEntries() { const ok = write('evo.entries', entries); shareWithSW(); return ok; },
  saveCfg() { const ok = write('evo.cfg', cfg); shareWithSW(); return ok; },
  saveMetas() { return write('evo.metas', metas); },
  saveFin() { return write('evo.fin', fin); }
};

/* O service worker não enxerga o localStorage. Por isso guardamos
   a data do último registro de saúde num cache, que ele consegue ler. */
async function shareWithSW() {
  try {
    const last = entries.map(e => e.date).sort().at(-1) || null;
    const c = await caches.open('evo-info');
    await c.put('info', new Response(JSON.stringify({ last, days: cfg.days || 2 })));
  } catch {}
}

/* ---------- Cálculos de saúde usados por várias áreas ---------- */
function sortedEntries() {
  return [...entries].sort((a, b) => a.date.localeCompare(b.date) || (a.saved || 0) - (b.saved || 0));
}
const weightsOf = list => list.filter(e => e.weight != null);

// Kcal de um registro: a digitada, ou calculada pelos macros (4/4/9)
const kcalOf = e => e.kcal ?? ((e.prot || e.carb || e.fat) ? (e.prot || 0) * 4 + (e.carb || 0) * 4 + (e.fat || 0) * 9 : null);

// Junta os registros de cada dia num resumo só
function byDay(list) {
  const m = {};
  for (const e of list) {
    const d = m[e.date] ||= { date: e.date, weight: null, waist: null, diet: '', train: 0, km: 0, prot: 0, carb: 0, fat: 0, kcal: 0, water: 0 };
    if (e.weight != null) d.weight = e.weight;
    if (e.waist != null) d.waist = e.waist;
    if (e.diet) d.diet = e.diet;
    if (e.train) d.train++;
    d.km += e.km || 0; d.prot += e.prot || 0; d.carb += e.carb || 0; d.fat += e.fat || 0;
    d.kcal += kcalOf(e) || 0; d.water += e.water || 0;
  }
  return m;
}

// Peso que o plano do desafio espera numa data (linha reta do início até a meta)
function planned(date) {
  const total = diffDays(cfg.startDate, cfg.deadline) || 1;
  const t = Math.max(0, Math.min(1, diffDays(cfg.startDate, date) / total));
  return cfg.start + (cfg.goal - cfg.start) * t;
}

/* ---------- Gráfico de peso × plano (usado em Saúde e Desafios) ---------- */
function drawWeight(svg) {
  if (!svg || !svg.clientWidth) return;
  const pts = weightsOf(sortedEntries()).filter(e => e.date >= cfg.startDate);
  const W = svg.clientWidth, H = 240, P = {l: 40, r: 12, t: 14, b: 26};
  const d0 = cfg.startDate, d1 = cfg.deadline;
  const ws = pts.map(p => p.weight).concat([cfg.start, cfg.goal]);
  const lo = Math.floor(Math.min(...ws) - 1), hi = Math.ceil(Math.max(...ws) + 1);
  const span = diffDays(d0, d1) || 1;
  const x = d => P.l + Math.min(1, diffDays(d0, d) / span) * (W - P.l - P.r);
  const y = w => P.t + (hi - w) / (hi - lo) * (H - P.t - P.b);
  const ticks = [lo, Math.round((lo + hi) / 2), hi];
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.date).toFixed(1)},${y(p.weight).toFixed(1)}`).join('');
  const t = today();
  svg.innerHTML =
    ticks.map(v => `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="${P.l - 6}" y="${y(v) + 4}" text-anchor="end" font-size="12" fill="var(--soft)">${v}</text>`).join('') +
    (t >= d0 && t <= d1 ? `<line x1="${x(t)}" x2="${x(t)}" y1="${P.t}" y2="${H - P.b}" stroke="var(--soft)" stroke-dasharray="2 4"/>` : '') +
    `<line x1="${x(d0)}" y1="${y(cfg.start)}" x2="${x(d1)}" y2="${y(cfg.goal)}" stroke="var(--acc)" stroke-width="2" stroke-dasharray="6 5"/>` +
    `<text x="${W - P.r}" y="${y(cfg.goal) + 16}" text-anchor="end" font-size="12" fill="var(--acc)">meta ${fmt(cfg.goal)}</text>` +
    (pts.length > 1 ? `<path d="${line}" fill="none" stroke="var(--sky)" stroke-width="3" stroke-linejoin="round"/>` : '') +
    pts.map(p => `<circle cx="${x(p.date)}" cy="${y(p.weight)}" r="3.5" fill="var(--sky)"/>`).join('') +
    `<text x="${P.l}" y="${H - 6}" font-size="12" fill="var(--soft)">${brShort(d0)}</text><text x="${W - P.r}" y="${H - 6}" text-anchor="end" font-size="12" fill="var(--soft)">${brShort(d1)}</text>`;
}

// Barra horizontal simples: rótulo, preenchimento e valor
const barRow = (label, pct, value, cls = '') =>
  `<div class="bar ${cls}"><span>${esc(label)}</span><div><i style="width:${Math.max(0, Math.min(100, pct))}%"></i></div><em>${esc(value)}</em></div>`;

// Botão "Apagar" que pede confirmação no próprio botão (2 toques)
function confirmTap(btn) {
  if (btn.dataset.sure === '1') return true;
  btn.dataset.sure = '1';
  btn.textContent = 'Confirmar';
  setTimeout(() => { if (btn.isConnected) { btn.dataset.sure = ''; btn.textContent = 'Apagar'; } }, 4000);
  return false;
}

/* ---------- Registro das áreas ---------- */
const AREAS = {};
