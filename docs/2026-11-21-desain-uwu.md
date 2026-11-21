# Desain: uwu, game kartu untuk tongkrongan

Tanggal: 21 November 2026
Status: draf, menunggu persetujuan

## 1. Maksud

"uwu" adalah game kartu untuk dimainkan bareng teman di tongkrongan, masing-masing pakai HP sendiri. Cara mainnya meniru mekanik No Mercy: cocokkan warna atau angka, kartu tambah bisa ditumpuk, pemain gugur kalau kartunya terlalu banyak. Game ini tidak untuk publik dan harus gratis sepenuhnya. Saat sisa satu kartu, pemain menekan tombol **UWU!** dan semua HP membunyikan suara uwu yang nanti dikirim pemilik proyek.

Ukuran: ini proyek kecil-menengah (server, mesin aturan, tampilan HP), bukan perubahan kecil.

## 2. Tujuan, bukan tujuan, yang harus dihindari

**Tujuan**
- Satu orang membuat room, teman masuk pakai kode 4 huruf atau link, lalu main di HP masing-masing.
- Kartu di tangan tiap pemain tidak terlihat oleh pemain lain.
- Pemain yang layarnya terkunci, ditelepon, atau koneksinya putus bisa masuk lagi dan lanjut tanpa mengganggu yang lain.
- Aturan No Mercy berjalan otomatis, jadi tidak ada yang perlu mengingat aturan.
- Efek suara bisa diganti cukup dengan menaruh file audio di satu folder.

**Bukan tujuan (versi pertama)**
- Pencarian lawan publik, akun, atau daftar room.
- Lawan komputer (bot).
- Chat, stiker, atau emote.
- Hitungan poin sampai 1.000. Yang ada cuma hitungan menang per room.
- Batas waktu per giliran.
- Penonton, atau ikut masuk di tengah ronde.
- Aplikasi Android/iOS (APK). Cukup dibuka di browser HP.
- Main tanpa internet.

**Yang harus dihindari (gagal walau secara teknis jalan)**
- Memakai nama, logo, atau tampilan UNO. Yang dipinjam hanya mekaniknya. Kartu Liar tidak boleh berupa kartu hitam dengan oval empat warna di tengah.
- Ada biaya apa pun, termasuk perlu memasukkan kartu kredit.
- Butuh laptop di tongkrongan.
- Satu HP terkunci membuat game semua orang berhenti.
- Kartu lawan bisa diintip, misalnya lewat data yang dikirim ke HP.

## 3. Batasan

- Hosting: Cloudflare Workers paket gratis dengan Durable Objects. Di paket gratis hanya Durable Object berpenyimpanan SQLite yang tersedia. Kuotanya 100.000 request per hari, dan pesan WebSocket masuk dihitung 20 pesan = 1 request. Satu ronde 6 pemain kira-kira 300 aksi, jadi sekitar 15 request.
- Butuh internet dari WiFi tongkrongan atau data seluler. Pemain tidak harus satu WiFi.
- Browser target: Chrome Android dan Safari iOS versi baru.
- Laptop di rumah (Windows, Node.js v26) dipakai untuk mengembangkan dan mengunggah game.
- Akun Cloudflare dibuat dan di-login sendiri oleh pemilik proyek. Pembuat game tidak membuat akun atau memasukkan kata sandi.

## 4. Pendekatan

Ada dua cara gratis yang dipertimbangkan untuk main tanpa laptop:

1. **Server gratis di Cloudflare (dipilih).** Halaman game dan aturan main ada di Cloudflare Workers, dengan satu Durable Object untuk tiap room. Semua HP setara, kartu tersimpan di server, dan pemain bisa masuk lagi setelah terputus. Kekurangannya: perlu akun Cloudflare dan unggah sekali dari laptop.
2. **Satu HP jadi tuan rumah (PeerJS).** Halaman statis di hosting gratis, dan HP tuan rumah yang menjalankan aturan. Kalau HP tuan rumah terkunci atau baterainya habis, game semua orang berhenti. Penghubung PeerJS gratis dibiayai donasi, tanpa jaminan selalu menyala.

Yang dicoret sejak awal:
- Firebase/Supabase: kartu bisa diintip, dan Supabase gratis berhenti kalau seminggu tidak dipakai.
- Server di HP Android lewat Termux: terlalu teknis untuk teman-teman.

