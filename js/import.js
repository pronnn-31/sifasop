function parseCSV(text) {
  let lines = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter((x) => x.trim());
  return lines.map((line) => {
    let out = [],
      v = '',
      q = false;
    for (let i = 0; i < line.length; i++) {
      let c = line[i];
      if (c === '"' && line[i + 1] === '"' && q) {
        v += '"';
        i++;
      } else if (c === '"') q = !q;
      else if (c === ',' && !q) {
        out.push(v);
        v = '';
      } else v += c;
    }
    out.push(v);
    return out;
  });
}

function loadCSV(e) {
  let f = e.target.files[0];
  if (!f) return;
  let reader = new FileReader();
  reader.onload = () => {
    let rows = parseCSV(reader.result);
    csvHeaders = rows.shift() || [];
    csvRows = rows;
    document.getElementById('fileStatus').innerHTML =
      '<span class="text-success fw-bold"><i class="bi bi-check-circle me-1"></i>' +
      f.name +
      '</span> • ' +
      csvRows.length +
      ' baris • ' +
      csvHeaders.length +
      ' kolom';
    let fields = [
      'Lintas',
      'Stasiun',
      'Kode aset',
      'Kilometer',
      'Resor',
      'Status',
      'Sistem persinyalan',
      'Peralatan',
      'Jenis sertifikat',
      'Nomor sertifikat',
      'Tanggal terbit',
    ];
    document.getElementById('mappingArea').innerHTML =
      '<div class="row g-2">' +
      fields
        .map((field) => {
          let guess = csvHeaders.find((h) => h.toLowerCase().includes(field.toLowerCase().split(' ')[0]));
          return (
            '<div class="col-md-6"><label class="form-label fw-bold small">' +
            field +
            '</label><select class="form-select map-select" data-field="' +
            field +
            '"><option value="">— Tidak dipetakan —</option>' +
            csvHeaders.map((h) => '<option ' + (h === guess ? 'selected' : '') + '>' + h + '</option>').join('') +
            '</select></div>'
          );
        })
        .join('') +
      '</div>';
    document.getElementById('validateBtn').disabled = false;
    document.getElementById('previewArea').innerHTML =
      '<div class="empty"><i class="bi bi-table"></i><strong>Siap divalidasi</strong>' +
      csvRows.length +
      ' baris telah dibaca dari berkas.</div>';
  };
  reader.readAsText(f, 'UTF-8');
}

function validateCSV() {
  let maps = {};
  document.querySelectorAll('.map-select').forEach((s) => (maps[s.dataset.field] = s.value));
  let missing = ['Kode aset', 'Lintas', 'Stasiun', 'Kilometer'].filter((k) => !maps[k]);
  let table = csvRows
    .slice(0, 8)
    .map((row) => '<tr>' + csvHeaders.map((h, i) => '<td>' + escapeHTML(row[i] || '') + '</td>').join('') + '</tr>')
    .join('');
  let issues = missing.length
    ? 'Kolom identitas belum dipetakan: ' + missing.join(', ')
    : 'Pemetaan kolom wajib tersedia. Periksa nilai kosong dan format kilometer sebelum digunakan.';
  document.getElementById('previewArea').innerHTML =
    '<div class="notice mb-3">' +
    escapeHTML(issues) +
    '<br>Baris dibaca: ' +
    csvRows.length +
    '. Pratinjau dibatasi 8 baris pertama.</div><div class="table-responsive"><table class="table"><thead><tr>' +
    csvHeaders.map((h) => '<th>' + escapeHTML(h) + '</th>').join('') +
    '</tr></thead><tbody>' +
    table +
    '</tbody></table></div><div class="small text-secondary">Validasi frontend selesai. Data belum disimpan karena prototype tidak memiliki backend.</div>';
}

function escapeHTML(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}

