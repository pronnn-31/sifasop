// Penjaga sesi dan menu. Menu halaman baru cukup ditambahkan di sini.
const MENU = [['dashboard.html','Dashboard'], ['aset.html','Aset FASOP']];
window.ready = (async () => {
  const { data: { session } } = await db.auth.getSession();
  if (!session) return location.replace('index.html');
  const { data: me } = await db.from('profiles').select('full_name,role,active').eq('id', session.user.id).single();
  const nav = document.querySelector('nav');
  nav.append(el('strong', 'SIFASOP'));
  for (const [href, label] of MENU) {
    const a = el('a', label); a.href = href;
    if (location.pathname.endsWith(href)) a.setAttribute('aria-current', 'page');
    nav.append(a);
  }
  const out = el('button', 'Keluar');
  out.onclick = async () => { await db.auth.signOut(); location.replace('index.html'); };
  nav.append(out);
  if (!me?.active) {
    document.querySelector('main').replaceChildren(el('p', 'Akun belum diaktifkan. Hubungi Admin.'));
    return new Promise(() => {});
  }
  return me;
})();
