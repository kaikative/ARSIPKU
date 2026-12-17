/** Memformat bilangan bulat dengan pemisah ribuan titik (`.`) khas akunting Indonesia. */
export function formatNumberDots(value: number | string | null | undefined): string {
  if (value === null || value === undefined || value === "") return "";
  const digits =
    typeof value === "number"
      ? Number.isFinite(value)
        ? String(Math.max(0, Math.round(value)))
        : ""
      : String(value).replace(/\D+/g, "");
  if (!digits) return "";
  const stripped = digits.replace(/^0+(?=\d)/, "");
  return stripped.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/** Memformat nilai rupiah ke tampilan akunting `Rp. 100.000`. */
export function formatRupiah(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  const sign = safe < 0 ? "-" : "";
  return `${sign}Rp. ${Math.abs(safe).toLocaleString("id-ID")}`;
}

/** Mengurai string input angka/uang berformat menjadi integer murni tanpa simbol/pemisah. */
export function parseFormattedInt(raw: string): number | null {
  const digits = raw.replace(/\D+/g, "");
  if (!digits) return null;
  const parsed = Number(digits);
  return Number.isFinite(parsed) ? parsed : null;
}
