import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomUUID } from "crypto";
import { activateUid, tryRedeemCode } from "@/lib/trial-guard";
import { redis } from "@/lib/redis";
import { PLAN_DAYS, type Plan } from "@/lib/plans";

function readStaticCodes(): Record<string, Plan> {
  // ACTIVATION_CODES="ABC123:1M,DEF456:6M,GHI789:1Y" — mã cấp tay qua Zalo.
  const raw = process.env.ACTIVATION_CODES ?? "";
  const map: Record<string, Plan> = {};
  for (const pair of raw.split(",")) {
    const [code, plan] = pair.split(":");
    if (code && plan && plan in PLAN_DAYS) map[code.trim().toUpperCase()] = plan.trim() as Plan;
  }
  return map;
}

async function resolveCode(normalizedCode: string): Promise<{ plan: Plan; paidAt?: number } | null> {
  const staticCodes = readStaticCodes();
  if (staticCodes[normalizedCode]) return { plan: staticCodes[normalizedCode] };

  // Mã do webhook SePay tự phát hành sau khi thanh toán tự động thành công.
  return redis.get<{ plan: Plan; paidAt?: number }>(`issued_code:${normalizedCode}`);
}

// Hạn dùng tính từ ngày mua, không phải ngày nhập mã. Mã không lưu ngày mua
// (mã cấp tay, mã phát hành trước đây) thì chốt mốc ở lần nhập đầu tiên.
async function codeStart(normalizedCode: string, paidAt?: number): Promise<number> {
  if (paidAt) return paidAt;
  const key = `code_start:${normalizedCode}`;
  await redis.set(key, Date.now(), { nx: true });
  return (await redis.get<number>(key))!;
}

export async function POST(req: NextRequest) {
  const { code } = await req.json();
  if (!code || typeof code !== "string") {
    return NextResponse.json({ error: "Thiếu mã kích hoạt" }, { status: 400 });
  }

  const normalizedCode = code.trim().toUpperCase();
  const found = await resolveCode(normalizedCode);
  if (!found) {
    return NextResponse.json({ error: "Mã kích hoạt không hợp lệ" }, { status: 403 });
  }

  const expiresAt = (await codeStart(normalizedCode, found.paidAt)) + PLAN_DAYS[found.plan] * 24 * 60 * 60 * 1000;
  if (expiresAt <= Date.now()) {
    return NextResponse.json({ error: "Mã kích hoạt đã hết hạn. Vui lòng mua gói mới." }, { status: 403 });
  }

  const jar = await cookies();
  let uid = jar.get("giao_an_uid")?.value;
  if (!uid) {
    uid = randomUUID();
    jar.set("giao_an_uid", uid, { httpOnly: true, sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  }

  if (!(await tryRedeemCode(normalizedCode, uid))) {
    return NextResponse.json(
      { error: "Mã kích hoạt đã đạt giới hạn số thiết bị sử dụng. Vui lòng liên hệ hỗ trợ." },
      { status: 403 }
    );
  }

  await activateUid(uid, expiresAt);

  return NextResponse.json({ ok: true, expiresAt });
}