Pemilik proyek memilih nomor 1.

## 5. Yang sudah diputuskan pemilik proyek

- Nama game "uwu". Panggilan satu kartu adalah "UWU!".
- Mekanik ala No Mercy.
- Main di HP, untuk teman sendiri, tidak publik, gratis.
- Tanpa laptop di tongkrongan, jadi server ada di Cloudflare.
- Efek suara uwu dikirim belakangan.
- Proyek ada di `D:\uwu-game`, terpisah dari ALT-EDU.

## 6. Aturan main (usulan bawaan)

Aturan ini disusun dari ringkasan aturan No Mercy di officialgamerules.org dan unorules.com. Jumlah per jenis kartu tidak tercantum di sumber mana pun yang terbaca, jadi angka di 6.1 adalah perkiraan. Angka ini disimpan di satu tabel supaya gampang diubah.

### 6.1 Kartu (160)

Ada empat warna tegas tanpa simbol: Pink, Hijau, Biru, Kuning. Simbol warna dihapus atas permintaan pemilik proyek. Akibatnya, pemain yang buta warna akan lebih sulit membedakan kartu.

| Kartu | Jumlah | Nilai tambah |
|---|---|---|
| Angka 0–9 | 2 tiap angka tiap warna = 80 | – |
| +2 | 3 tiap warna = 12 | 2 |
| +4 berwarna | 2 tiap warna = 8 | 4 |
| Lewati | 3 tiap warna = 12 | – |
| Lewati Semua | 2 tiap warna = 8 | – |
| Balik | 3 tiap warna = 12 | – |
| Buang Semua | 3 tiap warna = 12 | – |
| Liar Balik +4 | 8 | 4 |
| Liar +6 | 4 | 6 |
| Liar +10 | 4 | 10 |

Tidak ada kartu Liar biasa. Kartu Rolet Warna dari aturan kartu fisik sengaja tidak dipakai atas permintaan pemilik proyek, supaya permainannya terasa seperti versi yang ia kenal.

### 6.2 Mulai dan giliran

- Pemain: 2–10 (aturan aslinya 2–6). Urutan duduk sesuai urutan masuk room.
- Main berdua didukung penuh. Balik dan Lewati sama-sama membuat pemain itu main lagi, kartu 7 langsung menukar kartu dengan lawan satu-satunya tanpa pemilih, dan kartu 0 menukar kartu kedua pemain.
- Tiap pemain dapat 7 kartu.
- Kartu pertama dibuka dari tumpukan. Kalau bukan kartu angka, kartu itu diselipkan kembali secara acak ke tumpukan, lalu buka kartu berikutnya sampai dapat kartu angka. Efek kartu pertama tidak dijalankan, termasuk kalau kartunya 7 atau 0.
- Pemain pertama diacak. Arah awal searah jarum jam.
- Kartu boleh dimainkan kalau warnanya sama dengan warna aktif, jenisnya sama (angkanya juga sama untuk kartu angka), atau kartu liar.
- Pemain yang gugur dilewati dalam urutan giliran.
- Kalau tumpukan ambil habis, kartu buangan (kecuali kartu teratas) ditambah kartu pemain yang gugur dikocok jadi tumpukan baru.

### 6.3 Efek kartu

- **Lewati:** pemain berikutnya dilewati.
- **Lewati Semua:** semua pemain lain dilewati, lalu pemain yang sama main lagi.
- **Balik:** arah berbalik. Kalau pemain aktif tinggal 2, kartu ini sama dengan Lewati.
- **Buang Semua:** semua kartu lain berwarna sama di tangan pemain ikut dibuang ke bawah kartu Buang Semua.
- **+2, +4 berwarna:** pemain berikutnya kena tambahan (lihat 6.4).
- **Liar Balik +4:** pilih warna, arah berbalik, lalu pemain berikutnya di arah baru kena +4.
- **Liar +6, Liar +10:** pilih warna, pemain berikutnya kena tambahan.
- **7 (aturan 7-0):** pemain wajib menukar seluruh kartunya dengan satu pemain lain pilihannya.
- **0 (aturan 7-0):** semua pemain aktif mengoper seluruh kartunya ke pemain berikutnya sesuai arah. Setelah itu giliran pemain sesudah si pemain 0.
- Kalau kartu yang dimainkan membuat tangan pemain kosong, dia langsung menang dan efek kartunya tidak dijalankan. Pengecualian: kartu-kartu yang ikut dibuang lewat Buang Semua dihitung dulu.

