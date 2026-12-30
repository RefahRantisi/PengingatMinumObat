# Pengingat Minum Obat

Aplikasi HTML/JS dengan workflow jadwal obat, ketaatan, riwayat, kamera, OCR, dan login Google.
Versi mobile dapat diinstall sebagai PWA melalui HTTPS.

## Jalankan

```powershell
python -m pip install -r requirements.txt
python server.py
```

Buka `http://127.0.0.1:5000`.

## PaddleOCR

Untuk OCR backend PaddleOCR:

```powershell
python -m pip install -r requirements-paddleocr.txt
```

Jika install PaddleOCR terlalu berat atau gagal, aplikasi otomatis memakai Tesseract.js browser sebagai fallback. OCR pada bungkus obat bisa salah; pengguna tetap dapat mengoreksi nama obat.

## Login Google

1. Buat OAuth 2.0 Client ID untuk Web Application di Google Cloud.
2. Tambahkan `http://127.0.0.1:5000` sebagai Authorized JavaScript origin.
3. Ganti nilai `YOUR_GOOGLE_CLIENT_ID.apps.googleusercontent.com` di `config.js`.
4. Reload aplikasi.

Jika client ID belum diisi, tombol demo Google tetap memungkinkan workflow diuji. Login Google nyata memakai Google Identity Services, tetapi identitas JWT belum diverifikasi oleh backend; untuk produksi perlu backend token verification.

## Penyimpanan

Data obat, jadwal, riwayat, dan profil disimpan di `localStorage` browser.

## Install di HP

Aplikasi memakai PWA. Buka URL HTTPS Vercel dari browser HP:

- Android Chrome/Edge: buka menu browser → **Install app** atau **Add to Home screen**
- iPhone Safari: tekan **Share** → **Add to Home Screen**

Setelah diinstall, aplikasi membuka layar sendiri seperti aplikasi native. Kamera membutuhkan HTTPS dan izin kamera dari browser.
