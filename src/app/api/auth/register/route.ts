import { jsonError } from "@/lib/http";

/** Pendaftaran mandiri publik dinonaktifkan sepenuhnya (invite-only). */
export async function POST() {
  return jsonError(
    "Pendaftaran publik dinonaktifkan. ARSIPKU bersifat invite-only melalui undangan Admin Keluarga.",
    403
  );
}
