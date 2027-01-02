const db = supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const newId = () => Date.now() * 1000 + Math.floor(Math.random() * 1000);
const pick = (cols) => (o) => Object.fromEntries(cols.split(' ').map((c) => [c, o[c] ?? null]));
const showApp = window.enterApp;

// urutan penting: stasiun sebelum peralatan
const TABLES = {
  stations: {
    keys: ['code'],
    rows: () =>
      stationData.map(
        pick(
          'code no divisi resor lintas station km status system mech electric detector certificate owner notes devices docs towerTelekomunikasi lat lng',
        ),
      ),
  },
  equipment: {
    keys: ['station_code', 'code'],
    rows: () =>
      Object.entries(stationEquipment)
        .filter(([s]) => stationData.some((a) => a.code === s))
        .flatMap(([s, l]) => l.map((e) => ({ station_code: s, code: e.id, type: e.type, name: e.name }))),
  },
  schedules: {
    keys: ['id'],
    rows: () =>
      maintenanceSchedules.map((s) => ({
        ...pick('id type station equipment period note')(s),
        last: s.last || null,
        start: s.start || null,
      })),
  },
  history: {
    keys: ['id'],
    rows: () =>
      maintenanceHistory.map(
        pick(
          'id type date station equipment period result officer docLink condition qualification assetMatch ppe documentation notes approvalStatus',
        ),
      ),
  },
};
let snapshot = {},
  queue = Promise.resolve();
const keyOf = (t, r) => TABLES[t].keys.map((k) => r[k]).join('|');
const index = (t) => new Map(TABLES[t].rows().map((r) => [keyOf(t, r), r]));
const must = ({ data, error }) => {
  if (error) throw error;
  return data;
};
const match = (q, t, r) => TABLES[t].keys.reduce((x, k) => x.eq(k, r[k]), q);

async function loadAll() {
  // ambil per 1000 baris supaya data besar tidak terpotong
  const get = async (t, col) => {
    const semua = [];
    for (let dari = 0; ; ) {
      let q = db.from(t).select('*').order(col);
      if (t === 'equipment') q = q.order('station_code');
      const baris = must(await q.range(dari, dari + 999));
      if (!baris.length) return semua;
      semua.push(...baris);
      dari += baris.length;
    }
  };
  const [st, eq, sc, hi, lay, logs] = await Promise.all([
    get('stations', 'no'),
    get('equipment', 'code'),
    get('schedules', 'id'),
    get('history', 'id'),
    get('layouts', 'version'),
    get('activity_log', 'created_at'),
  ]);
  stationData = st;
  maintenanceSchedules = sc;
  maintenanceHistory = hi;
  st.forEach(
    (a) =>
      (stationEquipment[a.code] = eq
        .filter((e) => e.station_code === a.code)
        .map((e) => ({ id: e.code, type: e.type, name: e.name }))),
  );
  selectedStation = st.find((a) => a.code === selectedStation?.code) || st[0];
  await loadLayouts(lay);
  userActivityLog = logs
    .reverse()
    .map((l) => ({
      time: new Date(l.created_at).toLocaleString('id-ID'),
      user: l.actor,
      role: l.role,
      action: l.action,
      module: l.module,
    }));
  Object.keys(TABLES).forEach((t) => (snapshot[t] = index(t)));
}

function refresh() {
  document.getElementById('statAssets').textContent = stationData.length;
  renderAssets();
  renderRoute();
  renderDemoChart();
  renderMaintenance();
}

