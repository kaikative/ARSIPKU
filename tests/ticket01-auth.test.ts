import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  buildGetRequest,
  buildJsonRequest,
  cleanupDataDir,
  createIsolatedDataDir,
  extractCookies,
} from "./helpers/testEnv";
import { GET as getMe } from "@/app/api/auth/me/route";
import { POST as bootstrapAdmin } from "@/app/api/auth/bootstrap/route";
import { POST as publicRegister } from "@/app/api/auth/register/route";
import { POST as createInvite, GET as listInvites } from "@/app/api/auth/invites/route";
import { POST as acceptInvite } from "@/app/api/auth/accept-invite/route";
import { POST as login } from "@/app/api/auth/login/route";
import { POST as logout } from "@/app/api/auth/logout/route";

describe("Ticket 01: Auth Invite-Only & Peran Keluarga", () => {
  let dataDir = "";

  beforeEach(() => {
    dataDir = createIsolatedDataDir();
  });

  afterEach(() => {
    cleanupDataDir(dataDir);
  });

  it("menonaktifkan pendaftaran publik dan hanya mengizinkan bootstrap Admin pertama", async () => {
    const regRes = await publicRegister();
    expect(regRes.status).toBe(403);

    const meBefore = await (await getMe(buildGetRequest("http://localhost/api/auth/me"))).json();
    expect(meBefore.initialized).toBe(false);
    expect(meBefore.authenticated).toBe(false);

    const bootRes = await bootstrapAdmin(
      buildJsonRequest("http://localhost/api/auth/bootstrap", "POST", {
        email: "ayah@keluarga.id",
        password: "PasswordKuat123",
        fullName: "Ayah Budi",
        relationship: "Kepala Keluarga",
      })
    );
    expect(bootRes.status).toBe(201);
    const bootBody = await bootRes.json();
    expect(bootBody.member.role).toBe("admin");

    // Bootstrap kedua harus ditolak
    const secondBoot = await bootstrapAdmin(
      buildJsonRequest("http://localhost/api/auth/bootstrap", "POST", {
        email: "penyusup@luar.com",
        password: "PasswordKuat123",
        fullName: "Penyusup",
      })
    );
    expect(secondBoot.status).toBe(403);
  });

  it("mengizinkan Admin mengundang anggota dan menegakkan peran admin vs member", async () => {
    const bootRes = await bootstrapAdmin(
      buildJsonRequest("http://localhost/api/auth/bootstrap", "POST", {
        email: "ayah@keluarga.id",
        password: "PasswordKuat123",
        fullName: "Ayah Budi",
      })
    );
    const adminCookies = extractCookies(bootRes);

    const inviteRes = await createInvite(
      buildJsonRequest(
        "http://localhost/api/auth/invites",
        "POST",
        {
          email: "adik@keluarga.id",
          fullName: "Adik Sari",
          relationship: "Anak",
          role: "member",
        },
        adminCookies
      )
    );
    expect(inviteRes.status).toBe(201);
    const { inviteToken } = await inviteRes.json();
    expect(inviteToken).toBeTruthy();

    const acceptRes = await acceptInvite(
      buildJsonRequest("http://localhost/api/auth/accept-invite", "POST", {
        token: inviteToken,
        password: "PasswordAdik123",
      })
    );
    expect(acceptRes.status).toBe(201);
    const memberCookies = extractCookies(acceptRes);
    const accepted = await acceptRes.json();
    expect(accepted.member.role).toBe("member");

    // Member tidak boleh membuat atau melihat daftar undangan Admin
    const deniedList = await listInvites(
      buildGetRequest("http://localhost/api/auth/invites", memberCookies)
    );
    expect(deniedList.status).toBe(403);

    const deniedCreate = await createInvite(
      buildJsonRequest(
        "http://localhost/api/auth/invites",
        "POST",
        { email: "lain@luar.com", fullName: "Lain", role: "member" },
        memberCookies
      )
    );
    expect(deniedCreate.status).toBe(403);

    // Login & Logout bekerja normal
    const loginRes = await login(
      buildJsonRequest("http://localhost/api/auth/login", "POST", {
        email: "adik@keluarga.id",
        password: "PasswordAdik123",
      })
    );
    expect(loginRes.status).toBe(200);

    const logoutRes = await logout();
    expect(logoutRes.status).toBe(200);
  });
});
