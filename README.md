# DentalStock – Sistem Informasi Manajemen Inventaris Alat & Bahan Kesehatan Gigi

DentalStock adalah aplikasi manajemen inventaris alat dan bahan kesehatan gigi berbasis **Next.js (App Router)**, **TypeScript**, **Tailwind CSS**, dan **Supabase PostgreSQL**.

## Fitur Utama

- **Autentikasi Aman**: Login administrator dengan Supabase Auth + proteksi route via Next.js Middleware & Server Layout + PostgreSQL Row Level Security (RLS).
- **Dashboard Analitik Dinamis**: 6 kartu statistik real-time, grafik Recharts (Barang Masuk/Keluar, Pergerakan Stok Bulanan, Ringkasan Kondisi), serta daftar transaksi terbaru, stok menipis, dan kondisi rusak.
- **Data Inventaris & Soft Delete**: CRUD lengkap sesuai kolom Excel (`No`, `Nama Alat/Bahan`, `Kode Barang`, `Satuan`, `Jumlah Awal`, `Masuk`, `Keluar`, `Sisa`, `Kondisi`, `Sumber Dana`, `Keterangan`), validasi kode unik, dan arsip/soft delete yang menjaga riwayat transaksi tetap utuh.
- **Barang Masuk & Barang Keluar Atomik**: Pencatatan transaksi melalui PostgreSQL RPC (`record_inventory_transaction`) dengan `SELECT ... FOR UPDATE` sehingga stok tidak pernah negatif atau race condition.
- **Perhitungan Stok Otomatis**: `SISA STOK = JUMLAH AWAL + TOTAL BARANG MASUK - TOTAL BARANG KELUAR` melalui database view `items_with_stock`.
- **Sistem Notifikasi Otomatis**: Peringatan otomatis untuk stok habis, stok menipis (`<= minimum_stock`), dan barang rusak melalui database trigger + menu lonceng di navbar.
- **Import Excel & Export Laporan**: Import migrasi file Excel (`.xlsx`) dengan preview & validasi, serta export laporan resmi ke **Excel (.xlsx)**, **PDF**, dan **Cetak**.

---

## 1. Cara Mendapatkan URL & Anon Key Supabase

1. Buka [https://supabase.com/dashboard](https://supabase.com/dashboard) dan buat proyek baru.
2. Masuk ke menu **Project Settings** (ikon gerigi di kiri bawah) -> **API** (atau **Data API**).
3. Salin:
   - **Project URL** -> isi ke `NEXT_PUBLIC_SUPABASE_URL`
   - **anon / public key** -> isi ke `NEXT_PUBLIC_SUPABASE_ANON_KEY`
4. Masukkan ke file `.env.local`:
   ```env
   NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
   NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
   ```
   > **Penting**: Jangan pernah menaruh `service_role` key ke `.env.local` frontend atau kode client.

## 2. Menjalankan Migrasi Database & Membuat Akun Admin

1. Di Dashboard Supabase, buka **SQL Editor** -> **New query**.
2. Salin seluruh isi file `supabase/migrations/20261201000001_initial_schema.sql` dan klik **Run**.
3. Buat akun administrator pertama di **Authentication** -> **Users** -> **Add user** -> **Create new user** (centang **Auto Confirm User**). Trigger `on_auth_user_created` akan otomatis membuat baris profil administrator di tabel `public.profiles`.

## 3. Menjalankan di Lokal

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`.

## 4. Panduan Deployment dari GitHub ke Vercel

1. Inisialisasi Git & push ke repository GitHub:
   ```bash
   git init
   git add .
   git commit -m "Initial commit DentalStock"
   git branch -M main
   git remote add origin https://github.com/<username>/<repo-dentalstock>.git
   git push -u origin main
   ```
2. Login ke [https://vercel.com](https://vercel.com) -> **Add New...** -> **Project**.
3. Pilih repository GitHub `dental-stock`.
4. Pada bagian **Environment Variables**, tambahkan:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
5. Klik **Deploy**.
6. Setelah URL Vercel terbit (mis. `https://dentalstock.vercel.app`), buka Supabase Dashboard -> **Authentication** -> **URL Configuration** dan tambahkan URL Vercel ke **Site URL** dan **Redirect URLs**.
