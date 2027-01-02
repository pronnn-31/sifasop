# Cara pasang revisi SIFASOP (dari branch v1)

1. **Cadangkan dulu.** Di GitHub, buat branch baru dari `v1`, misalnya `v2`. Kerjakan di `v2`.
2. **Database.** Supabase → SQL Editor → tempel isi `sql/koordinat.sql` → Run. Wajib sebelum kode baru dipakai, kalau tidak simpan data stasiun akan gagal.
3. **Upload.** Ekstrak zip, lalu di branch `v2` pilih Add file → Upload files. Seret folder `css`, `js`, `data`, `sql` dan file `index.html`, lalu Commit. File lain jangan dihapus.
4. **Coba.** Lokal: `python -m http.server 8000` di folder proyek, buka http://localhost:8000 (peta tidak jalan kalau file dibuka dobel klik). Atau arahkan Settings → Pages ke branch `v2`.
5. **Isi koordinat.** Login Admin → Dasbor → pilih stasiun di atas peta → perbesar → klik lokasinya → OK. Bisa juga lewat form Edit stasiun.

Kalau bermasalah, kembalikan Pages ke branch sebelumnya. Kolom lat/lng boleh dibiarkan.
