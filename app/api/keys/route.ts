import { NextResponse } from "next/server";
import { getCurrentProfile } from "@/lib/auth";
import { getApiKeys } from "@/lib/data";
import { countActiveKeys, createKeyWithSecret } from "@/lib/db";
import { generateApiKey, maskedKey } from "@/lib/api-key";

export const dynamic = "force-dynamic";

function cleanName(value: unknown) {
  const name = String(value ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 2) return null;
  return name.slice(0, 48);
}

export async function GET() {
  const profile = await getCurrentProfile();
  if (!profile) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const keys = await getApiKeys(profile.id);
  return NextResponse.json({ keys });
}

export async function POST(request: Request) {
  const profile = await getCurrentProfile();
  if (!profile) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  if (profile.status !== "active") {
    return NextResponse.json(
      { error: "Your account is not active. Contact support." },
      { status: 403 },
    );
  }

  let payload: { name?: unknown };
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const name = cleanName(payload.name);
  if (!name) {
    return NextResponse.json(
      { error: "Give the key a name between 2 and 48 characters." },
      { status: 400 },
    );
  }

  if (countActiveKeys(profile.id) >= 10) {
    return NextResponse.json(
      { error: "You can have 10 active keys. Revoke one to create another." },
      { status: 429 },
    );
  }

  const generated = generateApiKey();

  let record;
  try {
    record = createKeyWithSecret({
      userId: profile.id,
      name,
      keyPrefix: generated.prefix,
      lastFour: generated.lastFour,
      keyHash: generated.hash,
    });
  } catch {
    return NextResponse.json({ error: "Could not create the key." }, { status: 500 });
  }

  return NextResponse.json(
    {
      key: generated.key,
      masked: maskedKey(generated.prefix, generated.lastFour),
      record,
      notice: "Copy this key now. It will not be shown again.",
    },
    { status: 201 },
  );
}
