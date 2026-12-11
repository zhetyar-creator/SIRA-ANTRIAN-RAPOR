# SIRA — Sistem Antrian Pengambilan Rapor

Paket ini adalah starter aplikasi web multi-perangkat. Pendaftaran wali murid menggunakan QR; wali kelas login dari laptop; admin memantau semua kelas dan mengunduh CSV yang dapat dibuka di Excel.

## Isi paket
- `index.html` — tampilan pendaftaran, login, dashboard petugas, dashboard admin.
- `app.js` — logika aplikasi, suara pemanggilan, realtime, export CSV.
- `supabase_setup.sql` — database, kelas, nomor antrian global, dan aturan akses.

## Agar bisa online dan dipakai serentak
Aplikasi membutuhkan proyek Supabase milik sekolah (paket ini tidak membuat akun/hosting atas nama sekolah).

1. Buat proyek di https://supabase.com dan simpan Project URL serta anon/public key.
2. Buka SQL Editor pada proyek, lalu jalankan seluruh isi `supabase_setup.sql`.
3. Buka Authentication > Providers, pastikan Email aktif.
4. Buat akun login untuk setiap wali kelas dan admin melalui Authentication > Users (Add user).
5. Catat UUID tiap akun. Ambil UUID kelas dari tabel `school_classes`.
6. Tambahkan profil melalui SQL Editor, contoh:

```sql
-- Ganti UUID contoh dengan UUID akun dan UUID kelas yang sebenarnya.
insert into public.staff_profiles(user_id,display_name,role,class_id)
values ('UUID-AKUN-GURU','Wali Kelas P1','teacher','UUID-KELAS-P1');

insert into public.staff_profiles(user_id,display_name,role,class_id)
values ('UUID-AKUN-ADMIN','Admin Sekolah','admin',null);
```

7. Edit `app.js`, ganti:
   - `ISI_SUPABASE_PROJECT_URL`
   - `ISI_SUPABASE_ANON_KEY`
   dengan Project URL dan anon/public key dari Supabase > Project Settings > API.
   Jangan pernah memasukkan `service_role` key ke browser.
8. Hosting folder ini di layanan static hosting (misalnya Netlify, Vercel, atau hosting sekolah). Pastikan `index.html` dan `app.js` berada dalam folder yang sama.
9. Buka alamat hosting. URL inilah yang dibuat menjadi QR pendaftaran. Admin dapat menampilkan QR dari dashboard setelah login.
10. Uji pendaftaran dan login guru di perangkat berbeda.

## Cara kerja
- Nomor antrian global A001, A002, A003, dst. Tidak di-reset otomatis.
- Pendaftaran menyimpan data di database online.
- Guru hanya bisa membaca/mengubah antrian kelas yang ditetapkan pada profilnya.
- Admin dapat melihat semua kelas.
- Suara menggunakan fitur text-to-speech browser; laptop harus mengizinkan audio dan tab aplikasi tetap terbuka.
- Export menghasilkan CSV UTF-8 yang bisa dibuka di Microsoft Excel.

## Catatan penting sebelum hari pembagian rapor
- Buat akun guru satu per kelas dan tetapkan `class_id` yang benar.
- Uji suara di laptop tiap kelas dan pastikan volume speaker cukup.
- Uji QR memakai beberapa HP dan laptop sekaligus.
- Backup database sebelum acara.
- Jika sekolah ingin reset nomor untuk acara/hari berikutnya, lakukan reset sequence secara terencana oleh admin teknis, jangan menghapus data tanpa backup.

## Status
Ini starter MVP yang perlu dikonfigurasi dan di-hosting dengan proyek Supabase sekolah sebelum dapat dipakai bersama secara online. File ini belum terhubung ke database sekolah mana pun.
