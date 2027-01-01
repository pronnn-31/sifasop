// ===== CRUD sertifikat & dokumen stasiun + unggah PDF =====
// Memakai db, must, form, certs, esc, btn, wrap dari js/supabase.js
(() => {
  const BUCKET = 'dokumen';
  const UJI = ['Uji pertama', 'Uji berkala 1', 'Uji berkala 2'];
  const KATEGORI = [
    'DED',
    'Spesifikasi Teknis',
    'Shop Drawing',
    'As Built Drawing',
    'Data Pemeriksaan & Perawatan',
    'Dokumen Pendukung Lainnya',
  ];
  let activeTab = 'info',
    docs = [];

  // ---------- berkas ----------
  const hasFile = (f) => f instanceof File && f.size > 0;
  const checkPdf = (f) => {
    if (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) throw new Error('Berkas harus PDF.');
    if (f.size > 10 * 1024 * 1024) throw new Error('Ukuran PDF maksimal 10 MB.');
  };
  const upload = async (folder, file) => {
    const path = `${folder}/${crypto.randomUUID()}.pdf`;
    must(await db.storage.from(BUCKET).upload(path, file, { contentType: 'application/pdf' }));
    return path;
  };
  const drop = async (paths) => {
    const list = paths.filter(Boolean);
    if (!list.length) return;
    const { error } = await db.storage.from(BUCKET).remove(list);
    if (error) console.error('Berkas lama tidak terhapus:', error.message);
  };
  window.openPdf = async (path) => {
    const w = window.open(); // dibuka dulu agar tidak diblokir pop-up blocker
    try {
      const url = must(await db.storage.from(BUCKET).createSignedUrl(path, 300)).signedUrl;
      if (w) w.location.href = url;
      else location.href = url;
    } catch (e) {
      w?.close();
      alert('Gagal membuka PDF: ' + e.message);
    }
  };
  const pdfBtn = (path) => (path ? btn('<i class="bi bi-file-earmark-pdf"></i> PDF', `openPdf('${esc(path)}')`) : '');

  // ---------- sertifikat ----------
  const certsOf = (a) =>
    certs.filter((c) =>
      c.station_code
        ? c.station_code === a.code
        : (c.location || '').toLowerCase().includes(`(${a.code.toLowerCase()})`),
    );

  window.editCert = (id, stationCode) => {
    if (!isAdmin()) return;
    const old = certs.find((x) => x.id === id);
    const st = stationData.find((s) => s.code === (old?.station_code || stationCode));
    const data = old
      ? { ...old, station_code: old.station_code || stationCode }
      : { station_code: stationCode, location: st ? `${st.station} (${st.code})` : '' };
    form(
      old ? 'Edit sertifikat' : 'Tambah sertifikat',
      [
        ['location', 'Lokasi'],
        ['infra', 'Jenis prasarana'],
        ['station_code', 'Stasiun terkait', stationOpts()],
        ...UJI.flatMap((n, i) => [
          [`no${i + 1}`, `${n}: nomor`],
          [`owner${i + 1}`, `${n}: pemilik`],
          [`year${i + 1}`, `${n}: tahun`, 'number'],
          [`file${i + 1}`, `${n}: PDF${old?.['pdf' + (i + 1)] ? ' (pilih untuk mengganti)' : ''}`, 'file'],
          ...(old?.['pdf' + (i + 1)] ? [[`del${i + 1}`, `${n}: hapus PDF tersimpan`, 'checkbox']] : []),
        ]),
      ],
      data,
      async (v) => {
        const added = [],
          obsolete = [];
        const files = [1, 2, 3].map((i) => v['file' + i]);
        files.filter(hasFile).forEach(checkPdf);
        try {
          for (const i of [1, 2, 3]) {
            const file = files[i - 1];
            if (hasFile(file)) {
              v['pdf' + i] = await upload('sertifikat', file);
              added.push(v['pdf' + i]);
              obsolete.push(old?.['pdf' + i]);
            } else if (v['del' + i]) {
              v['pdf' + i] = null;
              obsolete.push(old?.['pdf' + i]);
            }
            delete v['file' + i];
            delete v['del' + i];
          }
          const t = db.from('certificates');
          must(await (old ? t.update(v).eq('id', id) : t.insert(v)).select().single());
        } catch (err) {
          await drop(added);
          throw err;
        }
        await drop(obsolete);
        logUserAction(`${old ? 'Mengubah' : 'Menambahkan'} sertifikat ${v.location || ''}`, 'Sertifikat');
      },
    );
  };

  window.delCert = async (id) => {
    const c = certs.find((x) => x.id === id);
    if (!isAdmin() || !c || !confirm(`Hapus sertifikat ${c.location || ''} beserta PDF-nya?`)) return;
    try {
      must(await db.from('certificates').delete().eq('id', id).select().single());
      await drop([c.pdf1, c.pdf2, c.pdf3]);
      logUserAction('Menghapus sertifikat ' + (c.location || ''), 'Sertifikat');
      await loadAll();
      refresh();
    } catch (e) {
      alert('Gagal menghapus: ' + e.message);
    }
  };

  function certTab(a) {
    const rows = certsOf(a)
      .flatMap((c) => {
        const filled = [1, 2, 3].filter((i) => c['no' + i] || c['pdf' + i] || c['year' + i]);
        const list = filled.length ? filled : [1];
        return list.map(
          (i, n) =>
            `<tr><td><b>${esc(c.infra)}</b><div class="small text-secondary">${UJI[i - 1]}</div></td><td>${esc(c['no' + i]) || '—'}</td><td>${esc(c['owner' + i]) || '—'}</td><td>${esc(c['year' + i]) || '—'}</td><td>${pdfBtn(c['pdf' + i]) || '<span class="signal sig-muted">Belum ada</span>'}</td><td>${
              isAdmin() && n === 0 ? btn('Edit', `editCert(${c.id},'${a.code}')`) + btn('Hapus', `delCert(${c.id})`) : ''
            }</td></tr>`,
        );
      })
      .join('');
    return `<div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3"><div class="panel-title">Sertifikat · ${esc(a.station)}</div>${isAdmin() ? `<button class="btn btn-primary" onclick="editCert(undefined,'${a.code}')">Tambah sertifikat</button>` : ''}</div><div class="table-responsive"><table class="table align-middle"><thead><tr><th>Jenis</th><th>Nomor sertifikat</th><th>Pemilik</th><th>Tahun</th><th>Berkas</th><th>Aksi</th></tr></thead><tbody>${rows || '<tr><td colspan="6" class="text-center text-secondary py-3">Belum ada sertifikat.</td></tr>'}</tbody></table></div>`;
  }

  // ---------- dokumen ----------
  async function docsTab(a) {
    const box = document.getElementById('detailContent');
    box.innerHTML = '<div class="text-secondary p-3">Memuat dokumen…</div>';
    const { data, error } = await db.from('station_documents').select('*').eq('station_code', a.code).order('id');
    // abaikan hasil jika pengguna sudah pindah tab/stasiun
    if (activeTab !== 'docs' || selectedStation?.code !== a.code) return;
    if (error) {
      box.innerHTML = `<div class="notice">Gagal memuat dokumen: ${esc(error.message)}</div>`;
      return;
    }
    docs = data;
    const rows = docs
      .map(
        (d) =>
          `<tr><td>${esc(d.category)}</td><td><b>${esc(d.title)}</b><div class="small text-secondary">${esc(d.file_name)}</div></td><td>${esc(d.doc_number) || '—'}</td><td>${dateFmt(d.doc_date)}</td><td>${pdfBtn(d.path)}${isAdmin() ? btn('Edit', `editDoc(${d.id})`) + btn('Hapus', `delDoc(${d.id})`) : ''}</td></tr>`,
      )
      .join('');
    box.innerHTML = `<div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3"><div class="panel-title">Dokumen · ${esc(a.station)}</div>${isAdmin() ? '<button class="btn btn-primary" onclick="editDoc()">Tambah dokumen</button>' : ''}</div><div class="table-responsive"><table class="table align-middle"><thead><tr><th>Kategori</th><th>Judul</th><th>Nomor</th><th>Tanggal</th><th>Aksi</th></tr></thead><tbody>${rows || '<tr><td colspan="5" class="text-center text-secondary py-3">Belum ada dokumen.</td></tr>'}</tbody></table></div>`;
  }

  window.editDoc = (id) => {
    if (!isAdmin()) return;
    const old = docs.find((x) => x.id === id),
      code = selectedStation.code;
    form(
      old ? 'Edit dokumen' : 'Tambah dokumen',
      [
        ['category', 'Kategori', KATEGORI],
        ['title', 'Judul dokumen'],
        ['doc_number', 'Nomor dokumen'],
        ['doc_date', 'Tanggal dokumen', 'date'],
        ['file', old ? 'Ganti PDF (opsional)' : 'Berkas PDF (maks. 10 MB)', 'file'],
      ],
      old || {},
      async (v) => {
        const { file, ...row } = v;
        if (!row.title) throw new Error('Judul wajib diisi.');
        if (!old && !hasFile(file)) throw new Error('Pilih berkas PDF.');
        let added;
        if (hasFile(file)) {
          checkPdf(file);
          added = await upload(`stasiun/${encodeURIComponent(code)}`, file);
          Object.assign(row, { path: added, file_name: file.name });
        }
        try {
          const t = db.from('station_documents');
          must(
            await (old ? t.update(row).eq('id', id) : t.insert({ ...row, station_code: code })).select().single(),
          );
        } catch (err) {
          await drop([added]);
          throw err;
        }
        if (added) await drop([old?.path]);
        logUserAction(`${old ? 'Mengubah' : 'Menambahkan'} dokumen ${row.title} (${code})`, 'Dokumen');
      },
    );
  };

  window.delDoc = async (id) => {
    const d = docs.find((x) => x.id === id);
    if (!isAdmin() || !d || !confirm(`Hapus dokumen "${d.title}"?`)) return;
    try {
      must(await db.from('station_documents').delete().eq('id', id).select().single());
      await drop([d.path]);
      logUserAction(`Menghapus dokumen ${d.title} (${d.station_code})`, 'Dokumen');
      await docsTab(selectedStation);
    } catch (e) {
      alert('Gagal menghapus: ' + e.message);
    }
  };

  // ---------- sambungan ke halaman ----------
  const baseRender = window.renderDetailTab;
  window.renderDetailTab = (key) => {
    activeTab = key;
    if (key === 'cert') document.getElementById('detailContent').innerHTML = certTab(selectedStation);
    else if (key === 'docs') docsTab(selectedStation);
    else baseRender(key);
  };
  wrap('refresh', () => {
    if (['cert', 'docs'].includes(activeTab) && document.getElementById('page-detail').classList.contains('active'))
      window.renderDetailTab(activeTab);
  });
  // tombol PDF di register sertifikat (kolom nomor: 3, 6, 9)
  wrap('renderMaintenance', () => {
    [...document.querySelectorAll('#page-certificates tbody tr')].forEach((tr, n) =>
      [1, 2, 3].forEach((i) => {
        const path = certs[n]?.['pdf' + i];
        if (path) tr.cells[i * 3].insertAdjacentHTML('beforeend', '<div>' + pdfBtn(path) + '</div>');
      }),
    );
  });
})();
