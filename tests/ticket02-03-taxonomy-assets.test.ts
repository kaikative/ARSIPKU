import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildGetRequest,
  buildJsonRequest,
  cleanupDataDir,
  createIsolatedDataDir,
  extractCookies,
} from "./helpers/testEnv";
import { POST as bootstrapAdmin } from "@/app/api/auth/bootstrap/route";
import { POST as createInvite } from "@/app/api/auth/invites/route";
import { POST as acceptInvite } from "@/app/api/auth/accept-invite/route";
import { GET as getCategories, POST as createCategory } from "@/app/api/categories/route";
import { PATCH as patchCategory, DELETE as deleteCategory } from "@/app/api/categories/[id]/route";
import { GET as getMembers, POST as createMemberProfile } from "@/app/api/members/route";
import { PATCH as patchMember } from "@/app/api/members/[id]/route";
import { GET as getAssets, POST as createAsset } from "@/app/api/assets/route";
import { DELETE as deleteAsset } from "@/app/api/assets/[id]/route";

describe("Tickets 02 & 03: Kategori Bantex, Profil Anggota & Aset Keluarga", () => {
  let dataDir = "";
  let adminCookies: Record<string, string> = {};
  let memberCookies: Record<string, string> = {};

  beforeEach(async () => {
    dataDir = createIsolatedDataDir();
    const bootRes = await bootstrapAdmin(
      buildJsonRequest("http://localhost/api/auth/bootstrap", "POST", {
        email: "ayah@keluarga.id",
        password: "PasswordKuat123",
        fullName: "Ayah Budi",
      })
    );
    adminCookies = extractCookies(bootRes);

    const invRes = await createInvite(
      buildJsonRequest(
        "http://localhost/api/auth/invites",
        "POST",
        { email: "ibu@keluarga.id", fullName: "Ibu Ani", role: "member" },
        adminCookies
      )
    );
    const { inviteToken } = await invRes.json();
    const accRes = await acceptInvite(
      buildJsonRequest("http://localhost/api/auth/accept-invite", "POST", {
        token: inviteToken,
        password: "PasswordIbu123",
      })
    );
    memberCookies = extractCookies(accRes);
  });

  afterEach(() => {
    cleanupDataDir(dataDir);
  });

  it("menyediakan 8 kategori standar Indonesia, mengizinkan Admin kelola kategori & profil anak non-login", async () => {
    const catRes = await getCategories(
      buildGetRequest("http://localhost/api/categories", memberCookies)
    );
    expect(catRes.status).toBe(200);
    const { categories } = await catRes.json();
    expect(categories).toHaveLength(8);
    expect(categories.map((c: { name: string }) => c.name)).toContain(
      "Identitas & Kependudukan"
    );

    // Member ditolak menambah kategori kustom
    const memberCreateCat = await createCategory(
      buildJsonRequest(
        "http://localhost/api/categories",
        "POST",
        { name: "Haji & Umrah" },
        memberCookies
      )
    );
    expect(memberCreateCat.status).toBe(403);

    // Admin menambah, mengubah, dan menghapus kategori kustom; kategori default tidak bisa dihapus
    const adminCreateCat = await createCategory(
      buildJsonRequest(
        "http://localhost/api/categories",
        "POST",
        { name: "Haji & Umrah" },
        adminCookies
      )
    );
    expect(adminCreateCat.status).toBe(201);
    const { category: customCat } = await adminCreateCat.json();

    const renameRes = await patchCategory(
      buildJsonRequest(
        `http://localhost/api/categories/${customCat.id}`,
        "PATCH",
        { name: "Ibadah & Haji", sortOrder: 99 },
        adminCookies
      ),
      { params: Promise.resolve({ id: customCat.id }) }
    );
    expect(renameRes.status).toBe(200);

    const delDefault = await deleteCategory(
      buildJsonRequest(
        `http://localhost/api/categories/${categories[0].id}`,
        "DELETE",
        undefined,
        adminCookies
      ),
      { params: Promise.resolve({ id: categories[0].id }) }
    );
    expect(delDefault.status).toBe(400);

    const delCustom = await deleteCategory(
      buildJsonRequest(
        `http://localhost/api/categories/${customCat.id}`,
        "DELETE",
        undefined,
        adminCookies
      ),
      { params: Promise.resolve({ id: customCat.id }) }
    );
    expect(delCustom.status).toBe(200);

    // Profil anak tanpa akun login
    const childRes = await createMemberProfile(
      buildJsonRequest(
        "http://localhost/api/members",
        "POST",
        { fullName: "Raka Putra", relationship: "Anak", birthDate: "2020-05-12" },
        adminCookies
      )
    );
    expect(childRes.status).toBe(201);
    const { member: child } = await childRes.json();
    expect(child.hasLogin).toBe(false);

    const listMembers = await (
      await getMembers(buildGetRequest("http://localhost/api/members", memberCookies))
    ).json();
    expect(listMembers.members).toHaveLength(3);

    // Member tidak bisa mengubah peran
    const deniedPatchRole = await patchMember(
      buildJsonRequest(
        `http://localhost/api/members/${child.id}`,
        "PATCH",
        { role: "admin" },
        memberCookies
      ),
      { params: Promise.resolve({ id: child.id }) }
    );
    expect(deniedPatchRole.status).toBe(403);
  });

  it("mengelola aset Kendaraan & Properti dengan penghapusan khusus Admin", async () => {
    const vehRes = await createAsset(
      buildJsonRequest(
        "http://localhost/api/assets",
        "POST",
        {
          type: "vehicle",
          name: "Toyota Avanza",
          plateNumber: "B 1234 ABC",
          year: 2022,
        },
        memberCookies
      )
    );
    expect(vehRes.status).toBe(201);
    const { asset: vehicle } = await vehRes.json();

    const propRes = await createAsset(
      buildJsonRequest(
        "http://localhost/api/assets",
        "POST",
        {
          type: "property",
          name: "Rumah Bekasi",
          address: "Jl. Kenanga No. 10",
          nopPbb: "32.75.010.001.002-0034.0",
        },
        adminCookies
      )
    );
    expect(propRes.status).toBe(201);

    const listRes = await (
      await getAssets(buildGetRequest("http://localhost/api/assets", memberCookies))
    ).json();
    expect(listRes.assets).toHaveLength(2);

    const memberDelete = await deleteAsset(
      buildJsonRequest(
        `http://localhost/api/assets/${vehicle.id}`,
        "DELETE",
        undefined,
        memberCookies
      ),
      { params: Promise.resolve({ id: vehicle.id }) }
    );
    expect(memberDelete.status).toBe(403);

    const adminDelete = await deleteAsset(
      buildJsonRequest(
        `http://localhost/api/assets/${vehicle.id}`,
        "DELETE",
        undefined,
        adminCookies
      ),
      { params: Promise.resolve({ id: vehicle.id }) }
    );
    expect(adminDelete.status).toBe(200);
  });
});
