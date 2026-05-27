import { NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/client";

export const runtime = "nodejs";
export const maxDuration = 10;

/**
 * P2.1 RODO art. 38 DOI: confirm zapisu do newslettera.
 *
 * GET /api/newsletter/confirm?token=<uuid>
 *   1. Znajdz wiersz w newsletter_subscribers gdzie confirm_token = token AND confirmed_at IS NULL
 *   2. UPDATE confirmed_at = now()
 *   3. Redirect na /newsletter/potwierdzony (lub /?newsletter=confirmed)
 *
 * Bezpieczne: token UUID = 128 bit entropii, brute-force niemozliwy.
 * Po confirmacji token zostaje (uzywany do unsubscribe linkow potem).
 * Idempotentne: ponowny klik = pusty UPDATE (where confirmed_at IS NULL nie matchuje).
 */
export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://agentcv.pl";

  if (!token || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) {
    return NextResponse.redirect(`${siteUrl}/?newsletter=invalid`, { status: 303 });
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.redirect(`${siteUrl}/?newsletter=dev`, { status: 303 });
  }

  try {
    const admin = createSupabaseServiceClient();
    const { data, error } = await admin
      .from("newsletter_subscribers")
      .update({ confirmed_at: new Date().toISOString() })
      .eq("confirm_token", token)
      .is("confirmed_at", null)
      .select("id")
      .maybeSingle();

    if (error) {
      console.error("[/api/newsletter/confirm]", error.message);
      return NextResponse.redirect(`${siteUrl}/?newsletter=error`, { status: 303 });
    }

    // data = null oznacza: token nie istnieje LUB juz potwierdzony.
    // Z punktu widzenia uzytkownika oba = "OK, zapis aktywny" — nie ujawniamy ktore.
    return NextResponse.redirect(`${siteUrl}/?newsletter=confirmed`, { status: 303 });
  } catch (err) {
    console.error("[/api/newsletter/confirm]", (err as Error).message);
    return NextResponse.redirect(`${siteUrl}/?newsletter=error`, { status: 303 });
  }
}
