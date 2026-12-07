import { SESSION_COOKIE_NAME, VAULT_COOKIE_NAME } from "@/lib/constants";
import { jsonOk } from "@/lib/http";

export async function POST() {
  const res = jsonOk({ ok: true });
  res.cookies.delete(SESSION_COOKIE_NAME);
  res.cookies.delete(VAULT_COOKIE_NAME);
  return res;
}
