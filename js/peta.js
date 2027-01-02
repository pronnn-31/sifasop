let peta, lapisanStasiun, sudahFit;
const warnaStatus = { Aktif: '#0f7554', IB: '#d99b20', 'Non Aktif': '#6b7789' };

function buatPeta() {
  peta = L.map('petaKA', { preferCanvas: true }).fitBounds([[-6.0, 101.0], [-1.6, 106.2]]);
  L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Light_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
    maxZoom: 19, maxNativeZoom: 16,
    attribution: 'Peta dasar &copy; Esri. Jalur &copy; OpenStreetMap contributors',
  }).addTo(peta);
  const dasar = L.layerGroup().addTo(peta);
  lapisanStasiun = L.layerGroup().addTo(peta);
  new ResizeObserver(() => peta.invalidateSize()).observe(document.getElementById('petaKA'));
  peta.on('click', simpanKoordinat);
  fetch('data/jalur.geojson')
    .then((r) => { if (!r.ok) throw new Error('data/jalur.geojson tidak ditemukan'); return r.json(); })
    .then((d) => {
      L.geoJSON(d, { filter: (f) => f.properties.boundary === 'administrative', interactive: false,
        style: (f) => ({ color: f.properties.admin_level === '4' ? '#5b2a86' : '#34495e', weight: f.properties.admin_level === '4' ? 2.5 : 1, dashArray: '6 5', fill: false }) }).addTo(dasar);
      const namaWilayah = L.layerGroup().addTo(peta);
      L.geoJSON(d, { filter: (f) => f.properties.boundary === 'administrative' && !!f.properties.name }).eachLayer((l) => {
        const teks = document.createElement('span');
        teks.textContent = l.feature.properties.name;
        L.tooltip({ permanent: true, direction: 'center', className: l.feature.properties.admin_level === '4' ? 'nama-provinsi' : 'nama-kab' })
          .setLatLng(l.getBounds().getCenter()).setContent(teks).addTo(namaWilayah);
      });
      L.geoJSON(d, { filter: (f) => !!f.properties.railway, interactive: false,
        style: (f) => ({ color: f.properties.railway === 'light_rail' ? '#245da8' : '#d7191c', weight: 3 }) }).addTo(dasar);
    })
    .catch((e) => (document.getElementById('petaInfo').textContent = 'Gagal: ' + e.message));
}

// menggantikan diagram lintas lama
window.renderRoute = function () {
  if (!peta) buatPeta();
  lapisanStasiun.clearLayers();
  const ada = stationData.filter((s) => s.lat != null && s.lng != null);
  ada.forEach((s) => {
    const isi = document.createElement('div');
    isi.innerHTML = '<b></b><div></div><button class="btn btn-primary mt-2">Buka detail</button>';
    isi.querySelector('b').textContent = `${s.station} (${s.code})`;
    isi.querySelector('div').textContent = `Km ${s.km || '-'} · ${s.status || '-'}`;
    isi.querySelector('button').onclick = () => openStation(s.code);
    L.circleMarker([s.lat, s.lng], { radius: 7, color: '#fff', weight: 2, fillOpacity: 1, fillColor: warnaStatus[s.status] || '#6b7789', bubblingMouseEvents: false })
      .bindPopup(isi).bindTooltip(document.createTextNode(s.station).textContent.replace(/</g, '&lt;')).addTo(lapisanStasiun);
  });
  if (ada.length && !sudahFit) { peta.fitBounds(ada.map((s) => [s.lat, s.lng]), { padding: [30, 30], maxZoom: 11 }); sudahFit = true; }
  document.getElementById('petaInfo').textContent = `${ada.length} dari ${stationData.length} stasiun sudah punya koordinat`;
  document.getElementById('petaAlat').style.display = role === 'Admin' ? '' : 'none';
  const pilih = document.getElementById('petaPilih');
  pilih.replaceChildren(new Option('Isi koordinat: pilih stasiun', ''),
    ...stationData.map((s) => new Option(`${s.lat == null ? '○' : '●'} ${s.station}`, s.code)));
};

async function simpanKoordinat(e) {
  const s = stationData.find((x) => x.code === document.getElementById('petaPilih').value);
  if (!s || role !== 'Admin') return;
  const lat = +e.latlng.lat.toFixed(6), lng = +e.latlng.lng.toFixed(6);
  if (!confirm(`Simpan ${lat}, ${lng} sebagai lokasi ${s.station}?`)) return;
  const { data, error } = await db.from('stations').update({ lat, lng }).eq('code', s.code).select();
  if (error || !data.length) return alert('Gagal menyimpan: ' + (error?.message || 'tidak ada izin'));
  Object.assign(s, { lat, lng });
  renderRoute();
  alert('Koordinat tersimpan.');
}
