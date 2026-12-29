ready.then(async () => {
  const hitung = () => ({ count: 'exact', head: true });
  const sert = s => db.from('v_certificates').select('*', hitung()).eq('status', s);
  const daftar = [
    ['Aset', db.from('assets').select('*', hitung()).is('deleted_at', null), ''],
    ['Sertifikat aktif', sert('AKTIF'), 'hijau'],
    ['Segera berakhir', sert('SEGERA BERAKHIR'), 'kuning'],
    ['Kedaluwarsa', sert('KEDALUWARSA'), 'merah'],
    ['Perlu verifikasi', sert('PERLU VERIFIKASI'), 'abu'],
    ['Wajib diperbarui', sert('WAJIB DIPERBARUI'), 'merah'],
    ['Blokir aktif', db.from('certificate_blocks').select('*', hitung()).is('released_at', null), 'hitam']];
  for (const [label, q, warna] of daftar) {
    const box = el('div', '', warna), n = el('b', '...');
    box.append(n, el('span', label));
    document.getElementById('kartu').append(box);
    q.then(({ count, error }) => n.textContent = error ? 'Gagal' : count);
  }
});
