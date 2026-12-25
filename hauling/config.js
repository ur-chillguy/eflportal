// ============================================================
//  PENGATURAN HAULING RUN 3D — cuma file ini yang perlu diubah
// ============================================================

// 1) URL Web App dari Google Apps Script (berakhiran /exec).
//    Kalau kosong, game tetap bisa dimainkan, tapi skor hanya tersimpan di perangkat pemain.
window.HAUL_API = "https://script.google.com/macros/s/AKfycbxYEnUfdpLew4qPBxlvYVw4cBMP3N2WJZorwWhHiFJ4Xu9-pRyDhthGCSJ8qsIuhLJShA/exec";

// 2) Nama sesi/acara. Ganti untuk acara baru supaya papan skor mulai dari nol
//    (skor acara lama tetap tersimpan di Google Sheet).
window.HAUL_SESI = "ramean-1";

// 3) Jumlah bibit untuk membuka ending "serah terima lahan" (selain 100.000 poin).
window.HAUL_BIBIT_SERAH = 3000;
