function renderRoute() {
  const line = document.getElementById('routeLine'),
    box = line.parentElement;
  box.className = '';
  line.className = '';
  const groups = new Map();
  [...stationData]
    .sort((a, b) => Number(b.no) - Number(a.no))
    .forEach((a) => {
      const k = (a.lintas || 'Tanpa lintas').replace(/\s+/g, ' ').trim();
      if (!groups.has(k)) groups.set(k, []);
      groups.get(k).push(a);
    });
  line.innerHTML = [...groups]
    .map(
      ([lintas, list]) =>
        `<div class="lintas-box"><div class="fw-bold mb-3">${lintas} <span class="text-secondary fw-normal">· ${list.length} stasiun</span></div><div class="route-line vertical">${list.map((a) => `<div class="station green" onclick="openStation('${a.code}')"><div class="node"></div><div class="station-name">${a.station}</div><div class="km">${a.km}</div></div>`).join('')}</div></div>`,
    )
    .join('');
}

function renderDemoChart() {
  const canvas = document.getElementById('resortChart');
  if (!canvas || !window.Chart) return;
  const counts = {};
  stationData.forEach((a) => (counts[a.resor] = (counts[a.resor] || 0) + 1));
  if (resortChartInstance) resortChartInstance.destroy();
  resortChartInstance = new Chart(canvas, {
    type: 'bar',
    data: {
      labels: Object.keys(counts),
      datasets: [{ label: 'Stasiun contoh', data: Object.values(counts), borderRadius: 7, backgroundColor: '#3977d5' }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: { y: { beginAtZero: true, ticks: { precision: 0 } } },
    },
  });
}
