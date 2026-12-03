import { NextResponse } from "next/server";
import crypto from "crypto";
import { getApiOrganizationContext } from "@/lib/org-context";
import { uuidSchema } from "@/lib/validation";

const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "application/pdf": "pdf",
};

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export async function POST(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const formData = await request.formData().catch(() => null);
  if (!formData) {
    return NextResponse.json({ error: "Expected multipart form data" }, { status: 400 });
  }

  const bookingIdRaw = formData.get("booking_id");
  const bookingParsed = uuidSchema.safeParse(bookingIdRaw);
  if (!bookingParsed.success) {
    return NextResponse.json({ error: "Valid booking_id is required" }, { status: 400 });
  }

  // Verify the booking belongs to the caller's organization
  const { data: booking } = await auth.supabase
    .from("bookings")
    .select("id")
    .eq("id", bookingParsed.data)
    .eq("organization_id", auth.ctx.organization.id)
    .single();

  if (!booking) {
    return NextResponse.json({ error: "Bilty not found in your organization" }, { status: 404 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Receipt photo file is required" }, { status: 400 });
  }

  const ext = ALLOWED_TYPES[file.type];
  if (!ext) {
    return NextResponse.json(
      { error: "Only JPG, PNG, WebP, or PDF receipt files are allowed" },
      { status: 400 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: "File exceeds 5 MB limit" }, { status: 400 });
  }

  const objectPath = `${auth.ctx.organization.id}/${booking.id}/${crypto.randomUUID()}.${ext}`;
  const arrayBuffer = await file.arrayBuffer();

  const { error: uploadError } = await auth.supabase.storage
    .from("delivery-proofs")
    .upload(objectPath, arrayBuffer, {
      contentType: file.type,
      upsert: false,
    });

  if (uploadError) {
    return NextResponse.json({ error: uploadError.message }, { status: 400 });
  }

  return NextResponse.json({ path: objectPath }, { status: 201 });
}

export async function GET(request: Request) {
  const auth = await getApiOrganizationContext();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const { searchParams } = new URL(request.url);
  const path = searchParams.get("path") ?? "";

  // Enforce strict same-organization prefix check before requesting a signed URL
  if (!path || !path.startsWith(`${auth.ctx.organization.id}/`)) {
    return NextResponse.json(
      { error: "Forbidden: receipt document does not belong to your organization." },
      { status: 403 }
    );
  }

  const { data, error } = await auth.supabase.storage
    .from("delivery-proofs")
    .createSignedUrl(path, 300);

  if (error || !data?.signedUrl) {
    return NextResponse.json(
      { error: error?.message ?? "Could not generate signed URL" },
      { status: 404 }
    );
  }

  return NextResponse.json({ signedUrl: data.signedUrl });
}
