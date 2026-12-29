document.getElementById('f').onsubmit = async e => {
  e.preventDefault();
  const { error } = await db.auth.signInWithPassword(Object.fromEntries(new FormData(e.target)));
  if (error) document.getElementById('pesan').textContent = 'Gagal masuk. Periksa email, kata sandi, dan koneksi.';
  else location.href = 'dashboard.html';
};
