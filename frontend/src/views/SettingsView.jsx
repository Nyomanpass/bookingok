import { useEffect, useState } from 'react';
import { Plus, Pencil, Power, Trash2, Search } from 'lucide-react';
import { api, pesanGalat } from '../lib/api.js';

const MASTER = { units: 'Unit', specialties: 'Spesialisasi', payers: 'Penjamin', 'operating-rooms': 'Kamar operasi' };
const JENIS_UNIT = { poli: 'Poliklinik', igd: 'IGD', ranap: 'Rawat inap', icu: 'ICU / HCU', ok: 'Kamar operasi' };
const WARNA = { green: 'Hijau', blue: 'Biru', plum: 'Ungu', gold: 'Emas', maroon: 'Marun', ink: 'Abu-abu', teal: 'Hijau (lama)', indigo: 'Marun (lama)', amber: 'Emas (lama)', slate: 'Abu-abu (lama)' };
const INPUT = 'w-full rounded-xl border border-ink-200 bg-white px-3 py-2.5 text-sm disabled:bg-ink-100';
const BUTTON = 'rounded-xl border border-ink-200 px-4 py-2 text-sm font-bold hover:bg-ink-50 disabled:opacity-50';
const kosong = () => ({ name: '', sortOrder: 0, kind: 'poli', id: '', shortName: '', specialty: '', colorToken: 'green', slotStart: 7, slotEnd: 21 });

export default function SettingsView({ onChanged }) {
  const [jenis, setJenis] = useState('units');
  return <div className="space-y-5">
    <p className="text-sm text-ink-500">Kelola data master untuk formulir dan jadwal operasi. Data nonaktif tidak tersedia untuk pilihan baru.</p>
    <div className="flex flex-wrap gap-2" aria-label="Jenis data master">
      {Object.entries(MASTER).map(([key, label]) => <button key={key} type="button" aria-pressed={jenis === key} onClick={() => setJenis(key)} className={`${BUTTON} ${jenis === key ? 'bg-maroon-700 text-white hover:bg-maroon-800' : 'bg-white'}`}>{label}</button>)}
    </div>
    <MasterPanel key={jenis} jenis={jenis} onChanged={onChanged} />
  </div>;
}