### 6.4 Tumpuk kartu tambah

- Saat kena tambahan, pemain boleh menumpuk kartu tambah lain yang nilainya sama atau lebih besar dari kartu tambah terakhir, apa pun warnanya. Totalnya bertambah dan pindah ke pemain berikutnya.
- Contoh: +2 → +4 (total 6) → Liar +6 (total 12). Pemain berikutnya hanya boleh menumpuk +6 atau +10, atau menerima 12 kartu.
- Kalau tidak bisa atau tidak mau menumpuk, pemain menekan "Terima +N", mengambil semua kartunya, dan gilirannya hilang.
- Kalau pemain tidak punya kartu tambah yang bisa ditumpuk, tambahan diterima otomatis setelah jeda sekitar 1 detik, supaya pemain sempat melihat apa yang terjadi.
- Selama ada tambahan yang menunggu, hanya kartu tambah yang boleh dimainkan.
- Warna aktif mengikuti kartu tambah terakhir: warna kartunya kalau kartu berwarna, atau warna pilihan pemain kalau kartu liar.

### 6.5 Tidak punya kartu yang bisa dimainkan

- Tombol "Ambil" hanya aktif kalau tidak ada kartu yang bisa dimainkan.
- Pemain terus mengambil satu per satu sampai dapat kartu yang bisa dimainkan, lalu wajib memainkan kartu itu.
- Kalau tumpukan dan kartu buangan sama-sama habis, giliran langsung lewat.

### 6.6 UWU!

- Tombol UWU! bisa ditekan saat kartu tinggal 1, atau saat kartu tinggal 2 dan sedang giliranmu (panggil sebelum main).
- Saat ditekan, semua HP di room membunyikan suara uwu.
- Pemain yang turun ke 1 kartu tanpa memanggil UWU! bisa "ditangkap" oleh pemain lain sampai giliran berikutnya dimulai. Yang tertangkap mengambil 2 kartu.
- Definisi untuk mesin: setelah sebuah aksi giliran (`play`, `draw`, `pass`, `accept`), setiap pemain yang jumlah kartunya *berubah menjadi* 1 dan belum memanggil UWU! masuk daftar bisa-ditangkap. Daftar ini dikosongkan di awal aksi giliran berikutnya, siapa pun pelakunya. Pemain yang sudah lama memegang 1 kartu tanpa ketahuan tetap aman.
- Status sudah memanggil UWU! hilang setiap kali pemain menerima kartu (ambil, tukar, atau oper).

### 6.7 Gugur (batas 25)

- Pemain yang memegang 25 kartu atau lebih langsung gugur, juga kalau itu terjadi di tengah mengambil kartu. Pengambilan berhenti saat itu juga.
- Kartu pemain yang gugur disisihkan, lalu ikut dikocok saat tumpukan ambil dibuat ulang.
- Kalau tinggal 1 pemain aktif, dia menang.

### 6.8 Menang dan ronde

- Pemenang ronde adalah pemain pertama yang kartunya habis, atau pemain terakhir yang belum gugur.
- Layar akhir menampilkan pemenang, urutan yang gugur, dan hitungan menang per pemain di room ini.
- Sebelum kembali ke lobi, yang kalah mendapat hukuman Truth or Dare (lihat 6.11).
- Host menekan "Kembali ke lobi" untuk ronde berikutnya. Di lobi, pemain baru bisa masuk dan pengaturan bisa diubah.

### 6.9 Pengaturan di lobi (hanya host yang bisa mengubah)

| Pengaturan | Bawaan | Pilihan |
|---|---|---|
| Tumpuk kartu tambah | nyala | kalau mati, pemain berikutnya langsung ambil dan gilirannya hilang |
| Terima otomatis | nyala | kalau mati, pemain tanpa kartu tambah tetap harus menekan "Terima +N" |
| Truth or Dare untuk yang kalah | nyala | kalau mati, ronde langsung berakhir tanpa hukuman |
| Aturan 7-0 | nyala | kalau mati, 7 dan 0 jadi kartu angka biasa |
| Batas gugur | 25 | 15 / 20 / 25 / 30 / mati |
| Ambil sampai bisa main | nyala | kalau mati, ambil 1 kartu, lalu boleh memainkannya kalau cocok atau menekan "Lewat" |
| Hukuman lupa UWU! | 2 kartu | 2 / 4 / mati |

