# NUSAHub — AI Research Engine

Website statis + Cloudflare Worker + D1 + Workers AI. Delapan kategori riset: Berita Indonesia, Teknologi & AI, Bisnis & peluang uang, Karier & pekerjaan, Tren viral, Ekonomi & keuangan, Pendidikan & beasiswa, Berita internasional.

## Fitur
- Pengambilan RSS berkala setiap 2 jam (Cron Trigger).
- Feed ANTARA dan pencarian Google News RSS per kategori.
- Dedup URL, klasifikasi kategori, ringkasan AI jika binding Workers AI tersedia.
- Semua artikel masuk status `pending`; tidak ada auto-publish.
- Dashboard `/admin.html`: review sumber, edit ringkasan, approve/reject, dan jalankan riset manual.
- API publik hanya menampilkan item berstatus `published`.

## Setup Cloudflare (wajib sebelum deploy pertama)
1. Buat database D1 bernama `nusahub-research` di Cloudflare Dashboard > Storage & databases > D1.
2. Salin **Database ID** dari detail database.
3. Ganti `REPLACE_WITH_D1_DATABASE_ID` di `wrangler.toml` dengan ID tersebut, lalu commit perubahan.
4. Di Worker Settings > Variables and Secrets, tambahkan secret `ADMIN_TOKEN` dengan token acak kuat (minimal 32 karakter). Jangan masukkan token ke GitHub atau kode frontend.
5. Binding Workers AI bernama `AI` dikonfigurasi melalui `wrangler.toml`; pastikan akun mendukung Workers AI.
6. Hubungkan repo GitHub ini ke Cloudflare Workers Builds. Root directory `/`; build/deploy command `npx wrangler deploy`.
7. Jalankan migration dari Cloudflare dashboard atau CLI: `npx wrangler d1 execute nusahub-research --remote --file=migrations/0001_init.sql`.
8. Setelah deploy, buka `/api/health`, lalu `/admin.html`. Masukkan secret ADMIN_TOKEN.
9. Klik **Jalankan riset sekarang** untuk uji awal. Artikel masuk antrean; periksa sumber, tanggal, fakta, dan ringkasan sebelum menyetujui.
10. Pastikan Cron Trigger aktif di Worker Settings > Triggers (setiap 2 jam).

## Catatan editorial & keamanan
- GitHub commit tidak otomatis membuat D1 database atau secret di akun Cloudflare. Langkah dashboard di atas wajib.
- RSS adalah penemuan sumber awal; feed dapat berubah atau gagal sementara.
- AI merangkum metadata/judul yang tersedia, bukan otomatis membaca artikel penuh atau paywall. Editor wajib membuka sumber asli dan memverifikasi konteks.
- Jangan menyalin artikel lengkap atau gambar tanpa izin. Simpan tautan dan ringkasan orisinal.
- Endpoint admin dilindungi secret. Rotasi token jika bocor; jangan bagikan.
- Lengkapi kebijakan privasi, disclaimer, identitas redaksi, dan kontak sebelum peluncuran publik.
