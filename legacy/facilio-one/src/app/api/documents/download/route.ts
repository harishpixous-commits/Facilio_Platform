import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth/context";
import { getStorageService, verifyDownloadSig } from "@/lib/storage";

/**
 * Signed, short-lived, permission-checked document download. Files are never
 * served from a public path; every request must present a valid signature AND
 * the caller must be authorised for the document's operator org.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const key = searchParams.get("key");
  const exp = searchParams.get("exp");
  const sig = searchParams.get("sig");

  if (!key || !exp || !sig || !verifyDownloadSig(key, exp, sig)) {
    return new NextResponse("Invalid or expired link.", { status: 403 });
  }

  const doc = await prisma.storedDocument.findUnique({ where: { storageKey: key } });
  if (!doc) return new NextResponse("Not found.", { status: 404 });

  // Permission: operator member of the document's operator org, or the uploader.
  const ctx = await getAuthContext();
  if (!ctx) return new NextResponse("Sign in required.", { status: 401 });
  const isOperator = ctx.memberships.some(
    (m) => m.operatorOrgId === doc.operatorOrgId && m.resolver.hasAny("document:read"),
  );
  const isUploader = doc.uploadedByUserId === ctx.user.id;
  if (!isOperator && !isUploader && !ctx.isPlatform) {
    return new NextResponse("Forbidden.", { status: 403 });
  }

  if (doc.scanStatus === "infected") {
    return new NextResponse("This file failed a malware scan.", { status: 403 });
  }

  try {
    const buffer = await getStorageService().get(key);
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": doc.mime,
        "Content-Disposition": `inline; filename="${encodeURIComponent(doc.fileName)}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new NextResponse("File unavailable.", { status: 404 });
  }
}
