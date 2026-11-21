// Pemetaan slot suara ke file di public/sounds (spec bagian 8).
// Slot yang tidak ada di sini memakai bunyi pengganti buatan browser.
// Satu slot boleh punya beberapa file; yang diputar dipilih acak.
export const SOUND_FILES = {
  'uwu': ['uwu-hannah.mp3'],
  'tambah-2': ['tambah-2.mp3'],
  'tambah-4': ['tambah-4.mp3'],
  'tambah-6': ['tambah-6.mp3'],
  'tambah-10': ['tambah-10.mp3'],
  'terima-tambahan': ['terima-tambahan.mp3'],
  'lewati': ['lewati.mp3'],
  'balik': ['balik.mp3'],
  'buang-semua': ['buang-semua.mp3'],
  'tukar-7': ['tukar-7.mp3'],
  'gugur': ['gugur.mp3'],
  'mulai': ['mulai.mp3'],
  'menang': ['cihuy.mp3']
};
export const MUSIC_FILE = 'backsound.mp3';
// Durasi maksimal tiap slot (detik). Suara yang lebih panjang dipotong dan memudar di akhir. Bawaan 1,6.
export const MAX_DUR = { 'tambah-6': 1.8, 'tambah-10': 2.2, 'terima-tambahan': 1.8, 'gugur': 2.6, 'menang': 4, 'kalah': 4, 'uwu': 3 };
