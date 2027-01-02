function renderAssets() {
  const q = (document.getElementById('assetSearch')?.value || '').toLowerCase(),
    r = document.getElementById('resortFilter')?.value || '',
    st = document.getElementById('statusFilter')?.value || '',
    sys = document.getElementById('systemFilter')?.value || '';
  const rows = stationData.filter(
    (a) =>
      (!q || [a.station, a.code, a.lintas, a.resor].join(' ').toLowerCase().includes(q)) &&
      (!r || a.resor === r) &&
      (!st || a.status === st) &&
      (!sys || a.system === sys),
  );
  document.getElementById('assetRows').innerHTML =
    rows
      .map(
        (a) =>
          `<tr><td class="mono">${a.no}</td><td>${a.divisi}</td><td>${a.resor}</td><td>${a.lintas}</td><td><b>${a.station}</b></td><td class="mono">${a.code}</td><td class="mono">${a.km}</td><td><span class="signal ${a.status === 'Aktif' ? 'sig-green' : 'sig-muted'}">${a.status}</span></td><td>${a.system}</td><td><span class="signal ${a.towerTelekomunikasi === 'Ada' ? 'sig-green' : 'sig-muted'}">${a.towerTelekomunikasi || 'Belum diisi'}</span></td><td><span class="signal sig-yellow">Tercatat</span></td><td><button class="btn btn-sm btn-outline-primary me-1" onclick="openStation('${a.code}')">Detail</button>${role === 'Admin' ? `<button class="btn btn-sm btn-outline-secondary me-1" onclick="openStationModal('${a.code}')">Edit</button><button class="btn btn-sm btn-outline-danger" onclick="deleteStation('${a.code}')">Hapus</button>` : ''}</td></tr>`,
      )
      .join('') ||
    '<tr><td colspan="12" class="text-center text-secondary py-4">Tidak ada stasiun yang cocok.</td></tr>';
  document.getElementById('assetCount').textContent =
    `Menampilkan ${rows.length} dari ${stationData.length} stasiun contoh`;
}

function setupAssetFilters() {
  const sel = document.getElementById('resortFilter');
  if (sel)
    [...new Set(stationData.map((x) => x.resor))].forEach((x) =>
      sel.insertAdjacentHTML('beforeend', `<option>${x}</option>`),
    );
  renderAssets();
}

function openStation(code) {
  selectedStation = stationData.find((x) => x.code === code) || stationData[0];
  document.getElementById('detailStationTitle').textContent =
    selectedStation.station + ' (' + selectedStation.code + ')';
  document.getElementById('detailStationSub').textContent = 'Detail aset per stasiun · ' + selectedStation.lintas;
  document.getElementById('detailIdentity').textContent = selectedStation.station + ' · ' + selectedStation.resor;
  document.getElementById('detailLocation').textContent = selectedStation.divisi + ' · KM ' + selectedStation.km;
  document.getElementById('detailStatus').textContent = selectedStation.status.toUpperCase();
  document.getElementById('stationFacts').innerHTML = [
    ['Nomor inventaris', selectedStation.no],
    ['Lintas', selectedStation.lintas],
    ['Kode stasiun', selectedStation.code],
    ['Kilometer', selectedStation.km],
    ['Resor Sintel', selectedStation.resor],
    ['Sistem persinyalan', selectedStation.system],
  ]
    .map(
      (x) => `<div class="col-6 col-md-4"><div class="detail-k">${x[0]}</div><div class="detail-v">${x[1]}</div></div>`,
    )
    .join('');
  document.querySelectorAll('#detailTabs .tab-btn').forEach((b, i) => b.classList.toggle('active', i === 0));
  renderDetailTab('info');
  go('detail');
}

function detailTab(btn, key) {
  document.querySelectorAll('#detailTabs .tab-btn').forEach((x) => x.classList.remove('active'));
  btn.classList.add('active');
  renderDetailTab(key);
}

