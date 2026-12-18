-- ============================================================================
-- Menyelaraskan token warna kamar operasi dengan identitas BROS Hospital.
--
-- Nilai lama ('teal', 'blue', 'indigo', 'amber') berasal dari palet bawaan
-- prototipe. Palet baru memakai warna logo RS — hijau, emas, maroon — ditambah
-- satu netral gelap agar keempat kamar tetap mudah dibedakan sekilas.
--
-- Frontend tetap mengenali nilai lama lewat tabel alias di
-- frontend/src/lib/referensi.js, jadi migrasi ini aman dijalankan kapan pun.
-- ============================================================================

UPDATE operating_rooms SET color_token = 'green'  WHERE color_token = 'teal';
UPDATE operating_rooms SET color_token = 'ink'    WHERE color_token = 'blue';
UPDATE operating_rooms SET color_token = 'maroon' WHERE color_token = 'indigo';
UPDATE operating_rooms SET color_token = 'gold'   WHERE color_token = 'amber';

-- Batasi ke token yang memang dikenal tampilan, supaya salah ketik saat
-- menambah kamar baru ketahuan langsung di database.
ALTER TABLE operating_rooms
  DROP CONSTRAINT IF EXISTS operating_rooms_warna_dikenal;

ALTER TABLE operating_rooms
  ADD CONSTRAINT operating_rooms_warna_dikenal
  CHECK (color_token IN ('green', 'maroon', 'gold', 'ink'));