### 6.10 Kasus pinggir

- **Pemain keluar atau dikeluarkan host di tengah ronde:** kartunya disisihkan seperti pemain gugur. Kalau itu gilirannya, giliran pindah. Tambahan yang sedang menunggu untuknya dibatalkan.
- **Pemain terputus saat gilirannya:** game menunggu. Semua HP menampilkan "menunggu Budi (terputus)". Host bisa mengeluarkan pemain itu.
- **Host terputus:** peran host pindah ke pemain terhubung yang paling awal masuk. Kalau host lama masuk lagi, dia jadi pemain biasa.
- **Kartu 7 dengan target yang gugur:** tidak bisa, karena target harus pemain aktif.
- **Hasil tukar atau oper membuat tangan ≥ batas gugur:** pemain itu gugur.

### 6.11 Hukuman: Truth or Dare

- Setelah ronde selesai, yang kalah mendapat hukuman Truth or Dare.
- **Yang kalah** adalah pemain yang gugur paling awal. Kalau tidak ada yang gugur, yang kalah adalah pemain dengan kartu terbanyak, dan kalau seri diundi.
- Yang kalah memilih TRUTH atau DARE di HP-nya. **Tidak ada pilihan kategori.**
- Kartu diambil acak dari satu bank yang mencampur kategori Pasangan, Doi, Gebetan, Crush, Teman, Keluarga, Diri sendiri, HP & Sosmed, dan Kocak. Kategorinya hanya ditampilkan sebagai label kecil di kartu.
- Kartu muncul di semua HP dengan animasi berputar. Yang kalah boleh acak ulang sekali. Yang kalah atau host menekan Selesai, lalu semua kembali ke layar akhir.
- Kartu yang sudah keluar tidak diulang sampai semua kartu di bank habis dalam room itu.
- Bank pertanyaan disimpan di satu file data supaya mudah ditambah atau diganti sendiri.
- Batas isi: tanpa konten seksual, tanpa tantangan berbahaya (makanan aneh, alkohol, aksi fisik berisiko), tanpa uang, dan pesan ke orang lain harus aman dan tidak permanen.
- Awal bank (contoh layar): 68 Truth dan 68 Dare. Porsi terbesar ada di tema romansa (Pasangan, Doi, Gebetan, Crush: 30 Truth dan 30 Dare), atas permintaan pemilik proyek.

## 7. Tampilan

Tampilan dibuat untuk HP dengan layar tegak, berbahasa Indonesia, bertema pastel yang lucu tapi kontras warnanya cukup untuk dibaca di bawah lampu tongkrongan.

**Layar awal:** judul "uwu", kolom nama, tombol [Buat Room], kolom kode + [Gabung]. Kalau dibuka dari link `/?r=ABCD`, kode sudah terisi.

**Lobi:** kode room besar, tombol [Bagikan] (Web Share, misalnya ke WhatsApp), daftar pemain (mahkota untuk host), pengaturan (host bisa mengubah, yang lain hanya melihat), dan [Mulai] untuk host kalau pemain sudah ≥ 2.

**Saat main:**

```
┌───────────────────────────────┐
│ Room ABCD            ↻ searah │
│ (Sari 5) (Budi 12 ▶) (Dina 1!)│ ← lawan, bisa digeser
│                               │
│   ┌────┐         ┌────┐       │
│   │ 84 │         │pink│       │ ← tumpukan ambil, kartu teratas
│   │ambil│        │ +4 │       │
│   └────┘         └────┘       │
│   warna aktif: ●  ·  +8 menunggu│
│ "Giliranmu: tumpuk ≥ +4       │
│  atau terima +8"              │
│                               │
│ [Terima +8]          [ UWU! ] │
│ ┌──┐┌──┐┌──┐┌──┐┌──┐  →       │ ← kartumu, bisa digeser
│ │ 7││+4││ 2││ 0││..│         │   (yang bisa dimainkan terangkat)
└───────────────────────────────┘
```

