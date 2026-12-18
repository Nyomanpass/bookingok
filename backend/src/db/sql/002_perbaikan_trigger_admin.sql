-- ============================================================================
-- Perbaikan: fungsi jaga_admin_terakhir() membatalkan DELETE secara diam-diam.
--
-- MASALAH
-- Versi di 001_init.sql (disalin dari PRD 5.8) berakhir dengan `RETURN NEW`.
-- Fungsi itu dipakai oleh DUA trigger:
--
--   trg_jaga_admin_update  BEFORE UPDATE OF active, role ON users
--   trg_jaga_admin_delete  BEFORE DELETE ON users
--
-- Pada trigger BEFORE DELETE, `NEW` bernilai NULL. Mengembalikan NULL dari
-- trigger BEFORE adalah cara PostgreSQL untuk MEMBATALKAN operasi baris itu —
-- tanpa galat, tanpa peringatan. Akibatnya:
--
--   * Akun Admin yang aktif TIDAK PERNAH bisa dihapus.
--   * `DELETE FROM users ...` melaporkan "DELETE 0" seolah tidak ada yang cocok.
--   * Endpoint DELETE /api/users/:id membalas {"ok": true} padahal akunnya
--     masih ada — persis pola "kegagalan penulisan terlihat seperti
--     keberhasilan" yang diperingatkan PRD pada T-04.
--
-- Pemeriksaan "minimal satu Admin aktif" sendiri sudah benar dan tetap berlaku;
-- yang salah hanya nilai kembaliannya.
--
-- PERBAIKAN
-- Kembalikan OLD untuk DELETE, NEW untuk UPDATE.
-- ============================================================================

CREATE OR REPLACE FUNCTION jaga_admin_terakhir() RETURNS trigger AS $$
DECLARE sisa integer;
BEGIN
    SELECT count(*) INTO sisa FROM users
     WHERE role = 'admin' AND active AND id <> OLD.id;

    IF sisa = 0 THEN
        RAISE EXCEPTION 'Minimal satu akun Admin aktif harus tersedia.'
              USING ERRCODE = 'check_violation';
    END IF;

    -- BEFORE DELETE wajib mengembalikan OLD. Mengembalikan NEW (NULL saat
    -- DELETE) akan membatalkan penghapusan tanpa pesan apa pun.
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;
