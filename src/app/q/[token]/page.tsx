"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { BinderIcon } from "@/components/Icons";
import { QuickVehicleLogForm } from "@/components/QuickVehicleLogForm";
import {
  VEHICLE_SERVICE_CATEGORY_LABELS,
  type VehicleCostSummary,
  type VehicleMaintenanceAlert,
} from "@/lib/vehicles/logbook";
import type { Asset, VehicleFuelLog, VehicleServiceLog } from "@/lib/types";

interface QrPayload {
  asset: Asset;
  summary: VehicleCostSummary;
  alerts: VehicleMaintenanceAlert[];
  recentServices: VehicleServiceLog[];
  recentFuel: Array<VehicleFuelLog & { kmPerLiter: number | null }>;
}

export default function VehicleQuickLogPage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const [data, setData] = useState<QrPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFoundError, setNotFoundError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  const loadVehicle = useCallback(async () => {
    setLoading(true);
    setNotFoundError("");
    try {
      const res = await fetch(`/api/vehicles/qr/${params.token}`, {
        cache: "no-store",
      });
      if (res.status === 401) {
        const nextPath = encodeURIComponent(`/q/${params.token}`);
        router.replace(`/login?next=${nextPath}`);
        return;
      }
      const body = await res.json();
      if (!res.ok) {
        setNotFoundError(
          body.error || "Stiker QR tidak ditemukan atau sudah di-reset oleh Admin Keluarga."
        );
        return;
      }
      setData(body as QrPayload);
    } catch {
      setNotFoundError("Gagal memuat data kendaraan dari stiker QR.");
    } finally {
      setLoading(false);
    }
  }, [params.token, router]);

  useEffect(() => {
    loadVehicle();
  }, [loadVehicle]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-6">
        <p className="text-sm text-[#4B5563]">Membuka Catat Cepat ARSIPKU...</p>
      </div>
    );
  }

  if (notFoundError || !data) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white rounded-xl border border-[#E5E0D8] p-6 space-y-4">
          <h1 className="text-base font-bold text-[#B91C1C]">Stiker QR Tidak Berlaku</h1>
          <p className="text-sm text-[#4B5563]">
            {notFoundError || "Stiker QR tidak ditemukan atau sudah di-reset oleh Admin Keluarga."}
          </p>
          <Link
            href="/aset"
            className="min-h-[44px] inline-flex items-center px-4 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold"
          >
            Buka Daftar Aset Keluarga
          </Link>
        </div>
      </div>
    );
  }

  const urgentAlerts = data.alerts.filter((a) => a.isUrgent);

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#1F2937] pb-10">
      <header className="bg-[#1E3A5F] text-white px-4 py-3.5">
        <div className="max-w-xl mx-auto flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <BinderIcon className="w-5 h-5 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs opacity-80">ARSIPKU | Catat Cepat</div>
              <h1 className="text-base font-bold truncate">{data.asset.name}</h1>
            </div>
          </div>
          <Link
            href={`/aset/${data.asset.id}`}
            className="min-h-[44px] inline-flex items-center px-3 rounded-lg bg-white/15 text-white text-xs font-semibold shrink-0"
          >
            Detail Lengkap
          </Link>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 py-5 space-y-5">
        {/* Ringkasan Kondisi Terakhir */}
        <div className="p-4 bg-white rounded-xl border border-[#E5E0D8] flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs text-[#4B5563]">Nomor Polisi</div>
            <div className="text-sm font-bold font-mono-code text-[#1F2937]">
              {data.asset.plateNumber || "Tanpa Plat Nomor"}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-[#4B5563]">Odometer Terakhir</div>
            <div className="text-sm font-bold font-mono-code text-[#1E3A5F]">
              {data.summary.latestOdometerKm != null
                ? `${data.summary.latestOdometerKm.toLocaleString("id-ID")} km`
                : "Belum dicatat"}
            </div>
          </div>
        </div>

        {urgentAlerts.length > 0 && (
          <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-xs text-[#92400E] space-y-1">
            <div className="font-bold">Pengingat Jadwal Perawatan:</div>
            {urgentAlerts.map((a) => (
              <div key={a.serviceLogId} className="font-mono-code">
                {a.categoryLabel}: Target {a.nextServiceDate || "-"} |{" "}
                {a.nextServiceKm != null ? `${a.nextServiceKm.toLocaleString("id-ID")} km` : "-"}
              </div>
            ))}
          </div>
        )}

        {successMsg && (
          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">{successMsg}</span>
            <Link href={`/aset/${data.asset.id}`} className="font-bold underline">
              Lihat Riwayat & Dokumen Lengkap
            </Link>
          </div>
        )}

        <QuickVehicleLogForm
          assetId={data.asset.id}
          initialPreset="oil_change"
          showPresetBar={true}
          onSuccess={async (msg) => {
            setSuccessMsg(msg);
            await loadVehicle();
          }}
        />

        {/* Riwayat Terakhir (Ringkas) */}
        <section className="p-4 bg-white rounded-xl border border-[#E5E0D8] space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold text-[#1F2937]">Catatan Terakhir Kendaraan</h2>
            <Link href={`/aset/${data.asset.id}`} className="text-xs font-semibold text-[#1E3A5F] hover:underline">
              Lihat Semua
            </Link>
          </div>
          {data.recentServices.length === 0 && data.recentFuel.length === 0 ? (
            <p className="text-xs text-[#4B5563]">Belum ada riwayat perawatan maupun BBM.</p>
          ) : (
            <ul className="divide-y divide-[#E5E0D8] text-xs">
              {data.recentServices.map((s) => (
                <li key={s.id} className="py-2 flex justify-between gap-2">
                  <div>
                    <span className="font-semibold">
                      {VEHICLE_SERVICE_CATEGORY_LABELS[s.category]}
                    </span>{" "}
                    di {s.workshopName}
                    <div className="font-mono-code text-[#4B5563]">
                      {s.serviceDate}
                      {s.odometerKm != null ? ` • ${s.odometerKm.toLocaleString("id-ID")} km` : ""}
                    </div>
                  </div>
                  <div className="font-mono-code font-bold">
                    Rp {s.totalCost.toLocaleString("id-ID")}
                  </div>
                </li>
              ))}
              {data.recentFuel.map((f) => (
                <li key={f.id} className="py-2 flex justify-between gap-2">
                  <div>
                    <span className="font-semibold">BBM {f.fuelType}</span> di {f.stationName}
                    <div className="font-mono-code text-[#4B5563]">
                      {f.fuelDate}
                      {f.kmPerLiter != null ? ` • ${f.kmPerLiter} km/L` : ""}
                    </div>
                  </div>
                  <div className="font-mono-code font-bold">
                    Rp {f.totalCost.toLocaleString("id-ID")}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </main>
    </div>
  );
}
