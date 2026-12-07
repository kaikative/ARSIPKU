import Link from "next/link";

export default function NotFoundPage() {
  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1F2937] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white rounded-xl border border-[#E5E0D8] p-6 text-center space-y-4">
        <h1 className="text-lg font-bold text-[#1E3A5F]">Halaman Tidak Ditemukan</h1>
        <p className="text-sm text-[#4B5563]">
          Halaman yang Anda buka tidak tersedia atau sudah dipindahkan.
        </p>
        <Link
          href="/"
          className="min-h-[44px] inline-flex items-center px-5 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold"
        >
          Kembali ke Ringkasan
        </Link>
      </div>
    </div>
  );
}
