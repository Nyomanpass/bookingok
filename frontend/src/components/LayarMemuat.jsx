// Layar tunggu saat sesi diperiksa atau data ditarik dari server.
import BrosHospitalLogo from './BrosHospitalLogo.jsx';

export default function LayarMemuat({ pesan }) {
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-100 via-teal-50/60 to-amber-50/40 flex items-center justify-center p-4">
      <div className="flex flex-col items-center gap-4 text-center">
        <div className="bg-white px-4 py-3 rounded-2xl shadow-sm border border-teal-200/60">
          <BrosHospitalLogo size="md" />
        </div>
        <div className="flex items-center gap-2.5 text-slate-600">
          <span className="w-4 h-4 rounded-full border-2 border-teal-600 border-t-transparent animate-spin" />
          <span className="text-sm font-medium">{pesan}</span>
        </div>
      </div>
    </div>
  );
}
