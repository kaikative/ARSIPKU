import crypto from "crypto";
import { NextRequest } from "next/server";
import { z } from "zod";
import { getActorFromRequest } from "@/lib/auth/session";
import { readDatabase, updateDatabase } from "@/lib/db/store";
import { jsonError, jsonOk } from "@/lib/http";

const pushSubscriptionSchema = z.object({
  endpoint: z.string().url("Endpoint push tidak valid."),
  keys: z.object({
    p256dh: z.string().min(10),
    auth: z.string().min(4),
  }),
});

export async function GET(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const db = await readDatabase();
  const mine = db.pushSubscriptions.filter((s) => s.memberId === actor.id);

  return jsonOk({
    subscribed: mine.length > 0,
    subscriptionCount: mine.length,
    vapidPublicKey: process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY || null,
  });
}

export async function POST(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const body = await req.json().catch(() => null);
  const parsed = pushSubscriptionSchema.safeParse(body);
  if (!parsed.success) {
    return jsonError(
      parsed.error.issues[0]?.message || "Data langganan push tidak valid.",
      400
    );
  }

  const now = new Date().toISOString();
  const userAgent = (req.headers.get("user-agent") || "Browser").slice(0, 160);

  const subscription = await updateDatabase((state) => {
    const existing = state.pushSubscriptions.find(
      (s) => s.memberId === actor.id && s.endpoint === parsed.data.endpoint
    );
    if (existing) {
      existing.p256dh = parsed.data.keys.p256dh;
      existing.auth = parsed.data.keys.auth;
      existing.userAgent = userAgent;
      existing.updatedAt = now;
      return existing;
    }

    const record = {
      id: crypto.randomUUID(),
      memberId: actor.id,
      endpoint: parsed.data.endpoint,
      p256dh: parsed.data.keys.p256dh,
      auth: parsed.data.keys.auth,
      userAgent,
      createdAt: now,
      updatedAt: now,
    };
    state.pushSubscriptions.push(record);
    return record;
  });

  return jsonOk({ subscribed: true, id: subscription.id }, 201);
}

export async function DELETE(req: NextRequest) {
  const { actor } = await getActorFromRequest(req);
  if (!actor) return jsonError("Silakan login terlebih dahulu.", 401);

  const body = await req.json().catch(() => null);
  const endpoint =
    body && typeof body.endpoint === "string" ? body.endpoint.trim() : "";

  const removed = await updateDatabase((state) => {
    const before = state.pushSubscriptions.length;
    state.pushSubscriptions = state.pushSubscriptions.filter((s) => {
      if (s.memberId !== actor.id) return true;
      if (endpoint && s.endpoint !== endpoint) return true;
      return false;
    });
    return before - state.pushSubscriptions.length;
  });

  return jsonOk({ ok: true, removed });
}