- Chip lawan menampilkan nama, jumlah kartu, tanda giliran, tanda UWU!, tanda gugur, tanda terputus, dan tombol [Tangkap!] saat dia bisa ditangkap.
- Kartu yang bisa dimainkan terangkat, yang lain diredupkan. Ketuk untuk memainkan.
- Kartu liar membuka pemilih warna berupa 4 kotak warna besar tanpa tulisan. Kartu 7 membuka pemilih pemain.
- Meja berbentuk oval dengan cahaya yang mengikuti warna aktif, partikel kecil melayang di latar, dan lingkaran arah putar yang berputar.
- Lawan memegang kipas kartu kecil sesuai jumlah kartunya, berkedip, memasang muka senang setelah main, muka kesakitan saat kena tambahan, dan menampilkan gelembung "…" saat berpikir. Pemenang mendapat mahkota.
- **Tema kucing:** semua karakter adalah kucing berkumis dengan warna dan corak berbeda (polos, belang, totol, moncong putih). Ikon kartu memakai tapak kaki (Lewati, Lewati Semua, Buang Semua) dan kepala kucing di tengah panah (Balik). Ikon musik dan suara berbentuk kepala kucing, dan logo uwu di punggung kartu bertelinga kucing.
- Kartu yang bisa dimainkan berkilau. Kartu terbang melengkung lalu menimbulkan riak dan percikan saat mendarat.
- **Momen dramatis:** kartu +4 dan kartu liar naik ke tengah layar, membesar, berputar, lalu menghantam meja dengan kilatan dan guncangan. Kartu terakhir lebih heboh: layar menjauh (zoom out) dan meredup, kartu berputar lama dalam gerak lambat, lalu menghantam meja, disusul konfeti.
- Tulisan besar di tengah layar untuk momen penting: +N (warnanya makin panas dan muncul api saat ≥ 10), LEWAT!, BALIK!, BUANG SEMUA!, TUKAR!, OPER!, UWU!, KETANGKEP!, GUGUR!, MENANG!.
- Sorotan: layar gelap kecuali di sekitar pemain yang memanggil UWU! atau tinggal 1 kartu. Tepi layar berdenyut merah saat kartumu ≥ 20 dan berkedip merah saat kamu kena tambahan.
- Pemain yang gugur meledak jadi partikel dan layar sempat jadi abu-abu.
- Baris kejadian singkat di tengah layar, misalnya "Sari main Liar +10 ke Budi!".
- Layar dijaga tetap menyala selama main (Wake Lock). HP bergetar saat giliranmu (khusus Android).

## 8. Suara

File suara ada di `public/sounds/`. Pemetaan kejadian ke nama file ditulis di satu file konfigurasi, dan tiap kejadian boleh punya beberapa file yang dipilih acak.

Nama slot adalah nama file tanpa ekstensi, misalnya `tambah-10.mp3`. Variasi boleh diberi nomor (`tambah-10-1.mp3`, `tambah-10-2.mp3`) dan akan dipilih acak. Prioritas: **W** = wajib terasa, **B** = bagus kalau ada, **O** = opsional.

| Slot | Kapan bunyi | Prioritas |
|---|---|---|
| **Kartu** | | |
| `main-kartu` | kartu biasa (angka) dimainkan | W |
| `ambil-kartu` | ambil 1 kartu dari tumpukan | W |
| `bagi-kartu` | tiap kartu dibagikan di awal ronde (sangat pendek) | B |
| `kocok` | tumpukan ambil dikocok ulang | O |
| `salah` | ketuk kartu yang tidak cocok, atau aksi ditolak | B |
| **Kartu aksi** | | |
| `lewati` | Lewati | W |
| `lewati-semua` | Lewati Semua | B |
| `balik` | Balik | W |
| `buang-semua` | Buang Semua | B |
| `ganti-warna` | warna dipilih dari kartu liar | B |
| **Kartu tambah** | | |
| `tambah-2` | +2 dimainkan | W |
| `tambah-4` | +4 berwarna atau Liar Balik +4 | W |
| `tambah-6` | Liar +6 | W |
| `tambah-10` | Liar +10 | W |
| `terima-tambahan` | pemain menyerah dan mengambil semua tambahan | W |
| **Momen besar** | | |
| `lempar` | kartu besar atau kartu terakhir dilempar berputar ke tengah layar | B |
| `hantam` | kartu besar menghantam meja | B |
| **Aturan 7-0** | | |
| `tukar-7` | tukar kartu dengan satu lawan | B |
| `oper-0` | semua kartu dioper | B |
| **UWU!** | | |
| `uwu` | ada yang menekan UWU! (sudah ada: `uwu-hannah.mp3`, 1 detik) | W |
| `tangkap` | ada yang ketangkap lupa UWU! | W |
| **Giliran dan akhir** | | |
| `giliranmu` | giliranmu mulai | W |
| `bahaya` | kartumu mencapai 20 (5 lagi gugur) | B |
| `gugur` | ada pemain yang gugur | W |
| `menang` | kamu menang | W |
| `kalah` | pemain lain menang | B |
| **Truth or Dare** | | |
| `tod-tik` | sorotan pilihan TRUTH/DARE berpindah (bunyi tik) | O |
| `tod-putar` | kartu Truth or Dare berputar sebelum terbuka | B |
| `tod-buka` | kartu Truth or Dare terbuka | B |
| **Lobi** | | |
| `masuk-room` | ada pemain masuk room | O |
| `mulai` | ronde dimulai | O |
| **Musik** | | |
| `musik` | musik latar, diputar berulang dengan volume pelan, punya tombol mati sendiri | B |

