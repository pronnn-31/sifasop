// toast pengganti alert()
const kotakToast = Object.assign(document.createElement('div'), { id: 'toast' });
kotakToast.setAttribute('role', 'status');
const proses = Object.assign(document.createElement('div'), { id: 'proses', textContent: 'Memproses…', hidden: true });
document.body.append(kotakToast, proses);
window.alert = (pesan) => {
  const t = document.createElement('button');
  t.textContent = pesan + '  ✕';
  t.onclick = () => t.remove();
  kotakToast.append(t);
  setTimeout(() => t.remove(), 8000);
};

// indikator saat menyimpan / mengunggah
const fetchAsli = window.fetch.bind(window);
let antre = 0;
window.fetch = async (...a) => {
  proses.hidden = ++antre < 1;
  try { return await fetchAsli(...a); } finally { proses.hidden = --antre < 1; }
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
