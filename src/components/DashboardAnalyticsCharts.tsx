"use client";

import React from "react";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { formatRupiah } from "@/lib/format";
import {
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import type {
  CategoryDistributionItem,
  MonthlyVehicleSpendItem,
} from "@/lib/dashboard/summary";

const categoryChartConfig = {
  count: {
    label: "Dokumen",
    theme: {
      light: "oklch(0.205 0 0)",
      dark: "oklch(0.922 0 0)",
    },
  },
} satisfies ChartConfig;

const vehicleSpendChartConfig = {
  serviceCost: {
    label: "Servis & Oli",
    theme: {
      light: "oklch(0.488 0.243 264.376)",
      dark: "oklch(0.62 0.2 264.376)",
    },
  },
  fuelCost: {
    label: "BBM / Bensin",
    theme: {
      light: "oklch(0.696 0.17 162.48)",
      dark: "oklch(0.72 0.16 162.48)",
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

export function DashboardAnalyticsCharts({
  categoryDistribution,
  monthlyVehicleSpend,
}: {
  categoryDistribution: CategoryDistributionItem[];
  monthlyVehicleSpend: MonthlyVehicleSpendItem[];
}) {
  const categoryData = categoryDistribution.map((c) => ({
    name: c.name.length > 14 ? `${c.name.slice(0, 12)}…` : c.name,
    fullName: c.name,
    count: c.count,
  }));

  const hasVehicleSpend = monthlyVehicleSpend.some((m) => m.totalCost > 0);

  return (
    <div className="grid grid-cols-12 gap-4">
      <Card className="col-span-12 xl:col-span-6">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">
            Distribusi Dokumen per Bantex
          </CardTitle>
          <CardDescription>
            Jumlah arsip aktif yang tersimpan di tiap map kategori
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer config={categoryChartConfig} className="h-[240px] w-full">
            <BarChart
              data={categoryData}
              margin={{ top: 10, right: 8, left: -16, bottom: 0 }}
            >
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="name"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
                fontSize={11}
              />
              <YAxis
                allowDecimals={false}
                tickLine={false}
                axisLine={false}
                width={32}
                fontSize={11}
              />
              <ChartTooltip
                content={
                  <ChartTooltipContent
                    labelFormatter={(_, payload) =>
                      payload?.[0]?.payload?.fullName || ""
                    }
                  />
                }
              />
              <Bar
                dataKey="count"
                fill="var(--color-count)"
                radius={[6, 6, 0, 0]}
                maxBarSize={40}
              />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>

      <Card className="col-span-12 xl:col-span-6">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">
            Pengeluaran Kendaraan (6 Bulan)
          </CardTitle>
          <CardDescription>
            {hasVehicleSpend
              ? "Perbandingan biaya servis, oli, dan pengisian BBM keluarga"
              : "Belum ada transaksi servis atau BBM dalam 6 bulan terakhir"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ChartContainer
            config={vehicleSpendChartConfig}
            className="h-[240px] w-full"
          >
            <BarChart
              data={monthlyVehicleSpend}
              margin={{ top: 10, right: 8, left: -4, bottom: 0 }}
            >
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis
                dataKey="label"
                tickLine={false}
                axisLine={false}
                tickMargin={8}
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
                    formatter={(val, name) => (
                      <div className="flex w-full items-center justify-between gap-3">
                        <span className="text-muted-foreground">{name}</span>
                        <span className="tabular-nums font-medium">
                          {formatRupiah(Number(val || 0))}
                        </span>
                      </div>
                    )}
                  />
                }
              />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar
                dataKey="serviceCost"
                stackId="spend"
                fill="var(--color-serviceCost)"
                radius={[0, 0, 4, 4]}
                maxBarSize={36}
              />
              <Bar
                dataKey="fuelCost"
                stackId="spend"
                fill="var(--color-fuelCost)"
                radius={[4, 4, 0, 0]}
                maxBarSize={36}
              />
            </BarChart>
          </ChartContainer>
        </CardContent>
      </Card>
    </div>
  );
}