**File yang sudah ada (21 November 2026):** `uwu-hannah` (uwu), `tambah-2`, `tambah-4`, `tambah-6`, `tambah-10`, `terima-tambahan`, `lewati`, `balik`, `buang-semua`, `tukar-7`, `gugur`, `mulai`, `cihuy` (dipakai untuk `menang`), dan `backsound` (dipakai untuk `musik`). `tambah-6` dan `backsound` aslinya M4A dan sudah diubah jadi MP3. File aslinya disimpan di `sounds-asli/`, di luar folder `public`. Slot `tumpuk` dihapus atas permintaan pemilik proyek: menumpuk kartu tambah cukup memakai suara +N, dan filenya dipindah ke `sounds-asli/`.

**Penyesuaian otomatis di game:** saat dimuat, setiap suara dilewati heningnya di awal, dipotong sesuai durasi maksimal slotnya (bawaan 1,6 detik, `tambah-10` 2,2, `gugur` 2,6, `menang`/`kalah` 4) dengan efek memudar di akhir, dan kerasnya disamakan ke sekitar -14 dBFS. Semua suara melewati satu limiter supaya tidak pecah. Kalau slot yang sama dibunyikan lagi sebelum selesai, suara sebelumnya dihentikan. File audionya sendiri tidak diubah.

Aturan No Mercy tidak punya "challenge" seperti kartu +4 di UNO biasa, jadi tidak ada slot challenge benar/salah. Yang paling mirip adalah `tangkap`. Kalau mekanik challenge mau ditambahkan, itu perubahan aturan dan perlu diputuskan dulu.

Format file: MP3 (atau OGG/WAV), durasi 0,2–1,5 detik kecuali `menang` dan `kalah` (maksimal 4 detik), ukuran di bawah 200 KB, dan volume disamakan supaya tidak ada yang jauh lebih keras.

- Kalau file belum ada, diganti bunyi pendek buatan browser (Web Audio), jadi game tetap bisa dicoba sebelum audio dikirim.
- Browser HP baru mengizinkan suara setelah layar disentuh, jadi audio diaktifkan saat pemain menekan Buat Room atau Gabung.
- Ada tombol bisu di pojok layar.

## 9. Teknis

### 9.1 Struktur folder

```
uwu-game/
  package.json          skrip: test, dev, deploy; devDependency: wrangler
  wrangler.jsonc        Worker + aset statis + Durable Object "Room" (SQLite)
  src/
    worker.js           router: /ws?room=KODE → Durable Object; sisanya aset statis
    room.js             kelas Durable Object: WebSocket hibernasi, simpan/muat state
    room-core.js        logika room tanpa Cloudflare: pemain, token, host, lobi, kirim view
    game/
      cards.js          tabel kartu, warna, pembuatan dek
      engine.js         createGame, applyAction (murni, RNG bisa disuntik)
      view.js           viewFor(state, playerId): view per pemain tanpa kartu lawan
  public/
    index.html, style.css, robots.txt (disallow semua)
    js/app.js, js/net.js, js/render.js, js/sound.js, js/sounds-config.js
    sounds/             file audio
  test/
    cards.test.js, engine.test.js, view.test.js, room-core.test.js
  docs/
```

