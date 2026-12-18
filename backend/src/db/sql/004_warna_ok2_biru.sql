-- ============================================================================
-- OK 2 beralih dari netral abu-abu ke biru.
--
-- Palet BROS hanya punya tiga warna (hijau, emas, maroon) sementara kamar
-- operasinya ada empat, sehingga OK 2 sebelumnya memakai netral abu-abu dan
-- terlihat seperti tidak punya identitas warna.
--
-- Biru dipilih, bukan hijau tingkat lain, karena keempat kamar harus bisa
-- dibedakan dalam sekali lihat: dua nuansa hijau bersebelahan mudah tertukar,
-- dan tertukarnya kamar pada papan jadwal operasi bukan kesalahan sepele.
-- Warna logo dipakai untuk identitas rumah sakit; pembeda kamar adalah
-- kebutuhan fungsional sehingga boleh memakai satu warna pendukung.
-- ============================================================================

-- Batasan dari migrasi 003 harus dilonggarkan lebih dulu, kalau tidak
-- pembaruan di bawahnya akan ditolak.
ALTER TABLE operating_rooms
  DROP CONSTRAINT IF EXISTS operating_rooms_warna_dikenal;

UPDATE operating_rooms SET color_token = 'blue' WHERE id = 'OK-2';

ALTER TABLE operating_rooms
  ADD CONSTRAINT operating_rooms_warna_dikenal
  CHECK (color_token IN ('green', 'blue', 'maroon', 'gold', 'ink'));
