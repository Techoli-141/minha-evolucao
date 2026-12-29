/* ============================================================
   meu-avatar.js — guarda o modelo 3D no aparelho e liga na tela.

   O site é público, então o modelo NÃO vai junto com o código:
   você escolhe o arquivo avatar.json e ele fica no IndexedDB, um
   armazenamento do navegador que aguenta arquivos grandes (o
   localStorage usado no resto do app só aguenta uns 5 MB).
   ============================================================ */
const meuAvatar = (() => {
  let aberto = false;   // a área Saúde está na tela?
  let avatar = null;    // o avatar já desenhado
  let carregando = null;

  /* ---------- IndexedDB: uma gaveta só, com a chave "modelo" ---------- */
  const abrir = () => new Promise((ok, erro) => {
    const r = indexedDB.open('evo-avatar', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('arquivos');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
  async function gaveta(modo, acao) {
    const db = await abrir();
    try {
      return await new Promise((ok, erro) => {
        const t = db.transaction('arquivos', modo);
        const r = acao(t.objectStore('arquivos'));
        t.oncomplete = () => ok(r.result);
        t.onerror = t.onabort = () => erro(t.error);
      });
    } finally { db.close(); }
  }
  const ler = () => gaveta('readonly', g => g.get('modelo'));
  const guardar = d => gaveta('readwrite', g => g.put(d, 'modelo'));
  const apagar = () => gaveta('readwrite', g => g.delete('modelo'));

  const ehModelo = d => Array.isArray(d?.bones) && d.pos && d.meshes && d.pelos && Array.isArray(d.corrente) && d.olho && d.anel;

  async function desenhar() {
    const dados = await ler();
    $('avatarEmpty').hidden = !!dados;
    $('avatarBox').hidden = !dados;
    if (!dados) return null;
    $('avatarMsg').textContent = 'Carregando seu avatar…';
    const { mountAvatar } = await import('./avatar.js?v=6');
    const a = mountAvatar($('avatar'), dados);
    $('avatarMsg').textContent = '';
    return a;
  }

  async function mostrar(sim) {
    aberto = sim;
    if (!sim) { avatar?.stop(); return; }
    try {
      if (!avatar) avatar = await (carregando ??= desenhar());
      if (aberto) avatar?.enter();
    } catch (e) {
      console.error(e);
      $('avatarBox').hidden = true;
      $('avatarMsg').textContent = /webgl/i.test(e?.message) ? 'Este aparelho não conseguiu abrir gráficos 3D.' : 'Não consegui abrir o avatar 3D. Tente carregar o arquivo de novo na engrenagem.';
    } finally { carregando = null; }
  }

  function limpar() { avatar?.destroy(); avatar = null; }

  async function escolher(ev) {
    const f = ev.target.files[0];
    ev.target.value = '';
    if (!f) return;
    const aviso = t => { $('avatarMsg').textContent = $('avatarCfgStatus').textContent = t; };
    let dados;
    try { dados = JSON.parse(await f.text()); } catch {}
    if (!ehModelo(dados)) return aviso('Esse arquivo não parece o modelo 3D. Escolha o avatar.json.');
    try { await guardar(dados); } catch { return aviso('Não consegui guardar o modelo. Confira o espaço livre do aparelho.'); }
    navigator.storage?.persist?.().catch(() => {}); // pede ao Chrome para não apagar os dados sozinho
    limpar();
    aviso('');
    $('avatarCfgStatus').textContent = 'Modelo carregado. Ele aparece na área Saúde.';
    if (aberto) mostrar(true);
  }
  $('fAvatar').addEventListener('change', escolher);
  $('fAvatarCfg').addEventListener('change', escolher);

  $('bAvatarDel').addEventListener('click', async ev => {
    if (!confirmTap(ev.currentTarget)) return;
    try { await apagar(); limpar(); $('avatarCfgStatus').textContent = 'Modelo apagado deste aparelho.'; }
    catch { $('avatarCfgStatus').textContent = 'Não consegui apagar.'; }
  });

  $('bWave').addEventListener('click', () => avatar?.wave());
  document.querySelectorAll('[data-turn]').forEach(b => b.addEventListener('click', () => avatar?.turn(+b.dataset.turn)));

  return { mostrar };
})();
