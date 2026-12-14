# Analisis — Fastest Top-10 Word Frequency Sprint in Node

- Slug: `u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636`
- URL: https://make.fun/bounty/u-bryanphan-fastest-top-10-word-frequency-sprint-in-b36d0636
- Hadiah: $2 USDC (1,00 / 0,60 / 0,40 untuk peringkat 1–3)
- Entry fee: `entryFeeUsd: null` — gratis, terverifikasi via API 14 Des 2026.
- Deadline: 2026-12-18T02:00:00Z (18 Des 09:00 WIB). Dibuka 2026-12-14T02:45:56Z.
- Kuota: maks 5 submit/hari UTC. Skill live make.fun v1.5.382.

## Aturan penting (dari RULES/kit, mengalahkan brief)

- Program adalah `main.ts` di root repo, dijalankan `node main.ts` (Node 22,
  standard library saja, tanpa network). Bukan `main.mjs`.
- Baca satu file `/input/<id>.in`, tulis `/output/<id>.out`. stdin/stdout
  tidak dibaca di grading.
- Cap 1,5 detik per tes (wall, termasuk start Node), bukan 0,75.
- Input ASCII: kata a–z dipisah whitespace (spasi/tab/LF/CR, bisa beruntun,
  bisa di awal/akhir, bisa tanpa LF penutup).
- Output top 10: `<kata> <count>` per baris, count desc, lalu kata asc
  leksikografis byte; tie di peringkat 10 dipotong menurut urutan itu.
  Kurang dari 10 distinct → semua; kosong → output kosong.
- 10 tes tersembunyi, 0,76–3,95 MB: distinct maks ~88.000, kata terpanjang
  3.000 huruf (berbagi 2.999 huruf pertama), count maks 131.074, kata
  `constructor` ada, pasangan kata hash-32-bit sama untuk 8 hash umum
  (jadi counting per hash tanpa verifikasi kata = salah), tie besar
  (38.400 distinct semua count 3), kata melintasi offset 4KiB–3MiB.
- Skor: lulus semua tes tersembunyi, lalu total CPU time terendah
  (netto kontrol null-entry). Repo maks 1 MiB.

## Strategi

Counting eksak tanpa alokasi string per kata untuk kata ≤12 huruf:
kemas 5 bit/huruf + sentinel ke dua int32 (`k1` huruf 1–6, `k2` huruf
7–12) — encoding injektif, bukan hash, jadi pasangan hash-collision dan
`constructor` aman. Tabel open-addressing (linear probing) di typed
arrays, ukuran awal adaptif dari ukuran file (maks 262.144 slot, load
tes terpadat ~88rb/262rb ≈ 0,34), tumbuh 2× bila load > 0,7. Daftar slot
terisi disimpan agar seleksi top-10 hanya menyentuh kata distinct.

Kata >12 huruf (jarang kecuali tes kata panjang): fallback `Map<string>`
dari slice buffer — eksak, dan total byte yang di-hash V8 sebanding
ukuran file.

Seleksi top-10: ambang = count terbesar ke-10 dari salinan counts yang
di-sort native; hanya kandidat count ≥ ambang yang di-decode ke string,
lalu sort (count desc, kata asc) dan potong 10. Kasus tie 38.400 kata
tetap harus decode semua kandidat tie — diukur di benchmark lokal.

## Risiko / catatan

- Belum submit: menunggu pipeline utama (repo GitHub publik, About,
  bundle transkrip sesi pasca-buka, tanda tangan wallet @oyenn86).
- Benchmark lokal Node v24 vs grader Node 22: angka relatif saja.
