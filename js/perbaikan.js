// toast pengganti alert()
const kotakToast = Object.assign(document.createElement('div'), { id: 'toast' });
kotakToast.setAttribute('role', 'status');
const proses = Object.assign(document.createElement('div'), { id: 'proses', textContent: 'Memproses…', hidden: true });
document.body.append(kotakToast, proses);
window.alert = (pesan) => {
  const t = document.createElement('button');
  t.textContent = pesan + '  ✕';
  t.onclick = () => t.remove();
  [...kotakToast.children].filter((x) => x.textContent === t.textContent).forEach((x) => x.remove());
  kotakToast.append(t);
  setTimeout(() => t.remove(), 8000);
};

// indikator saat menyimpan / mengunggah
const fetchAsli = window.fetch.bind(window);
let antre = 0;
let terkunci = [];
const kunciSimpan = () => {
  document.querySelectorAll('.modal .btn-primary, dialog .btn-primary').forEach((b) => {
    if (!b.disabled) { b.disabled = true; terkunci.push(b); }
  });
};
window.fetch = async (...a) => {
  proses.hidden = ++antre < 1;
  const tulis = !['GET', 'HEAD'].includes((a[1]?.method || 'GET').toUpperCase());
  if (tulis) kunciSimpan();
  try { return await fetchAsli(...a); }
  finally {
    proses.hidden = --antre < 1;
    if (antre < 1) terkunci.splice(0).forEach((b) => (b.disabled = false));
  }
};

// menu bisa dipakai keyboard, tombol Back berfungsi
document.querySelectorAll('.side-link').forEach((a) => (a.href = '#' + a.dataset.page));
const goAsli = window.go;
window.go = (p) => {
  goAsli(p);
  if (p !== 'detail' && location.hash !== '#' + p) history.pushState(null, '', '#' + p);
};
addEventListener('popstate', () => {
  const p = location.hash.slice(1) || 'dashboard';
  if (menuAccess[role]?.includes(p)) goAsli(p);
});

// label form, nama tombol ikon, Enter untuk masuk
document.querySelectorAll('label').forEach((l) => {
  const i = l.parentElement.querySelector('input[id],select[id],textarea[id]') || l.nextElementSibling;
  if (i?.id && !l.htmlFor) l.htmlFor = i.id;
});
document.querySelectorAll('.icon-btn').forEach((b) =>
  b.setAttribute('aria-label', b.title || 'Buka menu'));
document.querySelector('.icon-btn[title="Notifikasi"]')?.remove();
['loginUser', 'loginPass'].forEach((id) =>
  document.getElementById(id).addEventListener('keydown', (e) => e.key === 'Enter' && enterApp()));

// aturan isian pada form dialog (pengguna, sertifikat, dokumen)
new MutationObserver(() => {
  document.querySelectorAll('dialog input').forEach((i) => {
    if (i.type === 'email' || i.name === 'full_name') i.required = true;
    if (i.type === 'password') { i.required = true; i.minLength = 8; }
    if (i.name.startsWith('link')) i.type = 'url';
  });
}).observe(document.body, { childList: true });