function saveStationLayoutStore() {
  try {
    localStorage.setItem('sifasop_station_layouts', JSON.stringify(stationLayoutStore));
    return true;
  } catch (e) {
    alert('Penyimpanan browser penuh atau tidak tersedia. Gunakan file lebih kecil atau backend penyimpanan dokumen.');
    return false;
  }
}

function renderStationLayout(a) {
  const d = stationLayoutStore[a.code] || { current: null, logs: [] };
  const cur = d.current;
  const preview = cur
    ? cur.mime && cur.mime.startsWith('image/')
      ? `<a href="${cur.data}" target="_blank" rel="noopener"><img src="${cur.data}" alt="Layout emplasemen ${escapeHTML(a.station)}" style="max-width:100%;max-height:650px;object-fit:contain;border:1px solid #dbe3ee;border-radius:10px;background:#fff"></a>`
      : `<iframe src="${cur.data}" title="Layout emplasemen ${escapeHTML(a.station)}" style="width:100%;height:650px;border:1px solid #dbe3ee;border-radius:10px"></iframe>`
    : `<div class="empty"><i class="bi bi-map"></i><strong>Belum ada layout emplasemen resmi</strong>Admin dapat mengunggah gambar layout terbaru. Layout lama akan otomatis tersimpan di log versi.</div>`;
  return `<div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3"><div><div class="panel-title">Layout emplasemen · ${escapeHTML(a.station)}</div><div class="small text-secondary mt-1">Yang ditampilkan adalah layout versi terbaru. Versi sebelumnya tersimpan di Log Layout Emplasemen dan tetap dapat dibuka.</div></div>${role === 'Admin' ? `<button class="btn btn-primary" onclick="openLayoutModal('${a.code}')"><i class="bi bi-plus-lg me-1"></i>${cur ? 'Tambah / ganti layout terbaru' : 'Tambah layout'}</button>` : ''}</div><div class="panel p-3 mb-3"><div class="d-flex flex-wrap justify-content-between gap-2 mb-2"><div><b>Layout terbaru</b><div class="small text-secondary">${cur ? `${escapeHTML(cur.name)} · Versi ${cur.version} · ${escapeHTML(cur.date)}` : 'Belum tersedia'}</div>${cur?.note ? `<div class="small mt-1">${escapeHTML(cur.note)}</div>` : ''}</div>${cur ? `<span class="signal sig-green">VERSI AKTIF</span>` : `<span class="signal sig-yellow">PERLU DIUNGGAH</span>`}</div>${preview}</div><div class="panel"><div class="panel-head"><div><div class="panel-title">Log Layout Emplasemen</div><div class="sub-title mt-1">Riwayat versi lama. Data tidak dapat dihapus dari antarmuka.</div></div><span class="signal sig-muted">${d.logs.length} versi tersimpan</span></div><div class="table-responsive"><table class="table mb-0"><thead><tr><th>VERSI</th><th>NAMA FILE</th><th>TANGGAL DIGANTI</th><th>CATATAN</th><th>AKSI</th></tr></thead><tbody>${
    d.logs
      .slice()
      .reverse()
      .map(
        (x, i) =>
          `<tr><td>Versi ${x.version}</td><td>${escapeHTML(x.name)}</td><td>${escapeHTML(x.date)}</td><td>${escapeHTML(x.note || '—')}</td><td><button class="btn btn-sm btn-outline-primary" onclick="openArchivedLayout('${a.code}',${d.logs.length - 1 - i})"><i class="bi bi-box-arrow-up-right me-1"></i>Buka gambar lama</button></td></tr>`,
      )
      .join('') ||
    '<tr><td colspan="5" class="text-center text-secondary py-3">Belum ada log layout sebelumnya.</td></tr>'
  }</tbody></table></div></div><div class="notice mt-3"><b>Ketentuan:</b> setiap kali Admin menambahkan layout baru, layout aktif sebelumnya otomatis dipindahkan ke log. Tidak tersedia tombol hapus agar jejak perubahan tetap terjaga. Pastikan file yang diunggah merupakan layout resmi dan telah diverifikasi.</div>`;
}

