"use client";

import React from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  CalendarDaysIcon,
  DropletsIcon,
  FuelIcon,
  TrendingUpIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import { Progress } from "@/components/ui/progress";
import type { VehicleFuelAnalytics } from "@/lib/vehicles/logbook";

const monthlyFuelChartConfig = {
  cost: {
    label: "Biaya BBM",
    theme: {
      light: "oklch(0.646 0.222 41.116)",
      dark: "oklch(0.75 0.18 41.116)",
    },
  },
} satisfies ChartConfig;

function formatCompactRupiah(value: number): string {
  if (value >= 1_000_000) {
    return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, "")}jt`;
  }
  if (value >= 1_000) {
    return `${Math.round(value / 1_000)}rb`;
  }
  return String(value);
}

function formatRupiah(amount: number): string {
  return `Rp ${amount.toLocaleString("id-ID")}`;
}

export function VehicleFuelAnalyticsCard({
  analytics,
  vehicleName,
}: {
  analytics: VehicleFuelAnalytics;
  vehicleName: string;
}) {
  return (
    <div className="space-y-4">
      {/* 4 KPI Pengeluaran BBM Kendaraan */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              BBM Bulan Ini
            </CardTitle>
            <FuelIcon className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-semibold tabular-nums">
              {formatRupiah(analytics.monthFuelCost)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground truncate">
              Khusus {vehicleName}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              BBM Tahun Ini
            </CardTitle>
            <CalendarDaysIcon className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-semibold tabular-nums">
              {formatRupiah(analytics.yearFuelCost)}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Akumulasi tahun berjalan
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Total Biaya BBM
            </CardTitle>
            <DropletsIcon className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-semibold tabular-nums">
              {formatRupiah(analytics.allTimeFuelCost)}
            </div>
            <p className="mt-1 text-xs tabular-nums text-muted-foreground">
              {analytics.totalFills} kali isi &middot;{" "}
              {analytics.totalLiters.toLocaleString("id-ID")} L
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Rata-rata per Isi
            </CardTitle>
            <TrendingUpIcon className="size-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-xl font-semibold tabular-nums">
              {formatRupiah(analytics.averageCostPerFill)}
            </div>
            <p className="mt-1 text-xs tabular-nums text-muted-foreground">
              {analytics.costPerKm != null
                ? `≈ Rp ${analytics.costPerKm.toLocaleString("id-ID")}/km`
                : analytics.averagePricePerLiter != null
                  ? `Rata-rata Rp ${analytics.averagePricePerLiter.toLocaleString("id-ID")}/L`
                  : "Belum ada data liter"}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Grafik 6 Bulan + Breakdown per Jenis BBM */}
      {analytics.totalFills > 0 && (
        <div className="grid grid-cols-12 gap-4">
          <Card className="col-span-12 lg:col-span-7">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">
                Pengeluaran BBM 6 Bulan Terakhir
              </CardTitle>
              <CardDescription className="text-xs">
                Total rupiah pengisian bensin per bulan untuk {vehicleName}
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ChartContainer config={monthlyFuelChartConfig} className="h-[200px] w-full">
                <BarChart
                  data={analytics.monthlyFuelSpend}
                  margin={{ top: 8, right: 8, left: -6, bottom: 0 }}
                >
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="label"
                    tickLine={false}
                    axisLine={false}
                    tickMargin={6}
                    fontSize={11}
                  />
                  <YAxis
                    tickLine={false}
                    axisLine={false}
                    width={46}
                    fontSize={11}
                    tickFormatter={(v) => formatCompactRupiah(Number(v) || 0)}
                  />
                  <ChartTooltip
                    content={
                      <ChartTooltipContent
                        formatter={(val, _name, item) => {
                          const p = item?.payload as
                            | { liters?: number; fills?: number }
                            | undefined;
                          return (
                            <div className="space-y-0.5 text-xs tabular-nums">
                              <div className="font-semibold">
                                {formatRupiah(Number(val) || 0)}
                              </div>
                              <div className="text-muted-foreground">
                                {p?.fills ?? 0}x isi &middot; {p?.liters ?? 0} L
                              </div>
                            </div>
                          );
                        }}
                      />
                    }
                  />
                  <Bar
                    dataKey="cost"
                    fill="var(--color-cost)"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={36}
                  />
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          <Card className="col-span-12 lg:col-span-5">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium">
                Rincian per Jenis BBM
              </CardTitle>
              <CardDescription className="text-xs">
                Proporsi pengeluaran berdasarkan bahan bakar yang dipakai
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {analytics.byFuelType.map((item) => (
                <div key={item.fuelType} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-medium truncate">{item.fuelType}</span>
                      <Badge variant="secondary" className="text-[10px] tabular-nums">
                        {item.fills}x &middot; {item.totalLiters} L
                      </Badge>
                    </div>
                    <span className="font-semibold tabular-nums shrink-0">
                      {formatRupiah(item.totalCost)}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Progress value={item.sharePercent} className="h-1.5 flex-1" />
                    <span className="w-9 text-right text-[11px] tabular-nums text-muted-foreground">
                      {item.sharePercent}%
                    </span>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