// Import tabel stasiun dari Excel (.xlsx), khusus Admin
(() => {
  const COLS = {
    divisi: 'DIVISI REGIONAL',
    resor: 'RESOR SINTEL',
    no: 'NO.',
    lintas: 'LINTAS',
    station: 'STASIUN',
    code: 'KODE STASIUN',
    km: 'KILOMETER',
    status: 'STATUS',
    mech: 'JENIS SISTEM PERSINYALAN',
  };
  const text = (v) =>
    String(v ?? '')
      .trim()
      .replace(/\s*\n\s*/g, ' / ');
  const safe = (v) => text(v).replace(/[<>"']/g, '');

  function parseStations(grid) {
    const h = grid.findIndex((r) => r.some((c) => text(c).toUpperCase() === 'KODE STASIUN'));
    if (h < 0) throw new Error('Judul kolom "KODE STASIUN" tidak ditemukan.');
    const head = Array.from(grid[h], (c) => text(c).toUpperCase()),
      at = {};
    for (const [k, name] of Object.entries(COLS)) {
      at[k] = head.indexOf(name);
      if (at[k] < 0) throw new Error('Kolom tidak ditemukan: ' + name);
    }
    let divisi = '',
      resor = '';
    const out = [];
    for (const r of grid.slice(h + 1)) {
      divisi = safe(r[at.divisi]) || divisi; // sel gabungan: ikut baris atasnya
      resor = safe(r[at.resor]) || resor;
      const station = safe(r[at.station]);
      if (!station || !Number(r[at.no])) continue;
      const mech = safe(r[at.mech]),
        electric = safe(r[at.mech + 1]).replace('SNH_B', 'SNH-B');
      out.push({
        divisi,
        resor,
        station,
        code: safe(r[at.code]).toUpperCase(),
        lintas: safe(r[at.lintas]),
        km: safe(r[at.km]),
        status: safe(r[at.status]),
        mech,
        electric,
        system: electric || mech,
      });
    }
    return out;
  }
  if (typeof module !== 'undefined') {
    module.exports = parseStations;
    return;
  }

  let rows = [];
  const page = document.getElementById('page-import');
  page.innerHTML = `<h1 class="page-title">Import Excel</h1><p class="sub-title mb-4">Data stasiun persinyalan (.xlsx).</p>
    <div class="panel"><div class="panel-body">
    <input type="file" id="xlsxFile" class="form-control mb-3" accept=".xlsx">
    <label class="d-block mb-3"><input type="checkbox" id="tempCode"> Buat kode sementara dari nama untuk baris tanpa kode (mis. IB 25 → IB25)</label>
    <div id="importPreview"></div>
    <button class="btn btn-primary" id="importBtn" disabled>Simpan ke database</button></div></div>`;
  const $ = (id) => document.getElementById(id);

  function plan() {
    const temp = $('tempCode').checked,
      seen = new Set(),
      add = [],
      update = [],
      skip = [];
    for (const row of rows) {
      const code = row.code || (temp ? row.station.toUpperCase().replace(/[^A-Z0-9]/g, '') : '');
      if (!code || seen.has(code)) {
        skip.push(row);
        continue;
      }
      seen.add(code);
      (stationData.some((a) => a.code === code) ? update : add).push({ ...row, code });
    }
    return { add, update, skip };
  }

  function preview() {
    const { add, update, skip } = plan();
    $('importPreview').innerHTML =
      `<div class="notice mb-3">Baru: <b>${add.length}</b> · Diperbarui: <b>${update.length}</b> · Dilewati (tanpa kode / kode dobel): <b>${skip.length}</b></div>
      <div class="table-responsive mb-3" style="max-height:360px;overflow:auto"><table class="table table-sm"><thead><tr><th>Kode</th><th>Stasiun</th><th>Resor</th><th>KM</th><th>Status</th><th>Sistem</th><th>Aksi</th></tr></thead><tbody>${[
        ['Baru', add],
        ['Perbarui', update],
        ['Lewati', skip],
      ]
        .flatMap(([label, list]) =>
          list.map(
            (r) =>
              `<tr><td>${r.code || '-'}</td><td>${r.station}</td><td>${r.resor}</td><td>${r.km}</td><td>${r.status || '-'}</td><td>${r.system || '-'}</td><td>${label}</td></tr>`,
          ),
        )
        .join('')}</tbody></table></div>`;
    $('importBtn').disabled = !(add.length + update.length);
  }

  $('tempCode').onchange = () => rows.length && preview();
  $('xlsxFile').onchange = async (e) => {
    rows = [];
    $('importBtn').disabled = true;
    $('importPreview').innerHTML = '';
    const file = e.target.files[0];
    if (!file) return;
    try {
      const wb = XLSX.read(await file.arrayBuffer());
      rows = parseStations(XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { header: 1 }));
      preview();
    } catch (err) {
      alert('Gagal membaca Excel: ' + err.message);
    }
  };

  $('importBtn').onclick = async () => {
    if (role !== 'Admin') return alert('Hanya Admin yang bisa import.');
    const { add, update } = plan();
    if (!confirm(`Tambah ${add.length} dan perbarui ${update.length} stasiun?`)) return;
    $('importBtn').disabled = true;
    try {
      let no = Math.max(0, ...stationData.map((a) => Number(a.no) || 0));
      if (add.length)
        must(
          await db
            .from('stations')
            .insert(
              add.map((r) => ({
                ...r,
                no: ++no,
                status: r.status || 'Belum diisi',
                detector: 'Belum ada data',
                certificate: 'Belum ada data',
                owner: '',
                notes: '',
                towerTelekomunikasi: null,
                devices: [],
                docs: [
                  'DED',
                  'Spesifikasi Teknis',
                  'Shop Drawing',
                  'As Built Drawing',
                  'Data Pemeriksaan & Perawatan',
                  'Dokumen Pendukung Lainnya',
                ],
              })),
            ),
        );
      for (const { code, ...r } of update) {
        // sel Excel kosong tidak menimpa data lama
        const changes = Object.fromEntries(Object.entries(r).filter(([, v]) => v));
        if (!must(await db.from('stations').update(changes).eq('code', code).select()).length)
          throw new Error('Tidak berhak mengubah ' + code);
      }
      logUserAction(`Import Excel: ${add.length} stasiun baru, ${update.length} diperbarui`);
      alert('Import selesai.');
    } catch (err) {
      alert('Import gagal (sebagian data mungkin sudah tersimpan): ' + err.message);
    }
    await loadAll();
    refresh();
    preview();
  };
})();