function openLayoutModal(code) {
  if (role !== 'Admin') {
    alert('Hanya Admin yang dapat mengelola layout emplasemen.');
    return;
  }
  const a = stationData.find((x) => x.code === code);
  if (!a) return;
  document.getElementById('layoutStationCode').value = code;
  document.getElementById('layoutFile').value = '';
  document.getElementById('layoutNote').value = '';
  new bootstrap.Modal(document.getElementById('layoutCrudModal')).show();
}

function saveStationLayout(e) {
  e.preventDefault();
  if (role !== 'Admin') return;
  const code = document.getElementById('layoutStationCode').value,
    a = stationData.find((x) => x.code === code),
    file = document.getElementById('layoutFile').files[0],
    note = document.getElementById('layoutNote').value.trim();
  if (!a || !file) return;
  if (!(file.type.startsWith('image/') || file.type === 'application/pdf')) {
    alert('Format file harus berupa gambar (PNG/JPG/WEBP) atau PDF.');
    return;
  }
  if (file.size > 3 * 1024 * 1024) {
    alert('Ukuran file maksimal 3 MB agar dapat disimpan pada prototype browser.');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const d = stationLayoutStore[code] || { current: null, logs: [] };
    if (d.current) d.logs.push({ ...d.current, archivedAt: new Date().toLocaleString('id-ID') });
    const version = (d.current?.version || 0) + 1;
    d.current = {
      version,
      name: file.name,
      mime: file.type,
      data: reader.result,
      date: new Date().toLocaleDateString('id-ID'),
      note,
    };
    stationLayoutStore[code] = d;
    if (!saveStationLayoutStore()) return;
    logUserAction(`Memperbarui layout emplasemen ${a.station} ke versi ${version}`, 'Layout Emplasemen');
    bootstrap.Modal.getInstance(document.getElementById('layoutCrudModal')).hide();
    renderDetailTab('layout');
  };
  reader.onerror = () => alert('File gagal dibaca. Silakan coba kembali.');
  reader.readAsDataURL(file);
}

function openArchivedLayout(code, index) {
  const item = stationLayoutStore[code]?.logs?.[index];
  if (!item) return;
  const w = window.open();
  if (!w) {
    alert('Izinkan pop-up untuk membuka layout lama.');
    return;
  }
  if (item.mime && item.mime.startsWith('image/'))
    w.document.write(
      `<title>${escapeHTML(item.name)}</title><img src="${item.data}" style="max-width:100%;height:auto">`,
    );
  else w.location.href = item.data;
}

function renderDetailTab(key) {
  const a = selectedStation;
  if (!a) return;
  let html = '';
  if (key === 'info') {
    html = `<div class="row g-3"><div class="col-md-8"><div class="panel p-3"><div class="panel-title mb-3">Ringkasan fasilitas</div><div class="row g-3">${[
      ['Sistem persinyalan', a.system],
      ['Status operasi', a.status],
      ['Tower telekomunikasi', a.towerTelekomunikasi || 'Belum diisi'],
      ['Pemilik sertifikat', a.owner],
    ]
      .map((x) => `<div class="col-6"><div class="detail-k">${x[0]}</div><div class="detail-v">${x[1]}</div></div>`)
      .join(
        '',
      )}</div></div></div><div class="col-md-4"><div class="notice h-100"><b>Keterangan</b><div class="mt-2">${a.notes || 'Belum ada data'}</div></div></div></div>`;
  } else if (key === 'spec') {
    html = renderStationEquipment(a);
  } else if (key === 'layout') {
    html = renderStationLayout(a);
  } else if (key === 'cert') {
    html = `<div class="table-responsive"><table class="table"><thead><tr><th>Jenis</th><th>Nama / nomor sertifikat</th><th>Pemilik</th><th>Tahun / tanggal</th><th>Status data</th></tr></thead><tbody><tr><td>Uji pertama / sertifikat persinyalan</td><td>${a.certificate || 'Belum ada data'}</td><td>${a.owner || 'Belum ada data'}</td><td>Belum ada data</td><td><span class="signal sig-yellow">Perlu verifikasi</span></td></tr></tbody></table></div><div class="notice">Tahun terbit atau tanggal lengkap tidak tersedia pada ringkasan stasiun ini. Masa berlaku tidak dihitung otomatis.</div>`;
  } else if (key === 'docs') {
    html = `<div class="row g-2">${a.docs.map((d) => `<div class="col-md-6"><div class="d-flex align-items-center gap-2 border rounded-3 p-3"><i class="bi bi-file-earmark-text text-primary fs-5"></i><div class="flex-grow-1"><b>${d}</b><div class="small text-secondary">Belum ada lampiran digital</div></div><span class="signal sig-muted">Kosong</span></div></div>`).join('')}</div>`;
  } else {
    html = `<div class="empty"><i class="bi bi-clock-history"></i><strong>Belum ada riwayat perubahan</strong>Riwayat pemeriksaan, pemeliharaan, dan perubahan akan tercatat setelah modul backend tersedia.</div>`;
  }
  document.getElementById('detailContent').innerHTML = html;
}

