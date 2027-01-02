function dueInfo(s) {
  if (!s.last) return { due: s.start || '', status: 'Belum ada riwayat' };
  const due = dateAdd(s.last, periods[s.period], s.period);
  const delta = Math.round((new Date(due + 'T12:00:00') - new Date(isoToday() + 'T12:00:00')) / 86400000);
  return { due, status: delta < 0 ? 'Terlambat' : delta <= 14 ? 'Segera jatuh tempo' : 'Normal' };
}

function statusSignal(st) {
  return st === 'Normal'
    ? 'sig-green'
    : st === 'Segera jatuh tempo'
      ? 'sig-yellow'
      : st === 'Terlambat'
        ? 'sig-red'
        : 'sig-muted';
}

function setActivityType(type) {
  activeActivityType = type;
  document.getElementById('activityTabInspection').classList.toggle('active', type === 'Pemeriksaan');
  document.getElementById('activityTabMaintenance').classList.toggle('active', type === 'Perawatan');
  const q = document.getElementById('qualificationLabel');
  if (q)
    q.textContent = type === 'Pemeriksaan' ? 'Kualifikasi / kompetensi pemeriksa' : 'Kualifikasi / kompetensi perawat';
  renderMaintenance();
}

function renderMaintenance() {
  const q = (document.getElementById('maintSearch')?.value || '').toLowerCase(),
    period = document.getElementById('maintPeriodFilter')?.value || '',
    status = document.getElementById('maintStatusFilter')?.value || '';
  const rows = maintenanceSchedules
    .filter((s) => s.type === activeActivityType)
    .map((s) => ({ ...s, ...dueInfo(s) }))
    .filter(
      (s) =>
        (!q || (s.station + ' ' + s.equipment).toLowerCase().includes(q)) &&
        (!period || s.period === period) &&
        (!status || s.status === status),
    );
  const all = maintenanceSchedules.filter((s) => s.type === activeActivityType).map((s) => ({ ...s, ...dueInfo(s) }));
  document.getElementById('scheduleHeading').textContent = 'Jadwal ' + activeActivityType.toLowerCase() + ' peralatan';
  document.getElementById('historyHeading').textContent = 'Riwayat ' + activeActivityType.toLowerCase();
  document.getElementById('maintStatTotal').textContent = all.length;
  document.getElementById('maintStatDone').textContent = all.filter((s) => s.last).length;
  document.getElementById('maintStatSoon').textContent = all.filter((s) => s.status === 'Segera jatuh tempo').length;
  document.getElementById('maintStatLate').textContent = all.filter((s) => s.status === 'Terlambat').length;
  document.getElementById('maintenanceScheduleRows').innerHTML =
    rows
      .map(
        (s) =>
          `<tr><td><b>${s.station}</b></td><td>${s.equipment}</td><td><span class="role-chip">${s.period}</span></td><td>${dateFmt(s.last)}</td><td class="fw-bold">${dateFmt(s.due)}</td><td><span class="signal ${statusSignal(s.status)}">${s.status}</span></td><td>${role === 'Admin' ? `<button class="btn btn-sm btn-outline-secondary me-1" onclick="openScheduleModal(${s.id})">Edit</button><button class="btn btn-sm btn-outline-danger me-1" onclick="deleteSchedule(${s.id})">Hapus</button><button class="btn btn-sm btn-outline-primary" onclick="recordForSchedule(${s.id})">Input</button>` : ['Pengawas', 'Petugas'].includes(role) ? `<button class="btn btn-sm btn-outline-primary" onclick="recordForSchedule(${s.id})">Input riwayat</button>` : '—'}</td></tr>`,
      )
      .join('') ||
    '<tr><td colspan="7" class="text-center text-secondary py-4">Tidak ada jadwal sesuai filter.</td></tr>';
  const hist = maintenanceHistory
    .filter((h) => h.type === activeActivityType && h.approvalStatus === 'Disetujui')
    .sort((a, b) => b.date.localeCompare(a.date));
  document.getElementById('historyCount').textContent = hist.length + ' catatan disetujui';
  document.getElementById('maintenanceHistoryRows').innerHTML =
    hist
      .map(
        (h) =>
          `<tr><td class="mono">${dateFmt(h.date)}</td><td>${h.station}</td><td>${h.equipment}</td><td>${h.period}</td><td><span class="signal ${h.result === 'Baik' ? 'sig-green' : h.result === 'Perlu tindak lanjut' ? 'sig-yellow' : 'sig-red'}">${h.result}</span></td><td>${h.officer || '—'}</td><td><small>Kualifikasi: ${escapeHTML(h.qualification || '—')}<br>Kesesuaian peralatan: ${escapeHTML(h.assetMatch || 'Belum dievaluasi')} · APD: ${escapeHTML(h.ppe || 'Belum dievaluasi')}<br>Bukti rekaman/dokumentasi: ${escapeHTML(h.documentation || 'Belum dievaluasi')}</small></td><td>${h.docLink ? `<a href="${escapeHTML(h.docLink)}" target="_blank" rel="noopener">Buka bukti <i class="bi bi-box-arrow-up-right"></i></a>` : '—'}</td><td>${escapeHTML(h.notes || '—')}</td><td><span class="signal sig-green">Disetujui</span></td></tr>`,
      )
      .join('') ||
    '<tr><td colspan="10" class="text-center text-secondary py-4">Belum ada riwayat yang disetujui.</td></tr>';
  renderPendingApprovals();
  renderUserActivityLog();
}

