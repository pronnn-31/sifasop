document.addEventListener('DOMContentLoaded', () => {
  const t = document.getElementById('activityTypeInput');
  if (t)
    t.addEventListener('change', () => {
      document.getElementById('qualificationLabel').textContent =
        t.value === 'Pemeriksaan' ? 'Kualifikasi / kompetensi pemeriksa' : 'Kualifikasi / kompetensi perawat';
    });
});

document.querySelectorAll('.side-link').forEach((a) => a.addEventListener('click', () => go(a.dataset.page)));

if (localStorage.getItem('sifasop-dark') === '1') document.body.classList.add('dark');

updateClock();

setInterval(updateClock, 60000);
