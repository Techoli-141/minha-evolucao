/* ============================================================
   avatar-app.js — mostra seu avatar 3D no topo da área Saúde.
   O arquivo do avatar (meu-avatar.json) é pessoal: ele NÃO fica
   no GitHub. Você carrega uma vez pelo botão "Carregar avatar" e
   ele fica guardado só neste celular (no cache "evo-avatar").
   ============================================================ */
{
let avatar = null, montando = null;

async function lerGuardado() {
  try { const r = await (await caches.open('evo-avatar')).match('avatar'); return r ? await r.json() : null; }
  catch { return null; }
}
async function guardar(texto) {
  const c = await caches.open('evo-avatar');
  await c.put('avatar', new Response(texto, { headers: { 'Content-Type': 'application/json' } }));
}
const valido = d => d && Array.isArray(d.bones) && d.meshes && d.pos;

function msg(t) { const m = $('avatarMsg'); m.hidden = !t; m.textContent = t || ''; }
function botoes(tem) {
  document.querySelectorAll('#avatarBox [data-turn], #btnWave').forEach(b => b.hidden = !tem);
  $('avatarFileLbl').firstChild.textContent = tem ? 'Trocar avatar' : 'Carregar avatar';
}

async function montar(dados) {
  const { mountAvatar } = await import('./avatar.js?v=7');
  $('avatar').querySelector('canvas')?.remove();
  avatar?.stop();
  avatar = await mountAvatar($('avatar'), dados);
}

// Chamado sempre que a área Saúde aparece
window.avatarShow = async () => {
  if (avatar) { avatar.enter(); return; }
  if (montando) return;
  montando = (async () => {
    const dados = await lerGuardado();
    if (!dados) { botoes(false); msg('Carregue o arquivo do seu avatar (meu-avatar.json) para vê-lo aqui.'); return; }
    msg('Carregando seu avatar…');
    try { await montar(dados); botoes(true); msg(''); if (!$('avatarBox').closest('main').hidden) avatar.enter(); }
    catch (err) { msg(/webgl/i.test(err?.message) ? 'Este aparelho não conseguiu abrir gráficos 3D.' : 'Não consegui mostrar o avatar: ' + (err?.message || 'erro')); }
  })();
  await montando; montando = null;
};
// Chamado ao sair da área: para a animação e economiza bateria
window.avatarHide = () => avatar?.stop();

$('avatarFile').addEventListener('change', async ev => {
  const f = ev.target.files[0];
  ev.target.value = '';
  if (!f) return;
  msg('Lendo o arquivo…');
  try {
    const texto = await f.text();
    const dados = JSON.parse(texto);
    if (!valido(dados)) throw new Error('arquivo não é um avatar');
    await guardar(texto);
    await montar(dados);
    botoes(true); msg(''); avatar.enter();
  } catch (err) { msg('Esse arquivo não parece o seu avatar (' + (err?.message || 'erro') + ').'); }
});

$('btnWave').addEventListener('click', () => avatar?.wave());
document.querySelectorAll('#avatarBox [data-turn]').forEach(b => b.addEventListener('click', () => avatar?.turn(+b.dataset.turn)));
document.addEventListener('visibilitychange', () => { if (document.hidden) avatar?.stop(); else if (!$('avatarBox').closest('main').hidden) avatar?.enter(); });
}