function renderPendingApprovals() {
  const pending = maintenanceHistory.filter(
    (h) => h.approvalStatus === 'Menunggu Persetujuan' && h.type === activeActivityType,
  );
  const el = document.getElementById('pendingRows');
  document.getElementById('pendingCount').textContent = pending.length + ' menunggu persetujuan';
  document.getElementById('approvalPanel').style.display =
    role === 'Admin' || role === 'Pengawas' || role === 'Petugas' ? '' : 'none';
  if (!el) return;
  el.innerHTML =
    pending
      .map(
        (h) =>
          `<tr><td>${dateFmt(h.date)}</td><td>${h.type}</td><td><b>${h.station}</b><div class="text-secondary">${h.equipment}</div></td><td>${h.period}</td><td>${escapeHTML(h.officer || '—')}</td><td><small>Kondisi: ${escapeHTML(h.condition || '—')}<br>Kualifikasi: ${escapeHTML(h.qualification || '—')}<br>Kesesuaian peralatan: ${escapeHTML(h.assetMatch || 'Belum dievaluasi')} · APD: ${escapeHTML(h.ppe || 'Belum dievaluasi')}<br>Bukti rekaman/dokumentasi: ${escapeHTML(h.documentation || 'Belum dievaluasi')}</small></td><td>${h.docLink ? `<a href="${escapeHTML(h.docLink)}" target="_blank" rel="noopener">Buka bukti</a>` : '<span class="text-danger">Belum ada tautan</span>'}</td><td>${role === 'Pengawas' || role === 'Admin' ? `<button class="btn btn-sm btn-success me-1" onclick="reviewActivity(${h.id},'Disetujui')">ACC</button><button class="btn btn-sm btn-outline-danger" onclick="reviewActivity(${h.id},'Ditolak')">Minta perbaikan</button>` : `<span class="signal sig-yellow">Menunggu persetujuan</span>`}</td></tr>`,
      )
      .join('') ||
    '<tr><td colspan="8" class="text-center text-secondary py-3">Tidak ada dokumen yang menunggu persetujuan.</td></tr>';
}

function reviewActivity(id, status) {
  if (!['Admin', 'Pengawas'].includes(role)) {
    alert('Hanya Pengawas atau Admin yang dapat memberikan persetujuan.');
    return;
  }
  const h = maintenanceHistory.find((x) => x.id === id);
  if (!h) return;
  if (
    status === 'Disetujui' &&
    (!h.docLink ||
      h.assetMatch !== 'Sesuai' ||
      h.ppe !== 'Sesuai' ||
      h.documentation !== 'Sesuai dan relevan' ||
      !h.qualification)
  ) {
    alert(
      'Bukti belum memenuhi kriteria minimum. Pastikan tautan bukti, kesesuaian peralatan, APD, bukti rekaman/dokumentasi, dan kualifikasi telah lengkap serta sesuai.',
    );
    return;
  }
  h.approvalStatus = status;
  h.reviewedBy = document.getElementById('loginUser').value || role;
  h.reviewedAt = new Date().toISOString();
  if (status === 'Disetujui') {
    let s = maintenanceSchedules.find(
      (x) =>
        x.type === h.type &&
        x.station === h.station &&
        x.equipment.toLowerCase() === h.equipment.toLowerCase() &&
        x.period === h.period,
    );
    if (s) s.last = h.date;
    else
      maintenanceSchedules.push({
        id: newId(),
        type: h.type,
        station: h.station,
        equipment: h.equipment,
        period: h.period,
        last: h.date,
        note: 'Dibuat dari riwayat yang disetujui',
      });
  }
  logUserAction(`${status} riwayat ${h.type.toLowerCase()} — ${h.station} / ${h.equipment}`);
  renderMaintenance();
}