// Kirim hanya baris yang berubah
function sync(only) {
  const tables = only || (role === 'Admin' ? Object.keys(TABLES) : ['history']);
  const now = Object.fromEntries(tables.map((t) => [t, index(t)]));
  queue = queue
    .then(async () => {
      for (const t of tables) {
        const old = snapshot[t];
        for (const [k, r] of now[t]) {
          if (!old.has(k)) must(await db.from(t).insert(r));
          else if (JSON.stringify(old.get(k)) !== JSON.stringify(r)) {
            if (!must(await match(db.from(t).update(r), t, r).select()).length)
              throw new Error('Anda tidak berhak mengubah data ini.');
          }
        }
        for (const [k, r] of old) if (!now[t].has(k)) must(await match(db.from(t).delete(), t, r));
        snapshot[t] = now[t];
      }
      if (only) {
        await loadAll();
        refresh();
      }
    })
    .catch(async (e) => {
      alert('Gagal menyimpan: ' + e.message);
      await loadAll();
      refresh();
    });
}

const wrap = (name, after) => {
  const f = window[name];
  window[name] = function (...a) {
    const r = f.apply(this, a);
    after();
    return r;
  };
};
[
  'saveActivity',
  'saveSchedule',
  'deleteSchedule',
  'saveStationCrud',
  'deleteStation',
  'saveEquipmentCrud',
  'deleteStationEquipment',
  'renameStationEquipment',
].forEach((n) => wrap(n, () => sync()));
// jadwal diperbarui oleh trigger database saat disetujui
wrap('reviewActivity', () => sync(['history']));

const addLog = window.logUserAction;
window.logUserAction = (action, module = 'Pemeriksaan & Perawatan') => {
  addLog(action, module);
  db.from('activity_log')
    .insert({ action, module })
    .then(({ error }) => error && console.error(error));
};