function MasterPanel({ jenis, onChanged }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('semua');
  const [form, setForm] = useState(null);
  const [editing, setEditing] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [reload, setReload] = useState(0);
  const room = jenis === 'operating-rooms';
  const label = MASTER[jenis];

  useEffect(() => {
    let aktif = true;
    api.master(jenis).then(data => { if (aktif) setRows(data); })
      .catch(err => { if (aktif) setError(pesanGalat(err)); })
      .finally(() => { if (aktif) setLoading(false); });
    return () => { aktif = false; };
  }, [jenis, reload]);

  async function mutate(action, message) {
    if (busy) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await action();
      setForm(null); setConfirm(null);
      setNotice(message);
      try {
        const data = await api.master(jenis);
        setRows(data);
        await onChanged();
      } catch (err) {
        setError(`Perubahan tersimpan, tetapi penyegaran data gagal: ${pesanGalat(err)}. Muat ulang halaman untuk memperbarui semua pilihan.`);
      }
    } catch (err) { setError(pesanGalat(err)); }
    finally { setBusy(false); }
  }

  function save(e) {
    e.preventDefault();
    const data = { ...form, sortOrder: Number(form.sortOrder), slotStart: Number(form.slotStart), slotEnd: Number(form.slotEnd) };
    mutate(() => editing === null ? api.buatMaster(jenis, data) : api.ubahMaster(jenis, editing, data), `${label} berhasil disimpan.`);
  }
  const field = (name, title, props = {}) => <label className="block text-sm font-semibold text-ink-700">{title}<input className={`${INPUT} mt-1.5`} required {...props} value={form[name]} onChange={e => setForm({ ...form, [name]: e.target.value })} /></label>;
  const select = (name, title, options) => <label className="block text-sm font-semibold text-ink-700">{title}<select className={`${INPUT} mt-1.5`} value={form[name]} onChange={e => setForm({ ...form, [name]: e.target.value })}>{Object.entries(options).map(([value, text]) => <option key={value} value={value}>{text}</option>)}</select></label>;
  const visible = rows.filter(row => `${row.name} ${room ? row.id : ''}`.toLowerCase().includes(query.toLowerCase()) && (status === 'semua' || row.active === (status === 'aktif')));

  return <section className="rounded-2xl border border-ink-200 bg-white p-4 sm:p-6 space-y-5" aria-label={`Master ${label}`}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-xl font-extrabold text-ink-900">Master {label}</h2><p className="text-sm text-ink-500">{rows.length} data · {rows.filter(r => r.active).length} aktif</p></div>
      <button type="button" disabled={busy || loading} className={`${BUTTON} flex items-center gap-2 bg-maroon-700 text-white hover:bg-maroon-800`} onClick={() => { setEditing(null); setForm(kosong()); setConfirm(null); setError(''); setNotice(''); }}><Plus size={18} />Tambah {label}</button>
    </div>
    {error && <div role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}<button type="button" disabled={busy} className="ml-3 underline" onClick={() => { setLoading(true); setError(''); setReload(v => v + 1); }}>Muat ulang daftar</button></div>}
    {notice && <p role="status" className="rounded-xl bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
    {form && <form onSubmit={save} className="rounded-xl border border-ink-200 bg-ink-50 p-4 space-y-4">
      <h3 className="font-bold">{editing === null ? 'Tambah' : 'Edit'} {label}</h3>
      <fieldset disabled={busy} className="grid sm:grid-cols-2 gap-4">
        {room && field('id', 'Kode kamar', { disabled: editing !== null, maxLength: 40, pattern: '[A-Za-z0-9_-]+', placeholder: 'OK-5' })}
        {field('name', 'Nama', { maxLength: 200 })}
        {jenis === 'units' && select('kind', 'Jenis unit', JENIS_UNIT)}
        {room && <>{field('shortName', 'Nama singkat', { maxLength: 50 })}{field('specialty', 'Layanan / spesialisasi kamar', { maxLength: 200 })}{select('colorToken', 'Warna kamar', WARNA)}{field('slotStart', 'Jam buka (7–20)', { type: 'number', min: 7, max: 20 })}{field('slotEnd', 'Jam mulai terakhir (8–21)', { type: 'number', min: Number(form.slotStart) + 1, max: 21 })}</>}
        {field('sortOrder', 'Urutan tampil', { type: 'number', min: 0, max: 32767 })}
      </fieldset>
      <div className="flex gap-2"><button disabled={busy} className={`${BUTTON} bg-maroon-700 text-white hover:bg-maroon-800`} type="submit">{busy ? 'Menyimpan…' : 'Simpan'}</button><button disabled={busy} className={BUTTON} type="button" onClick={() => setForm(null)}>Batal</button></div>
    </form>}
    {confirm && <div role="alert" className="rounded-xl border border-gold-200 bg-gold-50 p-4 space-y-3">
      <p className="text-sm">{confirm.action === 'delete' ? `Hapus "${confirm.row.name}"? Data yang masih digunakan tidak dapat dihapus. Anda dapat menonaktifkannya.` : `${confirm.row.active ? 'Nonaktifkan' : 'Aktifkan'} "${confirm.row.name}"?`}</p>
      <div className="flex gap-2"><button disabled={busy} type="button" className={BUTTON} onClick={() => mutate(() => confirm.action === 'delete' ? api.hapusMaster(jenis, confirm.row.id) : api.toggleMaster(jenis, confirm.row.id), confirm.action === 'delete' ? 'Data berhasil dihapus.' : 'Status data berhasil diperbarui.')}>{busy ? 'Memproses…' : 'Ya, lanjutkan'}</button><button disabled={busy} type="button" className={BUTTON} onClick={() => setConfirm(null)}>Batal</button></div>
    </div>}
    <div className="flex flex-wrap gap-3">
      <label className="flex items-center gap-2 flex-1 min-w-48"><Search size={18} className="text-ink-400" /><input aria-label={`Cari ${label}`} className={INPUT} placeholder={`Cari ${label.toLowerCase()}…`} value={query} onChange={e => setQuery(e.target.value)} /></label>
      <select aria-label="Filter status" className={`${INPUT} sm:w-auto`} value={status} onChange={e => setStatus(e.target.value)}><option value="semua">Semua status</option><option value="aktif">Aktif</option><option value="nonaktif">Nonaktif</option></select>
    </div>
    {loading ? <p role="status" className="py-8 text-center text-ink-500">Memuat data…</p> : <div className="overflow-x-auto"><table className="w-full text-sm text-left">
      <thead className="bg-ink-50 text-ink-500"><tr><th className="p-3">Nama</th><th className="p-3">Urutan</th><th className="p-3">Status</th><th className="p-3 text-right">Tindakan</th></tr></thead>
      <tbody>{visible.map(row => <tr key={row.id} className="border-t border-ink-100">
        <td className="p-3"><p className="font-bold text-ink-900">{row.name}</p>{jenis === 'units' && <p className="text-ink-500">{JENIS_UNIT[row.kind]}</p>}{room && <p className="text-ink-500">{row.id} · {row.shortName} · {row.specialty}<br />Jam mulai {row.slotStart}:00–{row.slotEnd}:00</p>}</td>
        <td className="p-3">{row.sortOrder}</td><td className="p-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${row.active ? 'bg-green-100 text-green-800' : 'bg-ink-100 text-ink-500'}`}>{row.active ? 'Aktif' : 'Nonaktif'}</span></td>
        <td className="p-3"><div className="flex justify-end gap-2">
          <button type="button" disabled={busy} title="Edit" aria-label={`Edit ${row.name}`} className={BUTTON} onClick={() => { setEditing(row.id); setForm({ ...kosong(), ...row }); setConfirm(null); setError(''); setNotice(''); }}><Pencil size={16} /></button>
          <button type="button" disabled={busy} title={row.active ? 'Nonaktifkan' : 'Aktifkan'} aria-label={`${row.active ? 'Nonaktifkan' : 'Aktifkan'} ${row.name}`} className={BUTTON} onClick={() => { setConfirm({ action: 'toggle', row }); setForm(null); }}><Power size={16} /></button>
          <button type="button" disabled={busy} title="Hapus" aria-label={`Hapus ${row.name}`} className={`${BUTTON} text-red-700`} onClick={() => { setConfirm({ action: 'delete', row }); setForm(null); }}><Trash2 size={16} /></button>
        </div></td>
      </tr>)}</tbody>
    </table>{visible.length === 0 && <p className="py-10 text-center text-ink-500">{rows.length ? 'Tidak ada data yang cocok dengan pencarian.' : `Belum ada data ${label.toLowerCase()}.`}</p>}</div>}
  </section>;
}