function resetMaintenanceFilters() {
  document.getElementById('maintSearch').value = '';
  document.getElementById('maintPeriodFilter').value = '';
  document.getElementById('maintStatusFilter').value = '';
  renderMaintenance();
}

function fillMaintenanceStations() {
  ['activityStation', 'scheduleStation'].forEach((id) => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = stationData.map((s) => `<option>${s.station}</option>`).join('');
  });
}

function fillEquipment(p, selected) {
  const a = stationData.find((x) => x.station === document.getElementById(p + 'Station').value),
    sel = document.getElementById(p + 'Equipment');
  const items = a ? [...ensureStationEquipment(a)].sort((x, y) => x.id.localeCompare(y.id, 'id', { numeric: true })) : [];
  const opsi = items.map((e) => new Option(`${e.id} — ${e.name}`, e.id));
  if (selected && !items.some((e) => e.id === selected)) opsi.push(new Option(selected, selected));
  sel.replaceChildren(new Option(opsi.length ? 'Pilih peralatan' : 'Belum ada peralatan di stasiun ini', ''), ...opsi);
  sel.value = selected || '';
}

function recordForEquipment(code, index) {
  const a = stationData.find((x) => x.code === code),
    item = ensureStationEquipment(a)[index];
  go('maintenance');
  openActivityModal();
  document.getElementById('activityStation').value = a.station;
  fillEquipment('activity', item.id);
}

function openActivityModal() {
  if (!['Admin', 'Pengawas', 'Petugas'].includes(role)) return;
  fillMaintenanceStations();
  document.getElementById('activityTypeInput').value = activeActivityType;
  document.getElementById('qualificationLabel').textContent =
    activeActivityType === 'Pemeriksaan' ? 'Kualifikasi / kompetensi pemeriksa' : 'Kualifikasi / kompetensi perawat';
  document.getElementById('activityDate').value = isoToday();
  fillEquipment('activity');
  document.getElementById('activityNotes').value = '';
  document.getElementById('activityOfficer').value = document.getElementById('loginUser').value || '';
  document.getElementById('activityEvidence').value = '';
  ['evidenceCondition', 'evidenceQualification'].forEach((id) => (document.getElementById(id).value = ''));
  ['evidenceAssetMatch', 'evidencePPE', 'evidenceDocumentation'].forEach(
    (id) => (document.getElementById(id).selectedIndex = 0),
  );
  new bootstrap.Modal(document.getElementById('activityModal')).show();
}

function recordForSchedule(id) {
  const s = maintenanceSchedules.find((x) => x.id === id);
  if (!s) return;
  fillMaintenanceStations();
  document.getElementById('activityTypeInput').value = s.type;
  document.getElementById('qualificationLabel').textContent =
    s.type === 'Pemeriksaan' ? 'Kualifikasi / kompetensi pemeriksa' : 'Kualifikasi / kompetensi perawat';
  document.getElementById('activityStation').value = s.station;
  fillEquipment('activity', s.equipment);
  document.getElementById('activityPeriod').value = s.period;
  document.getElementById('activityDate').value = isoToday();
  document.getElementById('activityNotes').value = '';
  document.getElementById('activityOfficer').value = document.getElementById('loginUser').value || '';
  document.getElementById('activityEvidence').value = '';
  ['evidenceCondition', 'evidenceQualification'].forEach((id) => (document.getElementById(id).value = ''));
  ['evidenceAssetMatch', 'evidencePPE', 'evidenceDocumentation'].forEach(
    (id) => (document.getElementById(id).selectedIndex = 0),
  );
  new bootstrap.Modal(document.getElementById('activityModal')).show();
}