Semua kode memakai JavaScript ES module tanpa langkah build di sisi HP. Wrangler membundel Worker. Tes memakai `node --test` bawaan Node, tanpa library tambahan.

### 9.2 Server

- Satu Durable Object per kode room (`idFromName(kode)`).
- WebSocket memakai Hibernation API (`ctx.acceptWebSocket`, `webSocketMessage`, `webSocketClose`), dengan `serializeAttachment({playerId})` di tiap soket. Dengan begitu Durable Object bisa tidur di antara aksi dan tidak memakan kuota durasi.
- State room disimpan utuh di `ctx.storage` setelah setiap perubahan, lalu dimuat saat bangun. Ukurannya kecil, sekitar 10–20 KB.
- Ping dari HP dijawab otomatis lewat `setWebSocketAutoResponse` supaya Durable Object tidak terbangun.
- Alarm menghapus room 12 jam setelah aktivitas terakhir.
- Semua aturan dicek di server. Pesan dari HP hanya berisi niat, dan server menolak aksi yang tidak sah dengan pesan berbahasa Indonesia.
- Nama pemain ditampilkan lewat `textContent`, tidak pernah lewat `innerHTML`.

### 9.3 Identitas dan room

- Kode room: 4 huruf dari `ABCDEFGHJKLMNPQRSTUVWXYZ` (tanpa I dan O). Kode dibuat di HP. Kalau `hello` dengan `create` dikirim ke room yang sudah berisi pemain, server menjawab "kode terpakai" dan HP otomatis mencoba kode lain. Kalau `hello` tanpa `create` dikirim ke room kosong, server menjawab "room tidak ditemukan".
- Saat pertama masuk, HP membuat token rahasia (`crypto.randomUUID()`) dan menyimpannya di `localStorage` per kode room. Kalau `localStorage` diblokir (misalnya mode privat), token disimpan di memori halaman, jadi sambung ulang tetap jalan selama halaman tidak ditutup. Server memetakan token ke id pemain. Id pemain bersifat publik, sedangkan token tidak pernah dikirim ke pemain lain.
- Masuk lagi dengan token yang sama akan kembali ke kursi yang sama, termasuk di tengah ronde. Token baru hanya bisa masuk saat lobi, maksimal 10 pemain, dengan nama 1–12 karakter yang belum dipakai di room itu.
- Host adalah pemain pertama. Aturan perpindahan host ada di 6.10.

### 9.4 Pesan

HP → server:

| Pesan | Isi | Kapan |
|---|---|---|
| `hello` | `token, name, create` | saat sambung atau sambung ulang |
| `settings` | `settings` | host, saat lobi |
| `start` | – | host, saat lobi, pemain ≥ 2 |
| `play` | `cardId, color?, targetId?` | giliranmu |
| `draw` | – | giliranmu, tanpa kartu yang bisa dimainkan |
| `pass` | – | mode ambil-1, setelah ambil |
| `accept` | – | giliranmu, ada tambahan menunggu |
| `uwu` | – | lihat 6.6 |
| `catch` | `targetId` | target bisa ditangkap |
| `kick` | `targetId` | host |
| `leave` | – | kapan saja |
| `lobby` | – | host, setelah ronde selesai |
| `todPick` | `type` (`truth`/`dare`) | yang kalah, setelah ronde selesai |
| `todReroll` | – | yang kalah, sekali per hukuman |
| `todDone` | – | yang kalah atau host |

Server → HP:

- `welcome {playerId}`
- `state {view, events}`: dikirim ke tiap HP setelah setiap perubahan. View berisi fase, pemain (nama, jumlah kartu, status), kartu milikmu saja, kartu teratas, warna aktif, arah, giliran, tambahan yang menunggu, jumlah tumpukan, id kartu yang bisa kamu mainkan, aksi yang boleh (ambil, lewat, terima, uwu, siapa yang bisa ditangkap), pengaturan, hitungan menang, dan kejadian terakhir.
- `error {message}`

Kejadian (untuk suara, animasi, dan baris kejadian): `played`, `drew`, `penalty`, `stacked`, `uwu`, `caught`, `swapped`, `passed`, `discardAll`, `skipped`, `reversed`, `reshuffled`, `eliminated`, `won`, `joined`, `left`, `kicked`.

### 9.5 Mesin game

