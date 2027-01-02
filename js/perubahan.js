// Perubahan aset per nomor sertifikat, alasan blokir, dan data dukung
const DRIVE_UPLOAD_URL = 'https://script.google.com/macros/s/AKfycbxugrjqsEXsYI8CBslYlgi-f3HIrQGGNtwIG2-amEm-DnEeUT7mI3gzlmDK0HfljaSd/exec'; // tempel URL Web App Apps Script (.../exec) di sini

function addChangeSertifikat() {
  if (!isAdmin()) return;
  const d = document.createElement('dialog');
  d.className = 'jm';
  d.innerHTML = `<form>
    <h5>Catat perubahan aset</h5>
    <label class="form-label">Tanggal<input type="date" name="tgl" class="form-control" required></label>
    <label class="form-label">Perubahan / aset terdampak<input name="desk" class="form-control" required></label>
    <label class="form-label">Alasan diblokir dari uji berkala<textarea name="alasan" class="form-control" rows="2" required></textarea></label>
    <label class="form-label">Sertifikat terdampak<input type="search" id="pbCari" class="form-control" placeholder="Cari nomor sertifikat atau lokasi"></label>
    <div id="pbDaftar"></div>
    <div class="notice my-2">Unggah data dukung ke <b>Drive akun Seksi Prasarana</b>, jangan Drive pribadi, agar tidak hilang atau terhapus.</div>
    <label class="form-label" ${DRIVE_UPLOAD_URL ? '' : 'hidden'}>Unggah PDF / gambar (maks. 10 MB per berkas)<input type="file" id="pbBerkas" class="form-control" accept=".pdf,.jpg,.jpeg,.png" multiple></label>
    <label class="form-label">Tautan data dukung (satu per baris)<textarea name="tautan" class="form-control" rows="2" placeholder="https://drive.google.com/..."></textarea></label>
    <div class="jm-kaki"><span id="pbInfo" role="status">0 sertifikat dipilih</span><button type="button" class="btn btn-light">Batal</button><button class="btn btn-primary">Simpan dan blokir</button></div></form>`;
  document.body.append(d);
  d.showModal();
  const $ = (s) => d.querySelector(s);
  const form = $('form');
  form.tgl.value = isoToday();

  certs.forEach((c) => [1, 2, 3].forEach((i) => {
    if (!c['no' + i]) return;
    const baris = document.createElement('label');
    baris.className = 'pb-baris';
    const cek = Object.assign(document.createElement('input'), { type: 'checkbox', className: 'form-check-input' });
    cek.dataset.id = c.id;
    cek.dataset.no = c['no' + i];
    const teks = document.createElement('span');
    teks.textContent = `${c['no' + i]} — ${c.location} · ${c.infra || '-'} · ${i === 1 ? 'Uji pertama' : 'Uji berkala'}`;
    baris.append(cek, teks);
    $('#pbDaftar').append(baris);
  }));
  if (!$('#pbDaftar').children.length) $('#pbDaftar').textContent = 'Belum ada nomor sertifikat di register.';

  const dipilih = () => [...d.querySelectorAll('#pbDaftar input:checked')];
  $('#pbDaftar').onchange = () => ($('#pbInfo').textContent = `${dipilih().length} sertifikat dipilih`);
  $('#pbCari').oninput = (e) => {
    const q = e.target.value.toLowerCase();
    d.querySelectorAll('.pb-baris').forEach((b) => (b.style.display = b.textContent.toLowerCase().includes(q) ? '' : 'none'));
  };
  $('[type=button]').onclick = () => d.close();
  d.onclose = () => d.remove();

  const unggah = async (file) => {
    if (file.size > 10 * 1024 * 1024) throw new Error(`${file.name} lebih dari 10 MB`);
    const data = await new Promise((ok, gagal) => {
      const r = new FileReader();
      r.onload = () => ok(r.result.split(',')[1]);
      r.onerror = () => gagal(new Error('Berkas tidak bisa dibaca'));
      r.readAsDataURL(file);
    });
    const { data: { session } } = await db.auth.getSession();
    const res = await fetch(DRIVE_UPLOAD_URL, { method: 'POST', body: JSON.stringify({ token: session.access_token, name: file.name, data }) });
    const hasil = await res.json();
    if (!hasil.url) throw new Error(hasil.error || 'Unggah gagal');
    return hasil.url;
  };

  form.onsubmit = async (e) => {
    e.preventDefault();
    const pilih = dipilih();
    const tautan = form.tautan.value.split('\n').map((x) => x.trim()).filter(Boolean);
    const berkas = [...$('#pbBerkas').files];
    if (!pilih.length) return alert('Pilih minimal satu nomor sertifikat.');
    if (tautan.some((x) => !/^https:\/\/\S+$/i.test(x))) return alert('Tautan harus diawali https://');
    if (!tautan.length && !berkas.length) return alert('Lampirkan data dukung (berkas atau tautan).');
    const tombol = e.submitter;
    tombol.disabled = true;
    try {
      for (const f of berkas) tautan.push(await unggah(f));
      const ids = [...new Set(pilih.map((x) => +x.dataset.id))];
      const kode = ids.map((id) => certs.find((c) => c.id === id)?.station_code).filter(Boolean);
      must(await db.from('asset_changes').insert({
        station_code: new Set(kode).size === 1 ? kode[0] : null,
        changed_on: form.tgl.value,
        description: form.desk.value.trim(),
        reason: form.alasan.value.trim(),
        cert_ids: ids,
        cert_numbers: pilih.map((x) => x.dataset.no),
        doc_links: tautan,
      }));
      logUserAction(`Memblokir ${pilih.length} nomor sertifikat`, 'Perubahan');
      d.close();
      await loadAll();
      refresh();
      alert('Perubahan tersimpan.');
    } catch (err) {
      alert('Gagal: ' + err.message);
      tombol.disabled = false;
    }
  };
}
window.addChange = addChangeSertifikat;