function saveActivity(e) {
  e.preventDefault();
  const h = {
    id: newId(),
    type: document.getElementById('activityTypeInput').value,
    date: document.getElementById('activityDate').value,
    station: document.getElementById('activityStation').value,
    equipment: document.getElementById('activityEquipment').value.trim(),
    period: document.getElementById('activityPeriod').value,
    result: document.getElementById('activityResult').value,
    officer:
      document.getElementById('activityOfficer').value.trim() || document.getElementById('loginUser').value || role,
    docLink: document.getElementById('activityEvidence').value.trim(),
    condition: document.getElementById('evidenceCondition').value.trim(),
    qualification: document.getElementById('evidenceQualification').value.trim(),
    assetMatch: document.getElementById('evidenceAssetMatch').value,
    ppe: document.getElementById('evidencePPE').value,
    documentation: document.getElementById('evidenceDocumentation').value,
    notes: document.getElementById('activityNotes').value.trim(),
    approvalStatus: role === 'Pengawas' || role === 'Admin' ? 'Menunggu Persetujuan' : 'Menunggu Persetujuan',
    submittedBy: document.getElementById('loginUser').value || role,
  };
  maintenanceHistory.unshift(h);
  logUserAction(`Mengirim bukti rekaman ${h.type.toLowerCase()} untuk evaluasi — ${h.station} / ${h.equipment}`);
  activeActivityType = h.type;
  bootstrap.Modal.getInstance(document.getElementById('activityModal')).hide();
  setActivityType(h.type);
}

function openScheduleModal(id = null) {
  if (role !== 'Admin') {
    alert('Pengaturan jadwal hanya dapat dilakukan Admin.');
    return;
  }
  fillMaintenanceStations();
  editingScheduleId = id;
  const s = id ? maintenanceSchedules.find((x) => x.id === id) : null;
  document.querySelector('#scheduleModal .modal-title').textContent = s
    ? 'Ubah jadwal kegiatan'
    : 'Tambah interval jadwal';
  document.querySelector('#scheduleModal button[type=submit]').textContent = s ? 'Simpan perubahan' : 'Tambah jadwal';
  document.getElementById('scheduleType').value = s?.type || activeActivityType;
  document.getElementById('scheduleStation').value = s?.station || stationData[0].station;
  document.getElementById('schedulePeriod').value = s?.period || '1 Bulanan';
  document.getElementById('scheduleStart').value = s?.start || s?.last || isoToday();
  fillEquipment('schedule', s?.equipment);
  document.getElementById('scheduleNotes').value = s?.note || '';
  new bootstrap.Modal(document.getElementById('scheduleModal')).show();
}

function saveSchedule(e) {
  e.preventDefault();
  if (role !== 'Admin') return;
  const type = document.getElementById('scheduleType').value,
    station = document.getElementById('scheduleStation').value,
    equipment = document.getElementById('scheduleEquipment').value.trim(),
    period = document.getElementById('schedulePeriod').value,
    start = document.getElementById('scheduleStart').value,
    note = document.getElementById('scheduleNotes').value.trim();
  if (
    maintenanceSchedules.some(
      (s) =>
        s.id !== editingScheduleId &&
        s.type === type &&
        s.station === station &&
        s.equipment.toLowerCase() === equipment.toLowerCase() &&
        s.period === period,
    )
  ) {
    alert('Jadwal dengan jenis kegiatan, peralatan, dan interval tersebut sudah terdaftar.');
    return;
  }
  if (editingScheduleId) {
    const s = maintenanceSchedules.find((x) => x.id === editingScheduleId);
    Object.assign(s, { type, station, equipment, period, start, note });
    logUserAction(`Mengubah jadwal ${type.toLowerCase()} — ${station} / ${equipment} (${period})`);
  } else {
    maintenanceSchedules.push({ id: newId(), type, station, equipment, period, last: '', start, note });
    logUserAction(`Menambahkan jadwal ${type.toLowerCase()} — ${station} / ${equipment} (${period})`);
  }
  editingScheduleId = null;
  activeActivityType = type;
  bootstrap.Modal.getInstance(document.getElementById('scheduleModal')).hide();
  setActivityType(type);
}

function deleteSchedule(id) {
  if (role !== 'Admin') return;
  const s = maintenanceSchedules.find((x) => x.id === id);
  if (
    !s ||
    !confirm(`Hapus jadwal ${s.type} ${s.equipment} (${s.period})? Riwayat yang sudah disetujui tidak ikut dihapus.`)
  )
    return;
  maintenanceSchedules = maintenanceSchedules.filter((x) => x.id !== id);
  logUserAction(`Menghapus jadwal ${s.type.toLowerCase()} — ${s.station} / ${s.equipment} (${s.period})`);
  renderMaintenance();
}