- `createGame(players, settings, rng)` → state.
- `applyAction(state, playerId, action, rng)` → `{ state, events }`, atau melempar `GameError` dengan pesan berbahasa Indonesia.
- `viewFor(state, playerId)` → view.
- State berupa JSON biasa, jadi bisa langsung disimpan. Pengocokan memakai RNG yang dikirim dari luar: di server `crypto.getRandomValues`, di tes RNG ber-seed.
- Pengecekan gugur dijalankan setiap kali ada tangan yang berubah. Kartu diambil satu per satu supaya gugur bisa terjadi di tengah pengambilan.

### 9.6 Pengujian

- Unit test mesin: susunan dek (160 dan jumlah tiap jenis), bagi kartu, kartu awal, kecocokan, tiap efek kartu, tumpukan (termasuk nilai lebih kecil yang ditolak), Liar Balik +4 dengan 2 dan 3 pemain, 7 dan 0, Buang Semua, ambil sampai bisa main, UWU! dan tangkap, gugur di tengah ambil, menang dengan kartu terakhir, kocok ulang tumpukan, giliran yang melewati pemain gugur, dan semua pengaturan saat dimatikan.
- Unit test `room-core`: masuk, nama dobel ditolak, sambung ulang dengan token, perpindahan host, keluar dan dikeluarkan di tengah ronde, serta view yang tidak pernah berisi kartu lawan.
- Uji manual: `npx wrangler dev --ip 0.0.0.0`, lalu buka beberapa tab di laptop dan HP di WiFi rumah. Satu ronde dimainkan sampai selesai, termasuk mengunci layar HP di tengah ronde lalu membukanya lagi.
- Setelah diunggah: satu ronde di alamat `workers.dev` dari dua HP, salah satunya pakai data seluler.

### 9.7 Menjalankan dan mengunggah

1. Pemilik proyek membuat akun Cloudflare gratis (tanpa kartu kredit) dan menjalankan `npx wrangler login` di laptop, lalu menyetujuinya di browser.
2. Pembuat menjalankan `npx wrangler deploy`. Saat pertama kali, Cloudflare meminta nama subdomain `workers.dev`, dan pemilik proyek yang memilih namanya.
3. Alamat game: `https://uwu.<subdomain>.workers.dev`. Alamat ini tidak diiklankan, dan halaman diberi `noindex` serta `robots.txt` supaya tidak muncul di mesin pencari.
4. Sudah diunggah (2026-11-21): `https://uwu.udilzeta.workers.dev`. Subdomain otomatis dari nama akun diganti jadi `udilzeta` atas permintaan pemilik proyek (lewat API Cloudflare: hapus subdomain lama, daftar yang baru, lalu `wrangler deploy` ulang). Di Windows, pakai `npx.cmd` kalau PowerShell memblokir `npx`. Uji dua HP (`BASE_URL=… npm run e2e`) lolos di alamat ini.

**Aset gambar:** semua kartu, ikon, dan latar digambar dengan CSS/SVG di dalam kode, tanpa file gambar. Tidak ada aset yang diambil dari aplikasi UNO atau game lain.

## 10. Diserahkan ke pembuat

- Kode warna pasti, gambar kartu, dan animasi, selama memenuhi 2 (bukan tampilan UNO) dan 7 (kontras cukup).
- Teks baris kejadian dan pesan galat.
- Pembagian fungsi di dalam modul, jeda sambung ulang, dan waktu pembersihan room.

## 11. Keputusan pembuat yang perlu dicek pemilik proyek

1. Jumlah tiap jenis kartu di 6.1 adalah perkiraan, karena tidak ada sumber terbaca yang mencantumkannya.
2. Pemain maksimal 10, bukan 2–6 seperti aturan aslinya.
3. Tanpa bot, tanpa poin. Yang dihitung hanya jumlah menang.
4. Warna: Pink, Hijau, Biru, Kuning, tanpa simbol. Nama buah dan simbol dihapus atas permintaan pemilik proyek.
5. Ambil sampai bisa main, lalu kartu itu wajib dimainkan (sesuai aturan asli). Kalau mau lebih santai, ada pengaturan ambil-1.
6. Pemain yang terputus tidak dilewati otomatis. Host yang memutuskan untuk mengeluarkannya.
7. Delapan slot suara di 8, dengan bunyi pengganti sampai audio dikirim.
