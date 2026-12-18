// Formulir pemesanan slot operasi (PRD 4.6).
import { useState, useEffect, useMemo } from 'react';
import {
  Clock,
  PlusCircle,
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

export default function BookingFormView({
  schedules,
  currentUser,
  activeDpjpList,
  isAdmin,
  onOpenMasterDpjp,
  prefill,
  onSubmitBooking,
  onCancel,
}) {
  const { rooms, units, payers, slotHours, durationOptions } = useReferensi();
  const defaultUnit = units.includes(currentUser.unitAsal)
    ? currentUser.unitAsal
    : units[0];

  const defaultDpjpName = activeDpjpList[0]?.nama || '';

  const [form, setForm] = useState({
    tanggal: prefill?.tanggal || getLocalTodayString(0),
    roomId: prefill?.roomId || 'OK-1',
    jamMulai: prefill?.jamMulai || '08:00',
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
  });

  const [useManualDpjp, setUseManualDpjp] = useState(activeDpjpList.length === 0);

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
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  // Hitung jam selesai otomatis berdasarkan jamMulai + durasiJam (1 slot = 1 jam)
  const jamSelesai = useMemo(
    () => formatHour(getEndHour(form.jamMulai, form.durasiJam)),
    [form.jamMulai, form.durasiJam]
  );

  // Jadwal yang sudah ada di kamar & tanggal terpilih
  const existingRoomSchedules = useMemo(() => {
    return schedules
      .filter(
        (s) =>
          s.tanggal === form.tanggal &&
          s.roomId === form.roomId &&
          s.status !== 'Dibatalkan'
      )
      .sort((a, b) => a.jamMulai.localeCompare(b.jamMulai));
  }, [schedules, form.tanggal, form.roomId]);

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
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
      {/* Kolom Kiri: Form Pengisian Booking */}
      <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="bg-teal-900 text-white px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold flex items-center gap-2">
              <PlusCircle className="w-5 h-5 text-teal-300" />
              Formulir Booking Kamar Operasi
            </h2>
            <p className="text-xs text-teal-200 mt-0.5">
              1 Slot = 1 Jam • Pilih jam mulai &amp; perkiraan durasi jam operasi
            </p>
          </div>
          <div className="bg-teal-950/60 border border-teal-400/30 px-3 py-1.5 rounded-xl text-xs">
            <span className="text-teal-200">Penginput: </span>
            <strong className="text-white">{currentUser.petugasName}</strong>
            <span className="text-teal-300"> ({currentUser.email})</span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {/* Bagian 1: Identitas Pasien */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-teal-700 border-b border-slate-200 pb-2 mb-4 flex items-center gap-1.5">
              <User className="w-4 h-4" />
              1. Identitas Pasien
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  No. Rekam Medis (RM) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: 00-56-12-89"
                  value={form.noRM}
                  onChange={(e) => handleChange('noRM', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap Pasien <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Tn. Budi Santoso / Ny. Sari"
                  value={form.namaPasien}
                  onChange={(e) => handleChange('namaPasien', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Usia Pasien
                </label>
                <input
                  type="text"
                  placeholder="Contoh: 45 Thn"
                  value={form.usia}
                  onChange={(e) => handleChange('usia', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Penjamin / Pembiayaan
                </label>
                <select
                  value={form.penjamin}
                  onChange={(e) => handleChange('penjamin', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {payers.map((penjamin) => (
                    <option key={penjamin} value={penjamin}>
                      {penjamin}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Bagian 2: Detail Klinis & DPJP (Tanpa Anestesi) */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-teal-700 border-b border-slate-200 pb-2 mb-4 flex items-center gap-1.5">
              <Stethoscope className="w-4 h-4" />
              2. Detail Klinis &amp; DPJP
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Unit Asal <span className="text-rose-500">*</span>
                </label>
                <select
                  value={form.unitAsal}
                  onChange={(e) => handleChange('unitAsal', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {units.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Sifat / Prioritas Operasi <span className="text-rose-500">*</span>
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  {['Elektif', 'Cito'].map((jenisOpt) => (
                    <button
                      type="button"
                      key={jenisOpt}
                      onClick={() => handleChange('jenis', jenisOpt)}
                      className={`py-2.5 px-3 rounded-xl text-sm font-semibold border transition-all cursor-pointer ${
                        form.jenis === jenisOpt
                          ? jenisOpt === 'Cito'
                            ? 'bg-rose-600 text-white border-rose-600 shadow-xs'
                            : 'bg-teal-600 text-white border-teal-600 shadow-xs'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {jenisOpt === 'Cito' ? 'CITO (Segera)' : 'Elektif (Terencana)'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Diagnosis Pre-Operasi
                </label>
                <input
                  type="text"
                  placeholder="Contoh: Apendisitis Akut / Fraktur Radius Dextra"
                  value={form.diagnosis}
                  onChange={(e) => handleChange('diagnosis', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Rencana Tindakan / Prosedur Operasi <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Apendektomi / ORIF Plate & Screw"
                  value={form.tindakan}
                  onChange={(e) => handleChange('tindakan', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div className="sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    Dokter Penanggung Jawab Pelayanan (DPJP) <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex items-center gap-3">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={onOpenMasterDpjp}
                        className="text-[11px] font-bold text-amber-700 hover:text-amber-800 underline cursor-pointer"
                      >
                        + Tambah Master DPJP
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
                      className="text-[11px] font-semibold text-teal-700 hover:text-teal-800 cursor-pointer"
                    >
                      {useManualDpjp ? 'Pilih dari Master DPJP' : 'Ketik Nama DPJP Manual'}
                    </button>
                  </div>
                </div>

                {!useManualDpjp && activeDpjpList.length > 0 ? (
                  <select
                    required
                    value={form.dpjp}
                    onChange={(e) => handleChange('dpjp', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="">-- Pilih Nama DPJP --</option>
                    {activeDpjpList.map((doc) => (
                      <option key={doc.id} value={doc.nama}>
                        {doc.nama} ({doc.spesialisasi})
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    placeholder="Contoh: dr. Hendra Wijaya, Sp.B"
                    value={form.dpjp}
                    onChange={(e) => handleChange('dpjp', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Bagian 3: Penjadwalan Kamar Operasi & Durasi Slot (1 Slot = 1 Jam) */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-teal-700 border-b border-slate-200 pb-2 mb-4 flex items-center gap-1.5">
              <Clock className="w-4 h-4" />
              3. Penjadwalan Kamar &amp; Durasi Slot Operasi (1 Slot = 1 Jam)
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Tanggal Operasi <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  required
                  value={form.tanggal}
                  onChange={(e) => handleChange('tanggal', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Pilih Kamar Operasi <span className="text-rose-500">*</span>
                </label>
                <select
                  value={form.roomId}
                  onChange={(e) => handleChange('roomId', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {rooms.map((room) => (
                    <option key={room.id} value={room.id}>
                      {room.shortName} — {room.specialty}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Jam Mulai (Slot Awal) <span className="text-rose-500">*</span>
                </label>
                <select
                  value={form.jamMulai}
                  onChange={(e) => handleChange('jamMulai', e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-semibold focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {slotHours.map((h) => {
                    const hourStr = formatHour(h);
                    const isBooked = occupiedHoursSet.has(h);
                    return (
                      <option key={h} value={hourStr}>
                        {hourStr} {isBooked ? '(Terisi)' : '(Kosong)'}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Perkiraan Durasi Operasi <span className="text-rose-500">*</span>
                </label>
                <select
                  value={form.durasiJam}
                  onChange={(e) => handleChange('durasiJam', Number(e.target.value))}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white font-bold text-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-500"
                >
                  {durationOptions.map((jam) => (
                    <option key={jam} value={jam}>
                      {jam} Jam ({jam} Slot)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Pita Informasi Slot yang Akan Dipesan */}
            <div className="mt-3 p-3 rounded-xl bg-teal-50 border border-teal-200 flex flex-wrap items-center justify-between gap-2 text-xs text-teal-900">
              <span>
                Rentang Waktu Terpilih:{' '}
                <strong>
                  {form.jamMulai} s/d {jamSelesai}
                </strong>{' '}
                (Menggunakan <strong>{form.durasiJam} slot</strong> berturut-turut)
              </span>
              <span className="font-semibold">
                Kamar: {form.roomId} • Tanggal: {formatDateIndo(form.tanggal)}
              </span>
            </div>

            {/* Peringatan Bentrok Jadwal Otomatis */}
            {conflictSchedule && (
              <div className="mt-4 p-4 rounded-xl bg-rose-50 border border-rose-300 text-rose-800 flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <div className="text-xs sm:text-sm">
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Catatan Khusus / Persiapan Alat &amp; Pre-Op
              </label>
              <textarea
                rows={2}
                placeholder="Contoh: Butuh C-Arm, siapkan implan, PRC 2 kantong, dll."
                value={form.catatan}
                onChange={(e) => handleChange('catatan', e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          {/* Tombol Submit */}
          <div className="flex flex-wrap items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onCancel}
              className="px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={Boolean(conflictSchedule)}
              className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-bold text-white shadow-sm transition-all ${
                conflictSchedule
                  ? 'bg-slate-400 cursor-not-allowed'
                  : 'bg-teal-600 hover:bg-teal-700 cursor-pointer'
              }`}
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Simpan Booking ({form.durasiJam} Slot)</span>
            </button>
          </div>
        </form>
      </div>

      {/* Kolom Kanan: Peta Ketersediaan Slot per Jam pada Tanggal & Kamar Terpilih */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div>
            <h3 className="font-bold text-sm text-slate-900">
              Peta Slot {form.roomId} (1 Slot = 1 Jam)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">{formatDateIndo(form.tanggal)}</p>
          </div>
          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-teal-50 text-teal-700">
            {slotHours.length - occupiedHoursSet.size} Slot Kosong
          </span>
        </div>

        <p className="text-[11px] text-slate-500">
          Klik salah satu slot kosong di bawah untuk menjadikannya <strong>Jam Mulai</strong>:
        </p>

        <div className="grid grid-cols-3 gap-2">
          {slotHours.map((h) => {
            const hourStr = formatHour(h);
            const isOccupied = occupiedHoursSet.has(h);
            const isSelected = selectedHoursSet.has(h);

            let btnClass =
              'border-emerald-200 bg-emerald-50 text-emerald-800 hover:bg-emerald-100';
            let statusLabel = 'Kosong';

            if (isOccupied && isSelected) {
              btnClass = 'border-rose-500 bg-rose-600 text-white ring-2 ring-rose-200';
              statusLabel = 'Bentrok!';
            } else if (isOccupied) {
              btnClass = 'border-slate-200 bg-slate-200/80 text-slate-500 cursor-not-allowed';
              statusLabel = 'Terisi';
            } else if (isSelected) {
              btnClass = 'border-teal-600 bg-teal-600 text-white shadow-xs';
              statusLabel = 'Dipilih';
            }

            return (
              <button
                key={h}
                type="button"
                disabled={isOccupied}
                onClick={() => handleChange('jamMulai', hourStr)}
                className={`p-2 rounded-xl border text-center transition-all ${
                  isOccupied ? '' : 'cursor-pointer'
                } ${btnClass}`}
              >
                <div className="text-xs font-bold">{hourStr}</div>
                <div className="text-[10px] opacity-90">{statusLabel}</div>
              </button>
            );
          })}
        </div>

        {/* Rincian Pasien yang Sudah Terjadwal di Kamar Ini */}
        <div className="pt-3 border-t border-slate-200 space-y-2">
          <h4 className="text-xs font-bold text-slate-700">
            Jadwal Terisi di {form.roomId} ({existingRoomSchedules.length}):
          </h4>
          {existingRoomSchedules.length === 0 ? (
            <p className="text-xs text-slate-400 italic">
              Belum ada tindakan terjadwal pada tanggal ini.
            </p>
          ) : (
            existingRoomSchedules.map((item) => (
              <div
                key={item.id}
                className="p-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs"
              >
                <div className="flex items-center justify-between font-bold text-slate-800">
                  <span>
                    {item.jamMulai} – {formatHour(getEndHour(item.jamMulai, item.durasiJam))} ({item.durasiJam} jam)
                  </span>
                  <JenisBadge jenis={item.jenis} />
                </div>
                <p className="font-semibold text-slate-900 mt-1">{item.namaPasien}</p>
                <p className="text-teal-700">{item.tindakan}</p>
                <p className="text-slate-500 mt-0.5">
                  DPJP: {item.dpjp} • Input: {item.inputBy || '-'}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
