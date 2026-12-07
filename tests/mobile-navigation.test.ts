import { describe, expect, it } from "vitest";
import {
  buildDocumentSearchUrl,
  getDesktopNavItems,
  getMobileLauncherItems,
  getMobileMoreSheetItems,
} from "@/lib/navigation";

const VALID_ROUTE_PATHS = new Set([
  "/",
  "/dokumen",
  "/dokumen?new=1",
  "/darurat",
  "/aset",
  "/kalender",
  "/ceklis",
  "/keluarga",
  "/kategori",
  "/berbagi",
  "/brankas",
  "/pengaturan",
]);

describe("mobile-navigation config", () => {
  it("filters admin-only routes correctly for member vs admin", () => {
    const memberDesktop = getDesktopNavItems("member");
    const adminDesktop = getDesktopNavItems("admin");

    expect(memberDesktop.some((i) => i.href === "/brankas")).toBe(false);
    expect(memberDesktop.some((i) => i.href === "/pengaturan")).toBe(false);
    expect(adminDesktop.some((i) => i.href === "/brankas")).toBe(true);
    expect(adminDesktop.some((i) => i.href === "/pengaturan")).toBe(true);

    const memberLauncher = getMobileLauncherItems("member");
    const adminLauncher = getMobileLauncherItems("admin");

    expect(memberLauncher).toHaveLength(9);
    expect(adminLauncher).toHaveLength(11);
    expect(memberLauncher.some((i) => i.id === "scan")).toBe(true);
    expect(memberLauncher.some((i) => i.id === "dashboard")).toBe(false);
  });

  it("excludes primary bottom tab items from Lainnya sheet and enforces role gating", () => {
    const memberSheet = getMobileMoreSheetItems("member");
    const adminSheet = getMobileMoreSheetItems("admin");

    for (const item of [...memberSheet, ...adminSheet]) {
      expect(["dashboard", "documents", "scan", "assets"]).not.toContain(item.id);
    }

    expect(memberSheet.map((i) => i.id)).toEqual([
      "emergency",
      "calendar",
      "checklist",
      "family",
      "categories",
      "share",
    ]);
    expect(adminSheet.map((i) => i.id)).toEqual([
      "emergency",
      "calendar",
      "checklist",
      "family",
      "categories",
      "share",
      "vault",
      "settings",
    ]);
  });

  it("ensures all navigation hrefs point only to existing app routes", () => {
    const allItems = [
      ...getDesktopNavItems("admin"),
      ...getMobileLauncherItems("admin"),
      ...getMobileMoreSheetItems("admin"),
    ];
    for (const item of allItems) {
      expect(VALID_ROUTE_PATHS.has(item.href)).toBe(true);
    }
  });

  it("builds document search URL safely", () => {
    expect(buildDocumentSearchUrl("")).toBe("/dokumen");
    expect(buildDocumentSearchUrl("   ")).toBe("/dokumen");
    expect(buildDocumentSearchUrl("STNK Brio")).toBe("/dokumen?q=STNK%20Brio");
    expect(buildDocumentSearchUrl("KK & Akta")).toBe("/dokumen?q=KK%20%26%20Akta");
  });
});
