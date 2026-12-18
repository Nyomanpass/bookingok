// Layar tunggu saat sesi diperiksa atau data ditarik dari server.
import BrosHospitalLogo from './BrosHospitalLogo.jsx';

export default function LayarMemuat({ pesan }) {
  return (
    <div className="min-h-screen bg-ink-950 flex items-center justify-center p-5 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 -right-32 w-[34rem] h-[34rem] rounded-full bg-green-700/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-48 -left-28 w-[32rem] h-[32rem] rounded-full bg-maroon-700/20 blur-3xl"
      />

      <div className="relative flex flex-col items-center gap-6 text-center">
        <div className="bg-white rounded-2xl px-5 py-4 shadow-modal">
          <BrosHospitalLogo size="md" />
        </div>
        <div className="flex items-center gap-3">
          <span className="w-5 h-5 rounded-full border-2 border-gold-400 border-t-transparent animate-spin" />
          <span className="text-base font-semibold text-ink-200">{pesan}</span>
        </div>
      </div>
    </div>
  );
}
