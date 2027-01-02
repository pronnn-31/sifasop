function renderUserActivityLog() {
  const el = document.getElementById('userActivityLogRows');
  if (!el) return;
  el.innerHTML =
    userActivityLog
      .map(
        (x) =>
          `<tr><td class="mono">${x.time}</td><td>${escapeHTML(x.user)}</td><td>${x.role}</td><td>${escapeHTML(x.action)}</td><td>${x.module}</td></tr>`,
      )
      .join('') ||
    '<tr><td colspan="5" class="text-center text-secondary py-3">Belum ada aktivitas pada sesi ini.</td></tr>';
}

function showDemoNotice() {
  alert(
    'Fitur administrasi ini masih berupa prototype frontend. Form dan penyimpanan akun akan diaktifkan setelah backend tersedia.',
  );
}

function renderPermissions() {
  let rows = [
    ['Lihat seluruh data', 0],
    ['Ubah seluruh data & jadwal', 1],
    ['Input riwayat kegiatan', 2],
    ['ACC / tolak riwayat', 3],
    ['Lihat log aktivitas pengguna', 4],
  ];
  document.getElementById('permissionRows').innerHTML = rows
    .map(
      (r) =>
        '<tr><td class="fw-bold">' +
        r[0] +
        '</td>' +
        ['Admin', 'Pengawas', 'Petugas']
          .map(
            (x, i) =>
              '<td class="' +
              (permissions[x][r[1]] === '✓' ? 'text-success fw-bold' : 'text-secondary') +
              '">' +
              permissions[x][r[1]] +
              '</td>',
          )
          .join('') +
        '</tr>',
    )
    .join('');
}
