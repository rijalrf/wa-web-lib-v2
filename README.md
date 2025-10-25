# WA Web Lib v2

Perpustakaan kecil untuk membungkus WhatsApp Web via [Baileys](https://github.com/WhiskeySockets/Baileys) dan mengekspose REST API ringan guna mengirim pesan, mengambil QR, serta memantau status koneksi secara terpusat.

## Fitur Utama
- Socket WhatsApp multi-file auth dengan auto reconnect & reset sesi.
- REST API siap pakai (`/qr`, `/sendText`, `/send-private`, `/send-group`, dll).
- Logger ramah manusia (bukan JSON mentah) sehingga mudah dibaca saat debug.
- Endpoint kesehatan dan statistik sistem sederhana.
- Konfigurasi fleksibel via `.env` tanpa perlu rebuild.

## Persyaratan
- Node.js 18+ (disarankan 20 LTS) dan npm.
- Akses internet saat pertama kali `npm install`.
- WhatsApp Business/standar yang mengizinkan login perangkat tertaut.

## Memulai
```bash
git clone <repo>
cd wa-web-lib-v2
npm install
cp .env.example .env   # jika tersedia – atau buat manual
npm run dev            # build + jalankan server (default port 3000)
```

Server akan otomatis mengompilasi TypeScript ke `dist/` lalu menjalankan `node dist/index.js`. Gunakan `Ctrl+C` untuk menghentikan.

### Script npm
| Perintah        | Deskripsi                                           |
| --------------- | --------------------------------------------------- |
| `npm run dev`   | Build dan jalankan server dalam mode development.   |
| `npm run build` | Hanya kompilasi TypeScript ke `dist/`.              |

## Variabel Lingkungan
Semua variabel dibaca melalui `config/env.ts`. Nilai default berada di kolom kanan.

| Nama | Deskripsi | Default |
| ---- | --------- | ------- |
| `N8N_INCOMING_URL` | Endpoint n8n untuk forward pesan yang diterima. | `""` |
| `WEBHOOK_TOKEN` | Token verifikasi n8n (opsional). | `""` |
| `SEND_TOKEN` | Token Bearer untuk endpoint `/send-private` & `/send-group`. | `""` |
| `FALLBACK_TEXT_MENTION` | `true/false`, pakai teks fallback untuk mention. | `true` |
| `PORT` | Port HTTP server. | `3000` |
| `SESSION_DIR` | Folder penyimpanan kredensial WhatsApp. | `/usr/src/app/auth` |
| `UP_PRIVATE` | JID/nama tujuan announce bot (opsional). | `""` |
| `UP_GROUP` | Group announce (opsional). | `""` |
| `SERVER_NAME` / `APP_NAME` | Nama server untuk log/announce. | Hostname mesin |

> Simpan file `.env` di akar proyek, lalu jalankan `npm run dev`. Library otomatis memanggil `dotenv`.

## Endpoint HTTP
| Method & Path | Keterangan |
| ------------- | ---------- |
| `GET /health` | Status dasar `{ ok, ready }`. |
| `GET /qr` | Ambil QR terbaru dalam bentuk SVG. Jika sudah tersambung akan menampilkan pesan siap. |
| `GET /sendText?to=628xx&text=hello` | Kirim teks cepat tanpa autentikasi (hanya untuk testing). |
| `POST /send-private` | Body `{ to, text }`, header `Authorization: Bearer ${SEND_TOKEN}` jika token di-set. |
| `POST /send-group` | Body `{ gid, text, mentions? }`, wajib menggunakan JID group (`*@g.us`). |
| `POST /logout` | Putuskan sesi WhatsApp dan minta scan QR ulang. |
| `POST /reset-session` | Hapus folder sesi & paksa login ulang bersih. |

Semua handler mengembalikan `{ ok: boolean, ... }` dan log error secara detail apabila gagal.

## Logging
Logger berbasis `pino` namun dialirkan ke custom pretty stream dengan format:

```
[2024-06-01T12:00:00.000Z] INFO  WA connected ✅
[2024-06-01T12:00:05.000Z] WARN  code=401 reason=logged-out | Connection closed
```

Tidak ada lagi JSON mentah di terminal, sehingga lebih mudah dibaca dan disaring. Atur level melalui `LOG_LEVEL=debug` dsb.

## Struktur Proyek
```
config/          # konfigurasi env
http/            # definisi Express server & routes
services/        # WhatsApp service (Baileys)
utils/           # helper: filesystem, waktu, sistem, pesan
types/           # shim deklarasi type
dist/            # hasil kompilasi (auto, jangan edit manual)
```

## Tips Pengembangan
1. **Hot reload** – Gunakan alat seperti `tsx` atau `nodemon` bila perlu. Saat ini `npm run dev` melakukan build penuh sebelum start untuk konsistensi.
2. **Session directory** – Pastikan direktori `SESSION_DIR` memiliki izin tulis; gunakan volume terpisah saat deploy Docker.
3. **Pengujian jaringan** – Endpoint `GET /sendText` sengaja tidak memakai token agar mudah dicek, namun **tidak disarankan** di produksi tanpa reverse proxy tambahan.

Silakan sesuaikan README ini ketika menambah fitur baru (misal webhook tambahan, dukungan media, dsb). Happy hacking!