function ensureStationEquipment(a) {
  if (stationEquipment[a.code]) return stationEquipment[a.code];
  let items = [];
  if (a.code === 'THN') {
    [
      ['Tiang Sinyal', 34, 'S'],
      ['Axle Counter', 53, 'AC'],
      ['Wesel', 35, 'W'],
    ].forEach(([type, count, prefix]) => {
      for (let i = 1; i <= count; i++)
        items.push({
          id: `${a.code}-${prefix}-${String(i).padStart(2, '0')}`,
          type,
          name: `${type} ${String(i).padStart(2, '0')} — nama belum diisi`,
        });
    });
  }
  stationEquipment[a.code] = items;
  return items;
}

function equipmentHistory(a, item, type) {
  return (
    maintenanceHistory
      .filter(
        (h) =>
          h.station === a.station && (h.equipment === item.id ||
            (h.equipment === item.name && ensureStationEquipment(a).filter((x) => x.name === item.name).length === 1)) && h.type === type && h.approvalStatus === 'Disetujui',
      )
      .sort((x, y) => String(y.date).localeCompare(String(x.date)))[0] || null
  );
}

function renderStationEquipment(a) {
  const items = ensureStationEquipment(a);
  const counts = [...new Set(items.map((x) => x.type))].map((t) => [t, items.filter((x) => x.type === t).length]);
  const rows = items
    .map((item, i) => {
      const pemeriksaan = equipmentHistory(a, item, 'Pemeriksaan'),
        perawatan = equipmentHistory(a, item, 'Perawatan');
      const condition = (perawatan || pemeriksaan)?.result || 'Belum ada hasil';
      const status = perawatan || pemeriksaan ? 'Ada bukti disetujui' : 'Belum ada bukti disetujui';
      return `<tr><td class="mono">${item.id}</td><td><b>${item.type}</b></td><td>${item.name}</td><td>${pemeriksaan ? `${pemeriksaan.date} · ${pemeriksaan.result}` : 'Belum ada data'}</td><td>${perawatan ? `${perawatan.date} · ${perawatan.result}` : 'Belum ada data'}</td><td><span class="signal ${pemeriksaan || perawatan ? 'sig-green' : 'sig-yellow'}">${status}</span><div class="small text-secondary mt-1">Kondisi terakhir: ${condition}</div></td><td><button class="btn btn-sm btn-outline-primary me-1" onclick="recordForEquipment('${a.code}',${i})">Riwayat</button>${role === 'Admin' ? `<button class="btn btn-sm btn-outline-secondary me-1" onclick="openEquipmentModal('${a.code}',${i})">Edit</button><button class="btn btn-sm btn-outline-danger" onclick="deleteStationEquipment('${a.code}',${i})">Hapus</button>` : '—'}</td></tr>`;
    })
    .join('');
  return `<div class="d-flex flex-wrap justify-content-between align-items-start gap-2 mb-3"><div><div class="panel-title">Daftar peralatan individual · ${a.station}</div><div class="small text-secondary">Pantau hasil pemeriksaan dan perawatan untuk setiap unit peralatan.</div></div><span class="signal sig-yellow">IDENTITAS UNIT PERLU DIVERIFIKASI</span></div><div class="row g-2 mb-3">${counts.map(([t, n]) => `<div class="col-md-4"><div class="panel p-3"><div class="detail-k">${t}</div><div class="detail-v">${n} unit</div></div></div>`).join('')}</div>${a.code === 'THN' ? `<div class="notice mb-3">Jumlah unit mengikuti data ringkasan: 34 tiang sinyal, 53 axle counter, dan 35 wesel. Nama/kode per unit belum tersedia, sehingga dibuat sebagai placeholder berurutan. Ubah nama sesuai daftar aset dan data lapangan resmi sebelum digunakan untuk evaluasi.</div>` : ''}${items.length ? '' : '<div class="notice mb-3">Belum ada peralatan di stasiun ini.</div>'}<div class="row g-2 mb-3"><div class="col-md-5"><input class="form-control" id="stationEquipmentSearch" placeholder="Cari nama atau kode peralatan..." oninput="filterStationEquipment()"></div><div class="col-md-4"><select class="form-select" id="stationEquipmentType" onchange="filterStationEquipment()"><option value="">Semua jenis peralatan</option>${counts.map(([t]) => `<option>${t}</option>`).join('')}</select></div><div class="col-md-3">${role === 'Admin' ? `<button class="btn btn-primary w-100" onclick="openEquipmentModal('${a.code}')"><i class="bi bi-plus-lg me-1"></i> Tambah peralatan</button>` : ''}</div></div><div class="table-responsive"><table class="table table-hover align-middle"><thead><tr><th>Kode sementara</th><th>Jenis</th><th>Nama peralatan</th><th>Pemeriksaan terakhir</th><th>Perawatan terakhir</th><th>Status / kondisi</th><th>Aksi</th></tr></thead><tbody id="stationEquipmentRows">${rows}</tbody></table></div><div class="small text-secondary">Status hanya berubah berdasarkan riwayat yang telah disetujui Pengawas/Admin. Data yang belum disetujui tidak dihitung sebagai bukti pelaksanaan.</div>`;
}

