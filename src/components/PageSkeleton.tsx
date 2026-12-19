"use client";

import React from "react";
import { Skeleton } from "@/components/ui/skeleton";

export type PageSkeletonVariant = "dashboard" | "split" | "grid" | "list" | "form";

interface PageSkeletonProps {
  variant?: PageSkeletonVariant;
}

export function PageSkeleton({ variant = "list" }: PageSkeletonProps) {
  if (variant === "dashboard") {
    return (
      <div className="space-y-5 p-4 md:p-0" aria-busy="true" aria-label="Memuat ringkasan">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <Skeleton className="h-7 w-64" />
            <Skeleton className="h-4 w-80 max-w-full" />
          </div>
          <Skeleton className="h-9 w-28" />
        </div>
        <div className="grid grid-cols-12 gap-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="col-span-12 rounded-xl border bg-card p-5 sm:col-span-6 xl:col-span-3">
              <div className="flex items-center justify-between pb-3">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="size-9 rounded-lg" />
              </div>
              <Skeleton className="h-7 w-16" />
              <Skeleton className="mt-3 h-4 w-32" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-12 gap-4">
          <Skeleton className="col-span-12 h-[300px] rounded-xl xl:col-span-8" />
          <Skeleton className="col-span-12 h-[300px] rounded-xl xl:col-span-4" />
        </div>
      </div>
    );
  }

  if (variant === "split") {
    return (
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12" aria-busy="true" aria-label="Memuat data">
        <div className="space-y-3 lg:col-span-5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="rounded-xl border bg-card p-4 space-y-2.5">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3.5 w-1/2" />
              <Skeleton className="h-3 w-1/3" />
            </div>
          ))}
        </div>
        <div className="rounded-xl border bg-card p-5 space-y-4 lg:col-span-7">
          <Skeleton className="h-6 w-1/2" />
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-64 w-full rounded-lg" />
        </div>
      </div>
    );
  }

  if (variant === "grid") {
    return (
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2" aria-busy="true" aria-label="Memuat daftar">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="rounded-xl border bg-card p-4 flex items-center justify-between gap-3">
            <div className="flex-1 space-y-2">
              <Skeleton className="h-4 w-3/5" />
              <Skeleton className="h-3 w-2/5" />
            </div>
            <Skeleton className="h-9 w-20 rounded-lg" />
          </div>
        ))}
      </div>
    );
  }

  if (variant === "form") {
    return (
      <div className="max-w-3xl rounded-xl border bg-card p-5 space-y-4" aria-busy="true" aria-label="Memuat formulir">
        <Skeleton className="h-5 w-48" />
        <Skeleton className="h-4 w-full max-w-md" />
        <div className="space-y-2 pt-2">
          <Skeleton className="h-3.5 w-28" />
          <Skeleton className="h-11 w-full max-w-xs rounded-lg" />
        </div>
        <Skeleton className="h-11 w-40 rounded-lg" />
      </div>
    );
  }

  return (
    <div className="space-y-3" aria-busy="true" aria-label="Memuat konten">
      {[0, 1, 2].map((i) => (
        <div key={i} className="rounded-xl border bg-card p-4 space-y-2.5">
          <Skeleton className="h-5 w-1/3" />
          <Skeleton className="h-4 w-2/3" />
          <Skeleton className="h-3.5 w-1/2" />
        </div>
      ))}
    </div>
  );
}
