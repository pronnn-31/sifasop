// Atur jadwal banyak peralatan sekaligus, berdasarkan kode peralatan
const INTERVAL = ['2 Mingguan', '1 Bulanan', '3 Bulanan', '6 Bulanan', '1 Tahunan'];
const SINGKAT = ['2M', '1B', '3B', '6B', '1T'];
const urutKode = (a, b) => a.id.localeCompare(b.id, 'id', { numeric: true });
const el = (tag, cls, teks) => Object.assign(document.createElement(tag), { className: cls || '', textContent: teks || '' });

function bukaJadwalMassal() {
  if (role !== 'Admin') return;
  const d = el('dialog', 'jm');
  d.innerHTML = `<h5>Atur jadwal per kode peralatan</h5>
    <div class="row g-2">
      <div class="col-md-4"><label class="form-label">Kegiatan<select class="form-select" id="jmJenis"><option>Pemeriksaan</option><option>Perawatan</option></select></label></div>
      <div class="col-md-4"><label class="form-label">Stasiun<select class="form-select" id="jmStasiun"></select></label></div>
      <div class="col-md-4"><label class="form-label">Tanggal acuan<input type="date" class="form-control" id="jmMulai"></label></div>
    </div>
    <p class="mb-1">1. Pilih interval. 2. Klik kode peralatan. Ganti interval untuk memilih kelompok berikutnya, lalu simpan sekali.</p>
    <div id="jmInterval" class="d-flex flex-wrap gap-2 mb-2"></div>
    <div class="d-flex gap-2"><input class="form-control" id="jmKode" placeholder="Pilih cepat: W1-W10, J10" aria-label="Pilih cepat berdasarkan kode"><button type="button" class="btn btn-outline-primary" id="jmPakai">Pilih</button></div>
    <div id="jmDaftar"></div>
    <div class="jm-kaki"><span id="jmInfo" role="status"></span><button type="button" class="btn btn-light" id="jmBatal">Batal</button><button type="button" class="btn btn-primary" id="jmSimpan">Simpan jadwal</button></div>`;
  document.body.append(d);
  d.showModal();
  const $ = (id) => d.querySelector('#' + id);
  let aktif = 0;
  let pilih = INTERVAL.map(() => new Set());

  stationData.forEach((s) => $('jmStasiun').add(new Option(s.station, s.code)));
  $('jmStasiun').value = selectedStation?.code || stationData[0]?.code;
  $('jmJenis').value = activeActivityType;
  $('jmMulai').value = isoToday();

  const stasiun = () => stationData.find((s) => s.code === $('jmStasiun').value);
  const alat = () => [...(stationEquipment[$('jmStasiun').value] || [])].sort(urutKode);
  const sudah = (kode, i) => maintenanceSchedules.some((s) => s.type === $('jmJenis').value &&
    s.station === stasiun()?.station && s.period === INTERVAL[i] && s.equipment.toLowerCase() === kode.toLowerCase());

  function ubah(kode, nyala) {
    if (sudah(kode, aktif)) return;
    pilih[aktif][nyala ? 'add' : 'delete'](kode);
  }

  function gambar() {
    $('jmInterval').replaceChildren(...INTERVAL.map((n, i) => {
      const b = el('button', 'btn ' + (i === aktif ? 'btn-primary' : 'btn-outline-primary'), `${n} (${pilih[i].size})`);
      b.type = 'button';
      b.setAttribute('aria-pressed', i === aktif);
      b.onclick = () => { aktif = i; gambar(); };
      return b;
    }));
    const grup = Map.groupBy ? Map.groupBy(alat(), (e) => e.type || 'Lainnya')
      : alat().reduce((m, e) => m.set(e.type || 'Lainnya', [...(m.get(e.type || 'Lainnya') || []), e]), new Map());
    $('jmDaftar').replaceChildren(...[...grup].map(([jenis, list]) => {
      const blok = el('section');
      const kepala = el('div', 'd-flex justify-content-between align-items-center mb-1');
      const semua = el('button', 'btn btn-sm btn-light', 'Pilih / batalkan semua');
      semua.type = 'button';
      semua.onclick = () => {
        const bisa = list.filter((e) => !sudah(e.id, aktif));
        const nyala = !bisa.every((e) => pilih[aktif].has(e.id));
        bisa.forEach((e) => ubah(e.id, nyala));
        gambar();
      };
      kepala.append(el('b', '', `${jenis} (${list.length})`), semua);
      const isi = el('div', 'd-flex flex-wrap gap-2');
      isi.append(...list.map((e) => {
        const ada = sudah(e.id, aktif);
        const b = el('button', 'jm-kode' + (pilih[aktif].has(e.id) ? ' dipilih' : ''), e.id);
        b.type = 'button';
        b.title = e.name + (ada ? ' (sudah terjadwal)' : '');
        b.disabled = ada;
        b.setAttribute('aria-pressed', pilih[aktif].has(e.id));
        const tanda = SINGKAT.filter((_, i) => sudah(e.id, i) || pilih[i].has(e.id));
        if (tanda.length) b.append(el('small', '', tanda.join(' ')));
        b.onclick = () => {
          const posisi = d.scrollTop;
          ubah(e.id, !pilih[aktif].has(e.id));
          gambar();
          d.scrollTop = posisi;
        };
        return b;
      }));
      blok.append(kepala, isi);
      return blok;
    }));
    if (!grup.size) $('jmDaftar').textContent = 'Belum ada peralatan di stasiun ini.';
    const total = pilih.reduce((n, s) => n + s.size, 0);
    $('jmInfo').textContent = `${total} jadwal baru dipilih`;
    $('jmSimpan').disabled = !total;
  }

  $('jmPakai').onclick = () => {
    const semua = alat();
    const salah = [];
    $('jmKode').value.split(',').map((x) => x.trim()).filter(Boolean).forEach((bagian) => {
      const m = bagian.match(/^([A-Za-z.]*)(\d+)\s*-\s*\1?(\d+)$/i);
      const cocok = semua.filter((e) => {
        if (e.id.toLowerCase() === bagian.toLowerCase()) return true;
        const k = m && e.id.match(/^([A-Za-z.]*)(\d+)$/);
        return !!k && k[1].toLowerCase() === m[1].toLowerCase() && +k[2] >= +m[2] && +k[2] <= +m[3];
      });
      if (!cocok.length) salah.push(bagian);
      cocok.forEach((e) => ubah(e.id, true));
    });
    gambar();
    if (salah.length) alert('Kode tidak ditemukan: ' + salah.join(', '));
  };
  $('jmKode').onkeydown = (e) => e.key === 'Enter' && $('jmPakai').click();
  $('jmStasiun').onchange = () => { pilih = INTERVAL.map(() => new Set()); gambar(); };
  $('jmJenis').onchange = $('jmStasiun').onchange;
  $('jmBatal').onclick = () => d.close();
  d.onclose = () => d.remove();

  $('jmSimpan').onclick = async () => {
    const mulai = $('jmMulai').value;
    if (!mulai) return alert('Isi tanggal acuan dulu.');
    const jenis = $('jmJenis').value;
    // ID berurutan agar tidak bentrok saat banyak baris dibuat sekaligus
    const dasar = newId();
    const unik = new Set();
    const baris = pilih
      .flatMap((set, i) => [...set].map((kode) => ({ kode, period: INTERVAL[i] })))
      .filter((x) => {
        const kunci = x.kode.toLowerCase() + '|' + x.period;
        return !unik.has(kunci) && unik.add(kunci);
      })
      .map((x, n) => ({
        id: dasar + n, type: jenis, station: stasiun().station, equipment: x.kode, period: x.period, start: mulai, last: null, note: null,
      }));
    $('jmSimpan').disabled = true;
    try {
      await queue;
      must(await db.from('schedules').insert(baris));
      logUserAction(`Menambahkan ${baris.length} jadwal ${jenis.toLowerCase()} di ${stasiun().station}`);
      activeActivityType = jenis;
      d.close();
      await loadAll();
      refresh();
      setActivityType(jenis);
      alert(`${baris.length} jadwal tersimpan.`);
    } catch (err) {
      alert('Gagal menyimpan: ' + err.message);
      $('jmSimpan').disabled = false;
    }
  };
  gambar();
}

// tombol di halaman pemeriksaan & perawatan
{
  const lama = document.querySelector('[onclick="openScheduleModal()"]');
  const baru = el('button', 'btn btn-primary me-2', 'Atur banyak peralatan');
  baru.type = 'button';
  baru.onclick = bukaJadwalMassal;
  lama?.before(baru);
  const perbarui = () => (baru.hidden = role !== 'Admin');
  perbarui();
  new MutationObserver(perbarui).observe(document.getElementById('maintenanceScheduleRows'), { childList: true });
}
