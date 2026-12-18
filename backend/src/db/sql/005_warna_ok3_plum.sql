-- ============================================================================
-- OK 3 beralih dari maroon ke ungu anggur (plum).
--
-- Maroon adalah warna utama sistem: tombol tindakan, menu aktif pada sidebar,
-- dan penanda kasus Cito. Memakainya juga sebagai identitas OK 3 membuat
-- penanda Cito kehilangan daya kejutnya justru di kamar yang paling sering
-- menerima kasus darurat — penanda merah di atas kamar yang memang merah
-- tidak lagi menonjol.
--
-- Penggantinya dipilih dengan mengukur jarak warna terhadap seluruh warna
-- yang sudah terpakai (hijau OK 1, biru OK 2, emas OK 4, dan maroon):
--
--   ungu anggur #7A3F8C   jarak terdekat  99  <- dipilih
--   ungu netral #63448B   jarak terdekat  80
--   ungu nila   #553C9A   jarak terdekat  68
--   teal tua    #0F6E6E   jarak terdekat  55  (terlalu dekat hijau)
--   jingga bata #B45309   jarak terdekat  55  (terlalu dekat emas)
-- ============================================================================

ALTER TABLE operating_rooms
  DROP CONSTRAINT IF EXISTS operating_rooms_warna_dikenal;

UPDATE operating_rooms SET color_token = 'plum' WHERE id = 'OK-3';

ALTER TABLE operating_rooms
  ADD CONSTRAINT operating_rooms_warna_dikenal
  CHECK (color_token IN ('green', 'blue', 'plum', 'maroon', 'gold', 'ink'));
