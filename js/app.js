function logUserAction(action, module = 'Pemeriksaan & Perawatan') {
  userActivityLog.unshift({
    time: new Date().toLocaleString('id-ID'),
    user: document.getElementById('loginUser')?.value || role,
    role,
    action,
    module,
  });
}

function enterApp() {
  role = document.getElementById('loginRole').value;
  document.getElementById('adminWorkspace').style.display = role === 'Admin' ? 'block' : 'none';
  document.getElementById('login').classList.add('d-none');
  document.getElementById('app').classList.remove('d-none');
  document.getElementById('roleLabel').textContent = role.toUpperCase();
  document.getElementById('userInitial').textContent = (document.getElementById('loginUser').value || role)
    .charAt(0)
    .toUpperCase();
  document.querySelectorAll('.side-link').forEach((a) => {
    a.style.display = menuAccess[role].includes(a.dataset.page) ? 'flex' : 'none';
  });
  document.querySelectorAll('[data-write]').forEach((b) => (b.style.display = role === 'Admin' ? '' : 'none'));
  document.getElementById('scheduleAction').style.display = role === 'Admin' ? '' : 'none';
  document.getElementById('activityAction').style.display = ['Admin', 'Pengawas', 'Petugas'].includes(role)
    ? ''
    : 'none';
  renderPermissions();
  renderMaster();
  setupAssetFilters();
  renderRoute();
  renderDemoChart();
  renderMaintenance();
  go('dashboard');
}

function logout() {
  document.getElementById('app').classList.add('d-none');
  document.getElementById('login').classList.remove('d-none');
}

function go(p) {
  document.querySelectorAll('.page').forEach((x) => x.classList.remove('active'));
  let el = document.getElementById('page-' + p);
  if (!el) return;
  el.classList.add('active');
  document.querySelectorAll('.side-link').forEach((x) => x.classList.toggle('active', x.dataset.page === p));
  let a = document.querySelector('.side-link[data-page="' + p + '"]');
  document.getElementById('topTitle').textContent = a ? a.innerText.trim() : 'Detail aset';
  document.getElementById('crumb').textContent = document.getElementById('topTitle').textContent;
  document.getElementById('sidebar').classList.remove('open');
  window.scrollTo(0, 0);
}

function toggleDark() {
  document.body.classList.toggle('dark');
  localStorage.setItem('sifasop-dark', document.body.classList.contains('dark') ? '1' : '0');
}

function renderMaster() {
  let items = ['Lintas', 'Stasiun', 'Resor', 'Sistem persinyalan', 'Jenis peralatan', 'Jenis sertifikat'];
  document.getElementById('masterCards').innerHTML = items
    .map(
      (x, i) =>
        '<div class="col-md-4"><div class="panel p-3"><div class="d-flex justify-content-between"><div class="fw-bold">' +
        x +
        '</div><i class="bi ' +
        ['bi-signpost-split', 'bi-building', 'bi-diagram-2', 'bi-bezier', 'bi-cpu', 'bi-patch-check'][i] +
        ' text-primary fs-5"></i></div><div class="text-secondary small mt-2">Belum ada data</div></div></div>',
    )
    .join('');
}

function updateClock() {
  document.getElementById('clock').textContent = new Date().toLocaleString('id-ID', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