function filterStationEquipment() {
  const a = selectedStation,
    items = ensureStationEquipment(a),
    q = (document.getElementById('stationEquipmentSearch')?.value || '').toLowerCase(),
    type = document.getElementById('stationEquipmentType')?.value || '';
  document.getElementById('stationEquipmentRows').innerHTML =
    items
      .map((item, i) => ({ item, i }))
      .filter((x) => (!q || `${x.item.id} ${x.item.name}`.toLowerCase().includes(q)) && (!type || x.item.type === type))
      .map(({ item, i }) => {
        const p = equipmentHistory(a, item, 'Pemeriksaan'),
          m = equipmentHistory(a, item, 'Perawatan'),
          last = m || p;
        return `<tr><td class="mono">${item.id}</td><td><b>${item.type}</b></td><td>${item.name}</td><td>${p ? `${p.date} · ${p.result}` : 'Belum ada data'}</td><td>${m ? `${m.date} · ${m.result}` : 'Belum ada data'}</td><td><span class="signal ${last ? 'sig-green' : 'sig-yellow'}">${last ? 'Ada bukti disetujui' : 'Belum ada bukti disetujui'}</span><div class="small text-secondary mt-1">Kondisi terakhir: ${last?.result || 'Belum ada hasil'}</div></td><td><button class="btn btn-sm btn-outline-primary me-1" onclick="recordForEquipment('${a.code}',${i})">Riwayat</button>${role === 'Admin' ? `<button class="btn btn-sm btn-outline-secondary me-1" onclick="openEquipmentModal('${a.code}',${i})">Edit</button><button class="btn btn-sm btn-outline-danger" onclick="deleteStationEquipment('${a.code}',${i})">Hapus</button>` : '—'}</td></tr>`;
      })
      .join('') || '<tr><td colspan="7" class="text-center text-secondary">Tidak ada peralatan yang cocok.</td></tr>';
}

