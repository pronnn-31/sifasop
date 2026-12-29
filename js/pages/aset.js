ready.then(async () => {
  const info = document.getElementById('info'), body = document.querySelector('tbody');
  const rows = [];
  for (let dari = 0; ; dari += 1000) {
    const { data, error } = await db.from('assets').select('asset_code,asset_condition,locations(name),asset_types(name)')
      .is('deleted_at', null).order('asset_code').range(dari, dari + 999);
    if (error) return info.textContent = 'Data gagal dimuat: ' + error.message;
    rows.push(...data);
    if (data.length < 1000) break;
  }
  const tampil = q => {
    const hasil = rows.map(r => [r.asset_code, r.locations?.name, r.asset_types?.name, r.asset_condition])
      .filter(k => k.join(' ').toLowerCase().includes(q.toLowerCase()));
    body.replaceChildren(...hasil.map(k => { const tr = el('tr'); tr.append(...k.map(v => el('td', v ?? '-'))); return tr; }));
    info.textContent = hasil.length ? hasil.length + ' aset' : 'Belum ada aset yang cocok.';
  };
  document.getElementById('cari').oninput = e => tampil(e.target.value);
  tampil('');
});
