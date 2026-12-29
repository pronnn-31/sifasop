# SIFASOP

## Supabase
1. Buat proyek, buka SQL Editor, jalankan `supabase/01_skema.sql`.
2. Authentication: matikan pendaftaran mandiri (sign up), lalu buat pengguna lewat menu Users.
3. Jadikan akun pertama Admin (ganti email):
   update profiles set role='ADMIN', active=true, unit_id=(select id from units where code='BTP-PLM') where full_name='email@anda';
4. Isi URL dan kunci anon di `js/config.js`.

## GitHub Pages
Unggah isi folder ini ke repositori, lalu Settings > Pages > Deploy from a branch > main / root.
Jangan unggah fasop.xlsx, data ekspor, atau kunci service_role.

## Peta file
- Masuk: index.html, js/pages/login.js
- Dashboard: dashboard.html, js/pages/dashboard.js
- Aset: aset.html, js/pages/aset.js
- Menu dan sesi: js/layout.js
- Tampilan: css/style.css
- Database: supabase/ (perubahan berikutnya sebagai file baru, mis. 02_....sql)