function renameStationEquipment(code, index) {
  if (role !== 'Admin') {
    alert('Perubahan master inventaris hanya dapat dilakukan Admin.');
    return;
  }
  const a = stationData.find((x) => x.code === code),
    item = ensureStationEquipment(a)[index];
  if (!item) return;
  const value = prompt('Masukkan nama/kode peralatan sesuai data resmi:', item.name);
  if (value && value.trim()) {
    item.name = value.trim();
    renderDetailTab('spec');
    logUserAction(`Mengubah nama inventaris ${a.station} — ${item.name}`);
  }
}

function openStationModal(code = null) {
  if (role !== 'Admin') return;
  editingStationCode = code;
  const a = code ? stationData.find((x) => x.code === code) : null;
  document.querySelector('#stationCrudModal .modal-title').textContent = a ? 'Edit data stasiun' : 'Tambah stasiun';
  document.getElementById('crudStationName').value = a?.station || '';
  document.getElementById('crudStationCode').value = a?.code || '';
  document.getElementById('crudStationCode').disabled = !!a;
  document.getElementById('crudStationDivision').value = a?.divisi || 'Divisi Regional IV Tanjungkarang';
  document.getElementById('crudStationResort').value = a?.resor || '';
  document.getElementById('crudStationLine').value = a?.lintas || 'Tarahan - Prabumulih';
  document.getElementById('crudStationKm').value = a?.km || '';
  document.getElementById('crudStationSystem').value = a?.system || '';
  document.getElementById('crudStationStatus').value = a?.status || 'Aktif';
  document.getElementById('crudStationTower').value = a?.towerTelekomunikasi || '';
  document.getElementById('crudStationLat').value = a?.lat ?? '';
  document.getElementById('crudStationLng').value = a?.lng ?? '';
  new bootstrap.Modal(document.getElementById('stationCrudModal')).show();
}

function saveStationCrud(e) {
  e.preventDefault();
  if (role !== 'Admin') return;
  const station = document.getElementById('crudStationName').value.trim(),
    code = document.getElementById('crudStationCode').value.trim().toUpperCase(),
    divisi = document.getElementById('crudStationDivision').value.trim(),
    resor = document.getElementById('crudStationResort').value.trim(),
    lintas = document.getElementById('crudStationLine').value.trim(),
    km = document.getElementById('crudStationKm').value.trim(),
    system = document.getElementById('crudStationSystem').value.trim(),
    status = document.getElementById('crudStationStatus').value,
    towerTelekomunikasi = document.getElementById('crudStationTower').value,
    lat = parseFloat(document.getElementById('crudStationLat').value),
    lng = parseFloat(document.getElementById('crudStationLng').value);
  if (!editingStationCode && stationData.some((x) => x.code.toLowerCase() === code.toLowerCase())) {
    alert('Kode stasiun sudah digunakan.');
    return;
  }
  if (editingStationCode) {
    const a = stationData.find((x) => x.code === editingStationCode);
    Object.assign(a, { station, divisi, resor, lintas, km, system, status, towerTelekomunikasi, lat: isNaN(lat) ? null : lat, lng: isNaN(lng) ? null : lng });
    logUserAction(`Mengubah master stasiun ${station} (${code})`);
  } else {
    stationData.push({
      no: Math.max(0, ...stationData.map((x) => Number(x.no) || 0)) + 1,
      station,
      code,
      divisi,
      resor,
      lintas,
      km,
      system,
      status,
      towerTelekomunikasi,
      lat: isNaN(lat) ? null : lat,
      lng: isNaN(lng) ? null : lng,
      mech: 'Belum ada data',
      electric: 'Belum ada data',
      detector: 'Belum ada data',
      certificate: 'Belum ada data',
      owner: '',
      notes: '',
      devices: [],
      docs: [
        'DED',
        'Spesifikasi Teknis',
        'Shop Drawing',
        'As Built Drawing',
        'Data Pemeriksaan & Perawatan',
        'Dokumen Pendukung Lainnya',
      ],
    });
    logUserAction(`Menambahkan master stasiun ${station} (${code})`);
  }
  editingStationCode = null;
  bootstrap.Modal.getInstance(document.getElementById('stationCrudModal')).hide();
  renderAssets();
  renderRoute();
  renderDemoChart();
}