// Hanya http(s) yang diterima; mengembalikan '' jika tidak valid
function safeUrl(value) {
  try {
    const u = new URL(String(value || '').trim());
    return ['http:', 'https:'].includes(u.protocol) ? u.href : '';
  } catch {
    return '';
  }
}
// Tautan Google Drive/Docs diubah ke bentuk pratinjau agar bisa ditampilkan di halaman
function embedUrl(value) {
  const url = safeUrl(value);
  if (!url) return '';
  const u = new URL(url);
  if (u.hostname === 'drive.google.com') {
    const folder = u.pathname.match(/\/folders\/([\w-]+)/)?.[1];
    if (folder) return `https://drive.google.com/embeddedfolderview?id=${folder}#list`;
    const id = u.pathname.match(/\/file\/d\/([\w-]+)/)?.[1] || u.searchParams.get('id');
    if (id && /^[\w-]+$/.test(id)) return `https://drive.google.com/file/d/${id}/preview`;
  }
  if (u.hostname === 'docs.google.com') {
    const m = u.pathname.match(/^\/(document|spreadsheets|presentation)\/d\/([\w-]{20,})/);
    if (m) return `https://docs.google.com/${m[1]}/d/${m[2]}/preview`;
  }
  return url;
}
const isImageUrl = (url) => /\.(png|jpe?g|webp|gif)(\?|#|$)/i.test(url);

async function loadLayouts(rows) {
  Object.keys(stationLayoutStore).forEach((k) => delete stationLayoutStore[k]);
  if (!rows.length) return;
  const files = rows.filter((r) => !safeUrl(r.path)).map((r) => r.path);
  const urls = files.length ? must(await db.storage.from('layouts').createSignedUrls(files, 3600)) : [];
  const signed = new Map(files.map((p, i) => [p, urls[i].signedUrl]));
  rows.forEach((r) => {
    const d = (stationLayoutStore[r.station_code] ||= { current: null, logs: [] });
    const date = new Date(r.created_at).toLocaleString('id-ID');
    if (d.current) d.logs.push({ ...d.current, archivedAt: date });
    d.current = { version: r.version, name: r.name, mime: r.mime, note: r.note, date, data: signed.get(r.path) || embedUrl(r.path) };
  });
}

let uploading = false;
window.saveStationLayout = async (e) => {
  e.preventDefault();
  const code = document.getElementById('layoutStationCode').value,
    file = document.getElementById('layoutFile').files[0];
  if (role !== 'Admin' || !file || uploading) return;
  const button = e.target.querySelector('[type=submit]');
  uploading = true;
  if (button) button.disabled = true;
  try {
    const last = must(
      await db
        .from('layouts')
        .select('version')
        .eq('station_code', code)
        .order('version', { ascending: false })
        .limit(1),
    );
    const version = (last[0]?.version || 0) + 1;
    const path = `${code}/${newId()}-${file.name.replace(/[^\w.-]/g, '_')}`;
    must(await db.storage.from('layouts').upload(path, file));
    must(
      await db
        .from('layouts')
        .insert({
          station_code: code,
          version,
          name: file.name.replace(/[<>"]/g, ''),
          mime: file.type,
          path,
          note: document.getElementById('layoutNote').value.trim(),
        }),
    );
    logUserAction(`Memperbarui layout ${code} ke versi ${version}`, 'Layout Emplasemen');
    await loadAll();
    bootstrap.Modal.getInstance(document.getElementById('layoutCrudModal')).hide();
    renderDetailTab('layout');
  } catch (err) {
    alert('Gagal mengunggah: ' + err.message);
  } finally {
    uploading = false;
    if (button) button.disabled = false;
  }
};

async function start(user) {
  const p = must(await db.from('profiles').select('full_name, role').eq('id', user.id).single());
  document.getElementById('loginRole').value = p.role;
  document.getElementById('loginUser').type = 'text';
  document.getElementById('loginUser').value = p.full_name;
  await loadAll();
  showApp();
  document.getElementById('statAssets').textContent = stationData.length;
}

window.enterApp = async () => {
  try {
    const { user } = must(
      await db.auth.signInWithPassword({
        email: document.getElementById('loginUser').value.trim(),
        password: document.getElementById('loginPass').value,
      }),
    );
    await start(user);
  } catch (e) {
    alert('Gagal masuk: ' + e.message);
  }
};
window.logout = async () => {
  await queue;
  await db.auth.signOut();
  location.reload();
};
db.auth.getSession().then(({ data }) => data.session && start(data.session.user).catch((e) => alert(e.message)));

// ===== Sertifikat, pemblokiran, pengguna, angka dasbor =====
let certs = [],
  changes = [],
  users = [];
const esc = (v) => escapeHTML(String(v ?? ''));
const q = (s) => document.querySelector(s);
const qa = (s) => document.querySelectorAll(s);
const btn = (label, call) =>
  `<button class="btn btn-sm btn-outline-secondary me-1" onclick="${call}">${label}</button>`;
const certCols = [1, 2, 3].flatMap((i) => [`no${i}`, `owner${i}`, `year${i}`]);
const isAdmin = () => role === 'Admin';
const blocked = () => changes.filter((c) => !c.opened_at);
const stationOpts = () => [['', '— tanpa stasiun —'], ...stationData.map((s) => [s.code, s.station])];

const baseLoad = loadAll;
loadAll = async () => {
  await baseLoad();
  const get = async (t, col) => must(await db.from(t).select('*').order(col));
  [certs, changes, users] = await Promise.all([
    get('certificates', 'id'),
    get('asset_changes', 'id'),
    get('profiles', 'full_name'),
  ]);
};

// Form dialog serbaguna. fields: [key, label, type | opsi]
function form(title, fields, data, onSave) {
  const d = document.createElement('dialog');
  d.style.cssText = 'border:0;border-radius:12px;width:min(480px,94vw);max-height:90vh;overflow:auto;padding:20px';
  d.innerHTML = `<form><h5>${title}</h5>${fields
    .map(
      ([k, label, t = 'text']) =>
        `<label class="form-label small mt-2">${label}</label>` +
        (Array.isArray(t)
          ? `<select name="${k}" class="form-select">${t
              .map((o) => {
                const [v, n] = Array.isArray(o) ? o : [o, o];
                return `<option value="${esc(v)}" ${v === data[k] ? 'selected' : ''}>${esc(n)}</option>`;
              })
              .join('')}</select>`
          : t === 'checkbox'
            ? `<input name="${k}" type="checkbox" class="form-check-input d-block">`
            : `<input name="${k}" type="${t}" class="form-control" ${t === 'file' ? 'accept="application/pdf,.pdf"' : `value="${esc(data[k])}"`}>`),
    )
    .join('')}
    <div class="text-end mt-3"><button type="button" class="btn btn-light me-2">Batal</button><button class="btn btn-primary">Simpan</button></div></form>`;
  document.body.append(d);
  d.showModal();
  // pilihan "sumber berkas": tampilkan hanya isian yang relevan
  d.querySelectorAll('select[name^="mode"]').forEach((select) => {
    const n = select.name.slice(4);
    const toggle = () =>
      ['file', 'link'].forEach((kind) => {
        const input = d.querySelector(`[name="${kind}${n}"]`);
        const hidden = select.value !== (kind === 'file' ? 'pdf' : 'link');
        input.hidden = input.previousElementSibling.hidden = hidden;
        input.disabled = hidden;
      });
    select.addEventListener('change', toggle);
    toggle();
  });
  d.addEventListener('close', () => d.remove());
  d.querySelector('[type=button]').onclick = () => d.close();
  d.querySelector('form').onsubmit = async (e) => {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    Object.keys(v).forEach((k) => typeof v[k] === 'string' && (v[k] = v[k].trim() || null));
    const save = e.submitter;
    if (save) save.disabled = true;
    try {
      await onSave(v);
      d.close();
      await loadAll();
      refresh();
    } catch (err) {
      alert('Gagal: ' + err.message);
      if (save) save.disabled = false;
    }
  };
}

window.addChange = () =>
  form(
    'Catat perubahan aset',
    [
      ['station_code', 'Stasiun', stationData.map((s) => [s.code, s.station])],
      ['changed_on', 'Tanggal', 'date'],
      ['description', 'Perubahan / aset terdampak'],
    ],
    { changed_on: isoToday() },
    async (v) => {
      must(await db.from('asset_changes').insert(v));
      logUserAction('Memblokir lokasi ' + v.station_code, 'Perubahan');
    },
  );
window.openBlock = (id) =>
  form('Buka blokir', [['evaluation', 'Hasil evaluasi']], {}, async (v) => {
    must(
      await db
        .from('asset_changes')
        .update({ evaluation: v.evaluation, opened_at: new Date().toISOString() })
        .eq('id', id),
    );
    logUserAction('Membuka blokir perubahan #' + id, 'Perubahan');
  });

const userFields = [
  ['full_name', 'Nama'],
  ['role', 'Peran', ['Petugas', 'Pengawas', 'Admin']],
];
window.addUser = () =>
  form(
    'Tambah pengguna',
    [['email', 'Email', 'email'], ['password', 'Kata sandi awal (min. 8)', 'password'], ...userFields],
    {},
    async (v) => {
      const { error } = await db.functions.invoke('admin-users', { body: v });
      if (error) throw new Error((await error.context?.json?.().catch(() => null))?.error || error.message);
      logUserAction('Membuat pengguna ' + v.email, 'Pengguna');
    },
  );
window.editUser = (id) => {
  const u = users.find((x) => x.id === id);
  form(
    'Kelola pengguna',
    [
      ...userFields,
      [
        'active',
        'Status',
        [
          ['true', 'Aktif'],
          ['false', 'Nonaktif'],
        ],
      ],
    ],
    { ...u, active: String(u.active) },
    async (v) => {
      must(
        await db
          .from('profiles')
          .update({ full_name: v.full_name, role: v.role, active: v.active === 'true' })
          .eq('id', id)
          .select()
          .single(),
      );
      logUserAction('Mengubah pengguna ' + u.email, 'Pengguna');
    },
  );
};

const setStats = (sel, values) => qa(sel).forEach((el, i) => values[i] !== undefined && (el.textContent = values[i]));

function renderExtra() {
  const numbers = certs.flatMap((c) => [1, 2, 3].filter((i) => c['no' + i]).map((i) => c['year' + i]));
  const locations = new Set(certs.map((c) => c.location)).size;
  setStats('#page-dashboard > .row .stat-card .stat-value', [
    stationData.length,
    numbers.length,
    numbers.filter((y) => !y).length,
    new Set(blocked().map((c) => c.station_code)).size,
  ]);
  setStats('#page-dashboard > .row .stat-card .stat-note', [
    'Stasiun terdaftar',
    'Nomor sertifikat terisi',
    'Sertifikat tanpa tahun terbit',
    'Lokasi menunggu evaluasi',
  ]);
  setStats('#page-certificates .stat-value', [locations, certs.length, numbers.length]);
  setStats('#adminWorkspace .admin-mini .stat-value', [menuAccess.Admin.length, 3, 6, 'Online']);

  q('#page-certificates tbody').innerHTML = certs
    .map(
      (c, i) =>
        `<tr><td>${i + 1}</td><td>${esc(c.location)}${isAdmin() ? `<div>${btn('Edit', `editCert(${c.id})`)}${btn('Hapus', `delCert(${c.id})`)}</div>` : ''}</td><td>${esc(c.infra)}</td>${certCols.map((k) => `<td>${esc(c[k])}</td>`).join('')}</tr>`,
    )
    .join('');
  const head = q('#page-certificates .panel-head');
  if (!q('#addCert'))
    head.insertAdjacentHTML(
      'beforeend',
      '<button id="addCert" class="btn btn-sm btn-primary" onclick="editCert()">Tambah sertifikat</button>',
    );
  q('#addCert').style.display = isAdmin() ? '' : 'none';

  q('#page-changes [data-write]').onclick = addChange;
  q('#page-changes .panel').lastElementChild.outerHTML =
    `<div class="table-responsive"><table class="table mb-0"><thead><tr><th>Tanggal</th><th>Lokasi</th><th>Perubahan</th><th>Status</th><th>Evaluasi</th></tr></thead><tbody>${
      [...changes]
        .reverse()
        .map(
          (c) =>
            `<tr><td>${dateFmt(c.changed_on)}</td><td>${esc(stationData.find((s) => s.code === c.station_code)?.station)}</td><td>${esc(c.description)}</td><td>${c.opened_at ? '<span class="signal sig-green">Dibuka</span>' : '<span class="signal sig-red">DIBLOKIR – MENUNGGU EVALUASI</span>'}</td><td>${c.opened_at ? esc(c.evaluation) : isAdmin() ? btn('Buka blokir', `openBlock(${c.id})`) : '—'}</td></tr>`,
        )
        .join('') || '<tr><td colspan="5">Belum ada perubahan.</td></tr>'
    }</tbody></table></div>`;

  q('#page-users tbody').innerHTML = users
    .map(
      (u) =>
        `<tr><td><b>${esc(u.full_name)}</b></td><td>${esc(u.email)}</td><td><span class="role-chip">${u.role}</span></td><td><span class="signal ${u.active ? 'sig-green' : 'sig-muted'}">${u.active ? 'Aktif' : 'Nonaktif'}</span></td><td>${btn('Kelola', `editUser('${u.id}')`)}</td></tr>`,
    )
    .join('');
  q('#page-users .panel-head button').onclick = addUser;
  q('#page-users .panel-head .sub-title').textContent = users.length + ' akun terdaftar';

  // tabel contoh admin diganti log nyata
  const demo = q('#adminWorkspace table tbody');
  demo.innerHTML = userActivityLog
    .filter((x) => x.role === 'Admin')
    .slice(0, 5)
    .map(
      (x) =>
        `<tr><td class="mono">${x.time}</td><td>${esc(x.user)}</td><td>${esc(x.action)}</td><td>${esc(x.module)}</td><td><span class="signal sig-green">Tercatat</span></td></tr>`,
    )
    .join('');
  qa('#adminWorkspace .admin-check').forEach((el) => {
    el.querySelector('.signal').textContent = 'Siap';
    el.querySelector('.signal').className = 'signal sig-green ms-auto';
    el.querySelector('i').className = 'bi bi-check-circle-fill text-success';
  });
  setStats('#adminWorkspace .admin-check small', [
    'Admin, Pengawas, Petugas',
    'Diterapkan sesuai peran akun',
    'Tersambung ke Supabase',
    'Tersimpan di tabel activity_log',
  ]);
  qa(
    '#adminWorkspace .notice, #adminWorkspace .sig-muted, #page-certificates .panel-head span, #page-users .notice, #page-users .panel-head span',
  ).forEach((el) => (el.style.display = 'none'));
}
wrap('renderMaintenance', renderExtra);

// ===== CRUD jenis peralatan (di dalam form peralatan) =====
(() => {
  const select = document.getElementById('crudEquipmentType');
  const el = (tag, props = {}, ...kids) => {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids);
    return n;
  };
  const list = el('div');
  const input = el('input', { className: 'form-control form-control-sm', placeholder: 'Nama jenis baru' });
  const addButton = el('button', { type: 'button', className: 'btn btn-sm btn-primary', textContent: 'Tambah' });
  const panel = el(
    'div',
    { className: 'border rounded p-2 mt-2 d-none' },
    list,
    el('div', { className: 'd-flex gap-2 mt-2' }, input, addButton),
  );
  const toggle = el('button', {
    type: 'button',
    className: 'btn btn-link btn-sm px-0',
    textContent: 'Kelola jenis peralatan',
    onclick: () => panel.classList.toggle('d-none'),
  });
  select.after(toggle, panel);

  async function load(selected = select.value) {
    const types = must(await db.from('equipment_types').select('name').order('name')).map((t) => t.name);
    select.replaceChildren(...types.map((n) => new Option(n, n)));
    select.value = types.includes(selected) ? selected : types[0] || '';
    list.replaceChildren(
      ...types.map((name) =>
        el(
          'div',
          { className: 'd-flex align-items-center gap-2 py-1' },
          el('span', { className: 'flex-grow-1', textContent: name }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm btn-outline-secondary',
            textContent: 'Ubah',
            onclick: () => rename(name),
          }),
          el('button', {
            type: 'button',
            className: 'btn btn-sm btn-outline-danger',
            textContent: 'Hapus',
            onclick: () => remove(name),
          }),
        ),
      ),
    );
  }

  async function run(action, selected) {
    try {
      await queue;
      const changed = must(await action().select());
      if (!changed.length) throw new Error('Anda tidak berhak mengubah data ini.');
      await loadAll();
      refresh();
      renderDetailTab('spec');
      await load(selected);
    } catch (e) {
      alert(
        e.code === '23505'
          ? 'Jenis itu sudah ada.'
          : e.code === '23503'
            ? 'Jenis masih dipakai peralatan. Ubah dulu jenis peralatan tersebut.'
            : 'Gagal: ' + e.message,
      );
    }
  }
  const add = () => {
    const name = input.value.trim();
    if (name) run(() => db.from('equipment_types').insert({ name }), name).then(() => (input.value = ''));
  };
  const rename = (old) => {
    const name = prompt('Nama jenis baru:', old)?.trim();
    if (name && name !== old)
      run(
        () => db.from('equipment_types').update({ name }).eq('name', old),
        select.value === old ? name : select.value,
      );
  };
  const remove = (name) => {
    if (confirm(`Hapus jenis "${name}"?`)) run(() => db.from('equipment_types').delete().eq('name', name));
  };
  addButton.onclick = add;
  input.onkeydown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      add();
    }
  };

  const open = window.openEquipmentModal;
  window.openEquipmentModal = (code, index = null) => {
    open(code, index);
    panel.classList.add('d-none');
    load(index === null ? select.value : stationEquipment[code]?.[index]?.type).catch((e) =>
      alert('Gagal memuat jenis: ' + e.message),
    );
  };
})();
