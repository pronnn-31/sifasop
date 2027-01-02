// Import peralatan dari Excel/CSV untuk satu stasiun (halaman detail, khusus Admin)
(() => {
  const ANCHOR = '<div class="row g-2 mb-3"><div class="col-md-5">';
  const render = window.renderStationEquipment;
  window.renderStationEquipment = (a) => {
    const html = render(a);
    if (role !== 'Admin') return html;
    const tombol = `<div class="d-flex justify-content-end mb-2"><button type="button" class="btn btn-outline-primary" onclick="openImportPeralatan('${a.code}')"><i class="bi bi-file-earmark-arrow-up me-1"></i> Import file</button></div>`;
    return html.replace(ANCHOR, tombol + ANCHOR);
  };

  document.body.insertAdjacentHTML(
    'beforeend',
    `<div class="modal fade" id="importPeralatanModal" tabindex="-1"><div class="modal-dialog modal-dialog-centered modal-dialog-scrollable"><div class="modal-content">
    <div class="modal-header"><h5 class="modal-title fw-bold">Import peralatan</h5><button type="button" class="btn-close" data-bs-dismiss="modal"></button></div>
    <div class="modal-body"><p id="ipInfo"></p><button type="button" class="btn btn-link px-0" id="ipTemplat">Unduh templat</button>
    <input type="file" class="form-control mb-2" id="ipFile" accept=".xlsx,.xls,.csv"><ul class="small text-danger" id="ipMasalah"></ul></div>
    <div class="modal-footer"><button type="button" class="btn btn-primary" id="ipSimpan" disabled>Simpan data</button></div></div></div></div>`,
  );
  const $ = (id) => document.getElementById(id);
  // tanda < > " ' dibuang karena tabel peralatan menampilkan teks sebagai HTML
  const rapi = (v) =>
    String(v ?? '')
      .replace(/[<>"']/g, '')
      .trim();
  let stasiun = null,
    jenis = [],
    siap = [];
  const kosongkan = () => {
    siap = [];
    $('ipSimpan').disabled = true;
    $('ipMasalah').replaceChildren();
  };

  window.openImportPeralatan = async (code) => {
    if (role !== 'Admin') return;
    stasiun = stationData.find((x) => x.code === code);
    try {
      jenis = must(await db.from('equipment_types').select('name').order('name')).map((t) => t.name);
    } catch (e) {
      return alert('Gagal memuat jenis: ' + e.message);
    }
    kosongkan();
    $('ipFile').value = '';
    $('ipInfo').textContent = `Semua baris akan masuk ke stasiun ${stasiun.station} (${stasiun.code}).`;
    bootstrap.Modal.getOrCreateInstance($('importPeralatanModal')).show();
  };

  $('ipTemplat').onclick = () => {
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Jenis', 'Kode', 'Nama']]), 'Peralatan');
    XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['Jenis'], ...jenis.map((j) => [j])]), 'Daftar jenis');
    XLSX.writeFile(wb, 'templat_peralatan.xlsx');
  };

  $('ipFile').onchange = async (e) => {
    kosongkan();
    const file = e.target.files[0];
    if (!file) return;
    try {
      const wb = XLSX.read(await file.arrayBuffer(), { raw: true });
      const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: '', blankrows: true });
      const nama = new Map(jenis.map((j) => [j.toLowerCase(), j]));
      const ada = new Set((stationEquipment[stasiun.code] || []).map((x) => x.id.toLowerCase()));
      const masalah = [];
      rows.forEach((r, i) => {
        const j = rapi(r.Jenis),
          code = rapi(r.Kode),
          name = rapi(r.Nama);
        if (!j && !code && !name) return;
        const salah = !nama.has(j.toLowerCase())
          ? `jenis "${j}" belum terdaftar`
          : !code || !name
            ? 'Kode atau Nama kosong'
            : ada.has(code.toLowerCase())
              ? `kode "${code}" sudah ada`
              : '';
        if (salah) return masalah.push(`Baris ${i + 2}: ${salah}`);
        ada.add(code.toLowerCase());
        siap.push({ station_code: stasiun.code, code, type: nama.get(j.toLowerCase()), name });
      });
      $('ipInfo').textContent = `${siap.length} baris siap masuk ke ${stasiun.station}, ${masalah.length} dilewati.`;
      $('ipMasalah').replaceChildren(
        ...masalah.map((m) => Object.assign(document.createElement('li'), { textContent: m })),
      );
      $('ipSimpan').disabled = !siap.length;
    } catch (err) {
      $('ipInfo').textContent = 'File gagal dibaca: ' + err.message;
    }
  };

  $('ipSimpan').onclick = async () => {
    $('ipSimpan').disabled = true;
    try {
      await queue;
      must(await db.from('equipment').insert(siap));
      window.logUserAction(`Import ${siap.length} peralatan ke ${stasiun.station}`);
      await loadAll();
      refresh();
      renderDetailTab('spec');
      bootstrap.Modal.getInstance($('importPeralatanModal')).hide();
      alert(`${siap.length} peralatan tersimpan.`);
    } catch (err) {
      $('ipInfo').textContent = 'Gagal menyimpan: ' + err.message;
      $('ipSimpan').disabled = false;
    }
  };
})();