function deleteStation(code) {
  if (role !== 'Admin') return;
  const a = stationData.find((x) => x.code === code);
  if (!a) return;
  if (
    !confirm(`Hapus stasiun ${a.station} beserta inventaris dan jadwal terkait? Tindakan ini tidak dapat dibatalkan.`)
  )
    return;
  stationData = stationData.filter((x) => x.code !== code);
  delete stationEquipment[code];
  maintenanceSchedules = maintenanceSchedules.filter((x) => x.station !== a.station);
  maintenanceHistory = maintenanceHistory.filter((x) => x.station !== a.station);
  logUserAction(`Menghapus master stasiun ${a.station} (${code})`);
  renderAssets();
  renderRoute();
  renderDemoChart();
  renderMaintenance();
  go('assets');
}

function openEquipmentModal(code, index = null) {
  if (role !== 'Admin') return;
  const a = stationData.find((x) => x.code === code);
  if (!a) return;
  const items = ensureStationEquipment(a);
  equipmentCrudStationCode = code;
  editingEquipmentIndex = index;
  const item = index === null ? null : items[index];
  document.querySelector('#equipmentCrudModal .modal-title').textContent = item ? 'Edit peralatan' : 'Tambah peralatan';
  document.getElementById('crudEquipmentType').value = item?.type || 'Tiang Sinyal';
  document.getElementById('crudEquipmentCode').value = item?.id || '';
  document.getElementById('crudEquipmentName').value = item?.name || '';
  new bootstrap.Modal(document.getElementById('equipmentCrudModal')).show();
}

function saveEquipmentCrud(e) {
  e.preventDefault();
  if (role !== 'Admin') return;
  const a = stationData.find((x) => x.code === equipmentCrudStationCode);
  if (!a) return;
  const items = ensureStationEquipment(a),
    type = document.getElementById('crudEquipmentType').value,
    id = document.getElementById('crudEquipmentCode').value.trim(),
    name = document.getElementById('crudEquipmentName').value.trim();
  if (items.some((x, i) => x.id.toLowerCase() === id.toLowerCase() && i !== editingEquipmentIndex)) {
    alert('Kode peralatan sudah digunakan pada stasiun ini.');
    return;
  }
  if (editingEquipmentIndex === null) {
    items.push({ id, type, name });
    logUserAction(`Menambahkan peralatan ${a.station} — ${id} / ${name}`);
  } else {
    Object.assign(items[editingEquipmentIndex], { id, type, name });
    logUserAction(`Mengubah peralatan ${a.station} — ${id} / ${name}`);
  }
  bootstrap.Modal.getInstance(document.getElementById('equipmentCrudModal')).hide();
  renderDetailTab('spec');
}

function deleteStationEquipment(code, index) {
  if (role !== 'Admin') return;
  const a = stationData.find((x) => x.code === code),
    items = ensureStationEquipment(a),
    item = items[index];
  if (!item || !confirm(`Hapus peralatan ${item.name} (${item.id})?`)) return;
  items.splice(index, 1);
  logUserAction(`Menghapus peralatan ${a.station} — ${item.id} / ${item.name}`);
  renderDetailTab('spec');
}