// tampilkan sertifikat, alasan, dan data dukung di tabel
{
  const asli = window.renderMaintenance;
  window.renderMaintenance = function (...a) {
    const hasil = asli.apply(this, a);
    const baris = document.querySelectorAll('#page-changes tbody tr');
    [...changes].reverse().forEach((c, n) => {
      const sel = baris[n]?.cells;
      if (!sel || sel.length < 5) return;
      const tambah = (td, teks) => td.append(Object.assign(document.createElement('div'), { className: 'small', textContent: teks }));
      if (c.cert_numbers?.length) {
        if (!c.station_code) sel[1].textContent = '';
        c.cert_numbers.forEach((no) => tambah(sel[1], no));
      }
      if (c.reason) tambah(sel[2], 'Alasan: ' + c.reason);
      (c.doc_links || []).filter((u) => /^https:\/\//i.test(u)).forEach((u, i) => {
        const link = Object.assign(document.createElement('a'), { href: u, target: '_blank', rel: 'noopener', textContent: `Data dukung ${i + 1}` });
        link.className = 'd-block small';
        sel[2].append(link);
      });
    });
    tandaiBlokir();
    return hasil;
  };
}

// warnai merah sertifikat yang diblokir di register
function tandaiBlokir() {
  const terbuka = changes.filter((c) => !c.opened_at);
  document.querySelectorAll('#page-certificates tbody tr').forEach((tr, n) => {
    const s = certs[n];
    if (!s || tr.cells.length < 12) return;
    const kena = terbuka.filter((c) => c.cert_ids?.length
      ? c.cert_ids.includes(s.id)
      : c.station_code && (c.station_code === s.station_code ||
          String(s.location).toLowerCase().includes(`(${c.station_code.toLowerCase()})`)));
    if (!kena.length) return;
    const alasan = kena.map((c) => c.reason || c.description).join('; ');
    const merah = (i) => { tr.cells[i].classList.add('diblokir'); tr.cells[i].title = 'DIBLOKIR: ' + alasan; };
    // seluruh lajur uji berkala pada baris ini
    for (let i = 6; i < 12; i++) merah(i);
    // nomor sertifikat yang dipilih, termasuk bila uji pertama
    const nomor = kena.flatMap((c) => c.cert_numbers || []);
    [1, 2, 3].forEach((u) => nomor.includes(s['no' + u]) && merah(u * 3));
    tr.cells[6].insertAdjacentHTML('afterbegin', '<span class="signal sig-red d-block mb-1">DIBLOKIR</span>');
  });
}
document.head.append(Object.assign(document.createElement('style'), {
  textContent: '.certificate-register td.diblokir{background:#fde2e2;color:#8f1d24}.dark .certificate-register td.diblokir{background:#5a1f27;color:#ffd9dc}',
}));
