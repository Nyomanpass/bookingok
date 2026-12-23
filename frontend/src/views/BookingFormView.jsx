// Formulir pemesanan slot operasi (PRD 4.6).
import { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Clock,
  UserCheck,
  CheckCircle2,
  AlertTriangle,
  User,
  Stethoscope,
} from 'lucide-react';
import { useReferensi } from '../lib/referensi.js';
import {
  getLocalTodayString,
  formatHour,
  parseStartHour,
  getEndHour,
  getOccupiedSlotHours,
  formatDateIndo,
} from '../lib/waktu.js';
import JenisBadge from '../components/JenisBadge.jsx';
import Dropdown from '../components/Dropdown.jsx';

export default function BookingFormView({
  schedules,
  currentUser,
  activeDpjpList,
  isAdmin,
  onOpenMasterDpjp,
  prefill,
  editData = null,
  onSubmitBooking,
  onCancel,
}) {
  // Mode edit: form diisi data booking yang ada. Jadwal (tanggal/kamar/jam/
  // durasi) hanya boleh diubah selama status masih "Terjadwal".
  const modeEdit = Boolean(editData);
  const jadwalTerkunci = modeEdit && editData.status !== 'Terjadwal';
  const bersih = (v) => (!v || v === '-' ? '' : String(v));
  const { rooms, units, payers, slotHours, durationOptions } = useReferensi();
  const defaultUnit = units.includes(currentUser.unitAsal)
    ? currentUser.unitAsal
    : units[0] || '';

  const defaultDpjpName = activeDpjpList[0]?.nama || '';

  const [form, setForm] = useState(() => editData ? {
    tanggal: editData.tanggal,
    roomId: editData.roomId,
    jamMulai: editData.jamMulai,
    durasiJam: Number(editData.durasiJam) || 1,
    noRM: editData.noRM || '',
    namaPasien: editData.namaPasien || '',
    usia: bersih(editData.usia),
    unitAsal: editData.unitAsal || defaultUnit,
    diagnosis: bersih(editData.diagnosis),
    tindakan: editData.tindakan || '',
    dpjp: editData.dpjp || '',
    jenis: editData.jenis || 'Elektif',
    penjamin: editData.penjamin || payers[0] || '',
    catatan: editData.catatan || '',
    beratKg: editData.beratKg || '',
    tinggiCm: editData.tinggiCm || '',
    gender: editData.gender || '',
    dokterAnak: editData.dokterAnak || '',
    dokterAnestesi: editData.dokterAnestesi || '',
  } : {
    tanggal: prefill?.tanggal || getLocalTodayString(0),
    roomId: prefill?.roomId || rooms[0]?.id || '',
    jamMulai: prefill?.jamMulai || formatHour(Math.max(8, rooms[0]?.slotStart || 7)),
    durasiJam: prefill?.durasiJam || 2,
    noRM: '',
    namaPasien: '',
    usia: '',
    unitAsal: defaultUnit,
    diagnosis: '',
    tindakan: '',
    dpjp: defaultDpjpName,
    jenis: 'Elektif',
    penjamin: payers[0] || '',
    catatan: '',
    beratKg: '',
    tinggiCm: '',
    gender: '',
    dokterAnak: '',
    dokterAnestesi: '',
  });

  // DPJP booking lama yang tidak ada di master aktif -> tampilkan sebagai teks manual.
  const [useManualDpjp, setUseManualDpjp] = useState(
    activeDpjpList.length === 0 ||
      (modeEdit && !activeDpjpList.some((d) => d.nama === editData.dpjp))
  );

  useEffect(() => {
    if (prefill) {
      setForm((prev) => ({
        ...prev,
        tanggal: prefill.tanggal || prev.tanggal,
        roomId: prefill.roomId || prev.roomId,
        jamMulai: prefill.jamMulai || prev.jamMulai,
        durasiJam: prefill.durasiJam || prev.durasiJam,
      }));
    }
  }, [prefill]);

  useEffect(() => {
    if (!useManualDpjp && activeDpjpList.length > 0 && !form.dpjp) {
      setForm((prev) => ({ ...prev, dpjp: activeDpjpList[0].nama }));
    }
  }, [activeDpjpList, useManualDpjp, form.dpjp]);

  const handleChange = (field, value) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      if (field === 'roomId') {
        const room = rooms.find(r => r.id === value);
        if (room && (parseStartHour(prev.jamMulai) < room.slotStart || parseStartHour(prev.jamMulai) > room.slotEnd)) next.jamMulai = formatHour(room.slotStart);
      }
      return next;
    });
  };

  // Kamar yang sedang dipilih — dipakai mewarnai panel peta slot agar
  // warnanya sama dengan dashboard & kalender.
  const kamarTerpilih = useMemo(
    () => rooms.find((r) => r.id === form.roomId),
    [rooms, form.roomId]
  );

  // Hitung jam selesai otomatis berdasarkan jamMulai + durasiJam (1 slot = 1 jam)
  const jamSelesai = useMemo(
    () => formatHour(getEndHour(form.jamMulai, form.durasiJam)),
    [form.jamMulai, form.durasiJam]
  );

  // Jadwal yang sudah ada di kamar & tanggal terpilih
  const idEdit = editData?.id;
  const existingRoomSchedules = useMemo(() => {
    return schedules
      .filter(
        (s) =>
          s.tanggal === form.tanggal &&
          s.roomId === form.roomId &&
          s.status !== 'Dibatalkan' &&
          s.id !== idEdit
      )
      .sort((a, b) => a.jamMulai.localeCompare(b.jamMulai));
  }, [schedules, form.tanggal, form.roomId, idEdit]);

  // Deteksi bentrok real-time
  const conflictSchedule = useMemo(() => {
    const startH = parseStartHour(form.jamMulai);
    const endH = getEndHour(form.jamMulai, form.durasiJam);
    return existingRoomSchedules.find((item) => {
      const iStart = parseStartHour(item.jamMulai);
      const iEnd = getEndHour(item.jamMulai, item.durasiJam);
      return startH < iEnd && endH > iStart;
    });
  }, [existingRoomSchedules, form.jamMulai, form.durasiJam]);

  // Daftar jam slot terisi untuk tampilan visual pilihan slot
  const occupiedHoursSet = useMemo(() => {
    const set = new Set();
    existingRoomSchedules.forEach((item) => {
      getOccupiedSlotHours(item).forEach((h) => set.add(h));
    });
    return set;
  }, [existingRoomSchedules]);

  // Daftar jam slot yang akan dipakai oleh form saat ini
  const selectedHoursSet = useMemo(() => {
    const set = new Set();
    const startH = parseStartHour(form.jamMulai);
    const dur = Math.max(1, Number(form.durasiJam) || 1);
    for (let i = 0; i < dur; i++) {
      set.add(startH + i);
    }
    return set;
  }, [form.jamMulai, form.durasiJam]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.noRM.trim() || !form.namaPasien.trim() || !form.tindakan.trim() || !form.dpjp.trim()) {
      return;
    }
    await onSubmitBooking({
      ...form,
      durasiJam: Number(form.durasiJam),
      noRM: form.noRM.trim(),
      namaPasien: form.namaPasien.trim(),
      usia: form.usia.trim() || '-',
      diagnosis: form.diagnosis.trim() || '-',
      tindakan: form.tindakan.trim(),
      dpjp: form.dpjp.trim(),
      catatan: form.catatan.trim(),
      beratKg: form.beratKg.trim(),
      tinggiCm: form.tinggiCm.trim(),
      dokterAnak: form.dokterAnak.trim(),
      dokterAnestesi: form.dokterAnestesi.trim(),
    });
  };

  if (!rooms.length || !units.length || !payers.length) {
    return <p className="rounded-2xl border border-ink-200 bg-white p-6 text-ink-500">Booking belum tersedia. Hubungi admin untuk menambah atau mengaktifkan kamar operasi, unit, dan penjamin melalui Pengaturan.</p>;
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      {/* Kolom Kiri: Form Pengisian Booking */}
      <div className="lg:col-span-2 bg-white rounded-2xl border border-ink-200 shadow-xs">
        {/* Judul "Formulir Booking" dihapus — mengulang judul halaman. Yang
            tersisa hanya keterangan singkat dan identitas penginput, karena
            nama itulah yang nanti tercatat permanen pada jadwalnya. */}
        <div className="px-6 py-4 border-b border-ink-200 bg-ink-50 rounded-t-2xl flex flex-wrap items-center justify-between gap-3">
          {modeEdit ? (
            <p className="text-sm text-ink-600">
              <strong className="text-maroon-800">Mode edit</strong> · kode booking{' '}
              <strong className="font-mono">{editData.id}</strong> · status {editData.status}
            </p>
          ) : (
            <p className="text-sm text-ink-500">
              1 slot = 1 jam · pilih jam mulai &amp; perkiraan durasi operasi
            </p>
          )}
          <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-white border border-ink-200 text-sm">
            <UserCheck className="w-4 h-4 text-maroon-700 shrink-0" />
            <span className="text-ink-500">{modeEdit ? 'Dicatat oleh' : 'Dicatat atas nama'}</span>
            <strong className="text-ink-900">{modeEdit ? editData.inputBy || '-' : currentUser.petugasName}</strong>
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Bagian 1: Identitas Pasien */}
          <div>
            <h3 className="text-lg font-bold text-ink-900 border-b border-ink-200 pb-3 mb-5 flex items-center gap-2.5">
              <User className="w-4 h-4" />
              1. Identitas Pasien
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-ink-600 mb-1.5">
                  No. rekam medis <span className="text-maroon-600/70">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: 00-56-12-89"
                  value={form.noRM}
                  onChange={(e) => handleChange('noRM', e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-ink-300 text-base text-ink-900 font-medium placeholder:text-ink-400 placeholder:italic placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-maroon-600"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-ink-600 mb-1.5">
                  Nama pasien <span className="text-maroon-600/70">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Tn. Budi Santoso"
                  value={form.namaPasien}
                  onChange={(e) => handleChange('namaPasien', e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-ink-300 text-base text-ink-900 font-medium placeholder:text-ink-400 placeholder:italic placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-maroon-600"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink-600 mb-1.5">
                  Usia
                </label>
                <input
                  type="text"
                  placeholder="Contoh: 45 Thn"
                  value={form.usia}
                  onChange={(e) => handleChange('usia', e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-ink-300 text-base text-ink-900 font-medium placeholder:text-ink-400 placeholder:italic placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-maroon-600"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink-600 mb-1.5">
                  Berat badan
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="Contoh: 65"
                    value={form.beratKg}
                    onChange={(e) => handleChange('beratKg', e.target.value.replace(/[^0-9.,]/g, ''))}
                    className="w-full px-4 py-3 rounded-xl border border-ink-300 text-base text-ink-900 font-medium placeholder:text-ink-400 placeholder:italic placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-maroon-600 pr-12"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-ink-500">kg</span>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-ink-600 mb-1.5">
                  Tinggi badan
                </label>
                <div className="relative">
                  <input
                    type="text"
                    inputMode="decimal"
                    placeholder="Contoh: 160"
                    value={form.tinggiCm}
                    onChange={(e) => handleChange('tinggiCm', e.target.value.replace(/[^0-9.,]/g, ''))}
                    className="w-full px-4 py-3 rounded-xl border border-ink-300 text-base text-ink-900 font-medium placeholder:text-ink-400 placeholder:italic placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-maroon-600 pr-12"
                  />
                  <span className="absolute right-4 top-1/2 -translate-y-1/2 text-sm text-ink-500">cm</span>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-ink-600 mb-1.5">
                  Jenis kelamin
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {['Pria', 'Wanita'].map((g) => (
                    <button
                      type="button"
                      key={g}
                      onClick={() => handleChange('gender', form.gender === g ? '' : g)}
                      aria-pressed={form.gender === g}
                      className={`py-3 px-3 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${
                        form.gender === g
                          ? 'bg-ink-800 text-white border-ink-800 shadow-card'
                          : 'bg-white text-ink-700 border-ink-300 hover:bg-ink-50'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-ink-600 mb-1.5">
                  Penjamin
                </label>
                <Dropdown aria-label="Penjamin"
                  value={form.penjamin}
                  onChange={(e) => handleChange('penjamin', e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-ink-300 text-base bg-white focus:outline-none focus:ring-2 focus:ring-maroon-600"
                >
                  {payers.map((penjamin) => (
                    <option key={penjamin} value={penjamin}>
                      {penjamin}
                    </option>
                  ))}
                </Dropdown>
              </div>
            </div>
          </div>

          {/* Bagian 2: Detail Klinis, DPJP & tim dokter pendamping */}
          <div>
            <h3 className="text-lg font-bold text-ink-900 border-b border-ink-200 pb-3 mb-5 flex items-center gap-2.5">
              <Stethoscope className="w-4 h-4" />
              2. Detail Klinis &amp; Tim Dokter
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-ink-600 mb-1.5">
                  Unit asal <span className="text-maroon-600/70">*</span>
                </label>
                <Dropdown aria-label="Unit asal"
                  value={form.unitAsal}
                  onChange={(e) => handleChange('unitAsal', e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-ink-300 text-base bg-white focus:outline-none focus:ring-2 focus:ring-maroon-600"
                >
                  {units.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </Dropdown>
              </div>

              <div>
                <label className="block text-sm font-medium text-ink-600 mb-1.5">
                  Prioritas <span className="text-maroon-600/70">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {['Elektif', 'Cito'].map((jenisOpt) => (
                    <button
                      type="button"
                      key={jenisOpt}
                      onClick={() => handleChange('jenis', jenisOpt)}
                      className={`py-3 px-3 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${
                        form.jenis === jenisOpt
                          ? jenisOpt === 'Cito'
                            ? 'bg-maroon-700 text-white border-maroon-700 shadow-card'
                            : 'bg-ink-800 text-white border-ink-800 shadow-card'
                          : 'bg-white text-ink-700 border-ink-300 hover:bg-ink-50'
                      }`}
                    >
                      {jenisOpt === 'Cito' ? 'CITO (Segera)' : 'Elektif (Terencana)'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-ink-600 mb-1.5">
                  Diagnosis
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Apendisitis Akut"
                  value={form.diagnosis}
                  onChange={(e) => handleChange('diagnosis', e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-ink-300 text-base text-ink-900 font-medium placeholder:text-ink-400 placeholder:italic placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-maroon-600"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-sm font-medium text-ink-600 mb-1.5">
                  Rencana tindakan <span className="text-maroon-600/70">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Apendektomi"
                  value={form.tindakan}
                  onChange={(e) => handleChange('tindakan', e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-ink-300 text-base text-ink-900 font-medium placeholder:text-ink-400 placeholder:italic placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-maroon-600"
                />
              </div>

              <div className="sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <label className="block text-sm font-medium text-ink-600">
                    Dokter penanggung jawab (DPJP) <span className="text-maroon-600/70">*</span>
                  </label>
                  <div className="flex items-center gap-3">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={onOpenMasterDpjp}
                        className="text-sm font-medium text-ink-500 hover:text-maroon-700 cursor-pointer"
                      >
                        Tambah ke master
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        const nextManual = !useManualDpjp;
                        setUseManualDpjp(nextManual);
                        if (!nextManual && activeDpjpList.length > 0) {
                          handleChange('dpjp', activeDpjpList[0].nama);
                        } else {
                          handleChange('dpjp', '');
                        }
                      }}
                      className="text-sm font-medium text-ink-500 hover:text-maroon-700 cursor-pointer"
                    >
                      {useManualDpjp ? 'Pilih dari master' : 'Ketik manual'}
                    </button>
                  </div>
                </div>

                {!useManualDpjp && activeDpjpList.length > 0 ? (
                  <Dropdown aria-label="DPJP" searchable
                    required
                    value={form.dpjp}
                    onChange={(e) => handleChange('dpjp', e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-ink-300 text-base bg-white focus:outline-none focus:ring-2 focus:ring-maroon-600"
                  >
                    <option value="">-- Pilih Nama DPJP --</option>
                    {activeDpjpList.map((doc) => (
                      <option key={doc.id} value={doc.nama}>
                        {doc.nama} ({doc.spesialisasi})
                      </option>
                    ))}
                  </Dropdown>
                ) : (
                  <input
                    type="text"
                    required
                    placeholder="Contoh: dr. Hendra Wijaya, Sp.B"
                    value={form.dpjp}
                    onChange={(e) => handleChange('dpjp', e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-ink-300 text-base text-ink-900 font-medium placeholder:text-ink-400 placeholder:italic placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-maroon-600"
                  />
                )}
              </div>

              {/* Tim dokter pendamping — ditampilkan di Display Ruang Dokter (Acara OK).
                  Boleh dikosongkan; saran nama diambil dari master DPJP. */}
              <div>
                <label className="block text-sm font-medium text-ink-600 mb-1.5">
                  Dokter anak
                </label>
                <input
                  type="text"
                  list="daftar-dokter-master"
                  placeholder="Kosongkan bila tidak ada"
                  value={form.dokterAnak}
                  onChange={(e) => handleChange('dokterAnak', e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-ink-300 text-base text-ink-900 font-medium placeholder:text-ink-400 placeholder:italic placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-maroon-600"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-ink-600 mb-1.5">
                  Dokter anestesi
                </label>
                <input
                  type="text"
                  list="daftar-dokter-master"
                  placeholder="Contoh: dr. ..., Sp.An"
                  value={form.dokterAnestesi}
                  onChange={(e) => handleChange('dokterAnestesi', e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-ink-300 text-base text-ink-900 font-medium placeholder:text-ink-400 placeholder:italic placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-maroon-600"
                />
              </div>
              <datalist id="daftar-dokter-master">
                {activeDpjpList.map((doc) => (
                  <option key={doc.id} value={doc.nama} />
                ))}
              </datalist>
            </div>
          </div>

          {/* Bagian 3: Penjadwalan Kamar Operasi & Durasi Slot (1 Slot = 1 Jam) */}
          <div>
            <h3 className="text-lg font-bold text-ink-900 border-b border-ink-200 pb-3 mb-5 flex items-center gap-2.5">
              <Clock className="w-4 h-4" />
              3. Penjadwalan &amp; Durasi
            </h3>

            {jadwalTerkunci && (
              <p className="mb-4 p-3 rounded-xl bg-gold-50 border border-gold-200 text-sm text-gold-900">
                Jadwal tidak dapat diubah karena status booking sudah <strong>{editData.status}</strong>.
                Data pasien, klinis, tim dokter, dan catatan tetap bisa diedit.
              </p>
            )}

            <fieldset disabled={jadwalTerkunci} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 disabled:opacity-60">
              <div>
                <label className="block text-sm font-medium text-ink-600 mb-1.5">
                  Tanggal <span className="text-maroon-600/70">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={form.tanggal}
                  onChange={(e) => handleChange('tanggal', e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-ink-300 text-base text-ink-900 font-medium placeholder:text-ink-400 placeholder:italic placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-maroon-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-ink-600 mb-1.5">
                  Kamar operasi <span className="text-maroon-600/70">*</span>
                </label>
                <Dropdown aria-label="Kamar operasi"
                  value={form.roomId}
                  onChange={(e) => handleChange('roomId', e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-ink-300 text-base bg-white focus:outline-none focus:ring-2 focus:ring-maroon-600"
                >
                  {rooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.shortName} — {room.specialty}
                    </option>
                  ))}
                </Dropdown>
              </div>

              <div>
                <label className="block text-sm font-medium text-ink-600 mb-1.5">
                  Jam mulai <span className="text-maroon-600/70">*</span>
                </label>
                <Dropdown aria-label="Jam mulai"
                  value={form.jamMulai}
                  onChange={(e) => handleChange('jamMulai', e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-ink-300 text-base bg-white focus:outline-none focus:ring-2 focus:ring-maroon-600"
                >
                  {slotHours.map((h) => {
                    const hourStr = formatHour(h);
                    const isBooked = occupiedHoursSet.has(h);
                    return (
                      <option key={h} value={hourStr} disabled={kamarTerpilih && (h < kamarTerpilih.slotStart || h > kamarTerpilih.slotEnd)}>
                        {hourStr} {isBooked ? '(Terisi)' : '(Kosong)'}
                      </option>
                    );
                  })}
                </Dropdown>
              </div>

              <div>
                <label className="block text-sm font-medium text-ink-600 mb-1.5">
                  Perkiraan durasi <span className="text-maroon-600/70">*</span>
                </label>
                <Dropdown aria-label="Perkiraan durasi"
                  value={form.durasiJam}
                  onChange={(e) => handleChange('durasiJam', Number(e.target.value))}
                  className="w-full px-4 py-3 rounded-xl border border-ink-300 text-base bg-white focus:outline-none focus:ring-2 focus:ring-maroon-600"
                >
                  {durationOptions.map((jam) => (
                    <option key={jam} value={jam}>
                      {jam} jam
                    </option>
                  ))}
                </Dropdown>
              </div>
            </fieldset>

            {/* Pita Informasi Slot yang Akan Dipesan */}
            <div className="mt-4 p-3.5 rounded-xl bg-ink-50 border border-ink-200 flex flex-wrap items-center justify-between gap-2 text-sm text-ink-700">
              <span className="angka text-base font-bold text-ink-900">
                {form.jamMulai} – {jamSelesai}
                <span className="ml-2 text-sm font-normal text-ink-500">
                  {form.durasiJam} jam
                </span>
              </span>
              <span className="text-ink-500">
                {kamarTerpilih?.shortName || form.roomId} · {formatDateIndo(form.tanggal)}
              </span>
            </div>

            {/* Peringatan Bentrok Jadwal Otomatis */}
            {conflictSchedule && (
              <div className="mt-4 p-4 rounded-xl bg-maroon-50 border border-maroon-300 text-maroon-800 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-maroon-600 shrink-0 mt-0.5" />
                <div className="text-sm sm:text-sm">
                  <p className="font-bold">
                    Slot Bentrok Terdeteksi di {form.roomId}!
                  </p>
                  <p className="mt-0.5">
                    Slot jam <strong>{form.jamMulai} – {jamSelesai}</strong> bertabrakan dengan jadwal{' '}
                    <strong>{conflictSchedule.namaPasien}</strong> ({conflictSchedule.tindakan}) pukul{' '}
                    <strong>
                      {conflictSchedule.jamMulai} –{' '}
                      {formatHour(getEndHour(conflictSchedule.jamMulai, conflictSchedule.durasiJam))}
                    </strong>
                    . Silakan pilih jam mulai lain atau pindah ke kamar operasi yang slotnya masih kosong.
                  </p>
                </div>
              </div>
            )}

            <div className="mt-4">
              <label className="block text-sm font-medium text-ink-600 mb-1.5">
                Catatan persiapan
              </label>
              <textarea
                rows={2}
                placeholder="Contoh: Butuh C-Arm, siapkan implan"
                value={form.catatan}
                onChange={(e) => handleChange('catatan', e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-ink-300 text-base text-ink-900 font-medium placeholder:text-ink-400 placeholder:italic placeholder:font-normal focus:outline-none focus:ring-2 focus:ring-maroon-600"
              />
            </div>
          </div>

          {/* Tombol Submit */}
          <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-ink-200">
            <button
              type="button"
              onClick={onCancel}
              className="px-5 py-2.5 rounded-xl border border-ink-300 bg-white hover:bg-ink-50 text-ink-700 text-sm font-semibold transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={Boolean(conflictSchedule)}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold text-white shadow-sm transition-all ${
                conflictSchedule
                  ? 'bg-ink-400 cursor-not-allowed'
                  : 'bg-maroon-600 hover:bg-maroon-700 cursor-pointer'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{modeEdit ? 'Simpan perubahan' : 'Simpan booking'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* Kolom Kanan: Peta Ketersediaan Slot per Jam pada Tanggal & Kamar Terpilih */}
      <div className="bg-white rounded-2xl border border-ink-200 shadow-xs p-5 space-y-4">
        <div className="flex items-start justify-between gap-3 border-b border-ink-200 pb-3.5">
          <div className="min-w-0">
            <h3 className={`text-lg font-bold ${kamarTerpilih?.accentText || 'text-ink-900'}`}>
              Peta slot {kamarTerpilih?.shortName || form.roomId}
            </h3>
            <p className="text-sm text-ink-500 mt-0.5">{formatDateIndo(form.tanggal)}</p>
          </div>
          {/* Hijau — banyaknya slot kosong itu kabar baik, bukan peringatan */}
          <span className="shrink-0 px-3 py-1 rounded-full text-sm font-bold bg-green-50 text-green-800 border border-green-200">
            {slotHours.length - occupiedHoursSet.size} kosong
          </span>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          {slotHours.map((h) => {
            const hourStr = formatHour(h);
            const isOccupied = occupiedHoursSet.has(h);
            const isSelected = selectedHoursSet.has(h);

            let btnClass =
              'border-green-200 bg-green-50 text-green-800 hover:bg-green-100';
            let statusLabel = 'Kosong';

            if (isOccupied && isSelected) {
              btnClass = 'border-maroon-700 bg-maroon-700 text-white ring-2 ring-maroon-300';
              statusLabel = 'Bentrok';
            } else if (isOccupied) {
              btnClass = 'border-ink-300 bg-ink-100 text-ink-600 cursor-not-allowed';
              statusLabel = 'Terisi';
            } else if (isSelected) {
              // Hijau pekat: pilihan ini sah. Dibedakan tegas dari Bentrok,
              // yang sebelumnya memakai maroon yang sama persis.
              btnClass = 'border-green-700 bg-green-700 text-white shadow-card';
              statusLabel = 'Dipilih';
            }

            return (
              <button
                key={h}
                type="button"
                disabled={isOccupied || jadwalTerkunci}
                onClick={() => handleChange('jamMulai', hourStr)}
                className={`py-3 px-2 rounded-xl border text-center transition-all ${
                  isOccupied ? '' : 'cursor-pointer'
                } ${btnClass}`}
              >
                <div className="text-base font-bold leading-tight">{hourStr}</div>
                <div className="text-sm opacity-90 leading-tight">{statusLabel}</div>
              </button>
            );
          })}
        </div>

        {/* Rincian Pasien yang Sudah Terjadwal di Kamar Ini */}
        <div className="pt-4 border-t border-ink-200 space-y-2.5">
          <h4 className="text-sm font-semibold text-ink-500">
            Sudah terjadwal ({existingRoomSchedules.length})
          </h4>
          {existingRoomSchedules.length === 0 ? (
            <div className="py-8 flex flex-col items-center justify-center text-center rounded-xl border border-dashed border-ink-200">
              <Calendar className="w-6 h-6 text-ink-300 mb-2" />
              <p className="text-sm font-semibold text-ink-500">Belum ada jadwal</p>
              <p className="text-sm text-ink-400 mt-0.5">Seluruh slot masih kosong</p>
            </div>
          ) : (
            existingRoomSchedules.map((item) => (
              <div
                key={item.id}
                className="bg-white rounded-xl border border-ink-200 p-3.5 shadow-card"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-baseline gap-1.5 whitespace-nowrap">
                    <span className="angka text-base font-bold text-ink-900">
                      {item.jamMulai}–{formatHour(getEndHour(item.jamMulai, item.durasiJam))}
                    </span>
                    <span className="text-sm text-ink-400">{item.durasiJam} jam</span>
                  </span>
                  {/* Hanya Cito yang diberi penanda — sama seperti dashboard */}
                  {item.jenis === 'Cito' && <JenisBadge jenis={item.jenis} />}
                </div>

                <p className="mt-2.5 text-base font-bold text-ink-900 leading-snug">
                  {item.namaPasien}
                </p>
                <p className="mt-2 text-sm font-semibold text-maroon-700 leading-snug">
                  {item.tindakan}
                </p>
                <p className="text-sm text-ink-500 truncate mt-0.5">{item.dpjp}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
