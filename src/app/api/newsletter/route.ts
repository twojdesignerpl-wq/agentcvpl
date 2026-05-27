import { z } from "zod";
import { createSupabaseServiceClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/client";
import { sendNewsletterConfirm } from "@/lib/email/send";

export const runtime = "nodejs";
export const maxDuration = 10;

const schema = z.object({
  email: z.string().min(5).max(254).email(),
  source: z.string().max(64).optional(),
});

export async function POST(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return new Response(JSON.stringify({ error: "Nieprawidłowy JSON" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return new Response(
      JSON.stringify({ error: "Niepoprawny adres email" }),
      { status: 422, headers: { "Content-Type": "application/json" } },
    );
  }

  const email = parsed.data.email.trim().toLowerCase();
  const source = parsed.data.source?.slice(0, 64) ?? null;

  if (!isSupabaseConfigured()) {
    return new Response(
      JSON.stringify({ ok: true, message: "Zapisano (dev — brak Supabase)" }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  }

  // P2.1 RODO art. 38 DOI: wstaw z nowym confirm_token, wyslij email z linkiem.
  // Token = crypto.randomUUID() (Node 20+ ma natywnie).
  const confirmToken = crypto.randomUUID();

  try {
    const admin = createSupabaseServiceClient();
    // Upsert: jesli email juz istnieje i NIE confirmed → nadpisz token (resend confirm).
    //         jesli email juz istnieje i confirmed → no-op (zostaw confirmed_at).
    const { data: existing } = await admin
      .from("newsletter_subscribers")
      .select("id, confirmed_at, confirm_token")
      .eq("email", email)
      .maybeSingle();

    if (existing?.confirmed_at) {
      // Juz potwierdzony — zwroc OK bez ponownej wysylki.
      return new Response(
        JSON.stringify({ ok: true, message: "Już zapisany. Sprawdź skrzynkę za tydzień." }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      );
    }

    if (existing) {
      // Nie potwierdzony — zregenerujemy token i wyslemy ponownie confirm.
      const { error: updErr } = await admin
        .from("newsletter_subscribers")
        .update({ confirm_token: confirmToken, source })
        .eq("id", existing.id);
      if (updErr) {
        console.error("[/api/newsletter] update error:", updErr.message);
        return new Response(
          JSON.stringify({ error: "Zapis nie powiódł się — spróbuj ponownie." }),
          { status: 500, headers: { "Content-Type": "application/json" } },
        );
      }
    } else {
      const { error: insErr } = await admin
        .from("newsletter_subscribers")
        .insert({ email, source, confirm_token: confirmToken, confirmed_at: null });
      if (insErr) {
        console.error("[/api/newsletter] insert error:", insErr.message);
        return new Response(
          JSON.stringify({ error: "Zapis nie powiódł się — spróbuj ponownie." }),
          { status: 500, headers: { "Content-Type": "application/json" } },
        );
      }
    }

    // Wyslij confirm email (await — chcemy znac status na fronty, ale nie blokujemy 200
    // jesli Resend padnie; user moze poprosic o ponowny zapis i token bedzie regenerowany).
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://agentcv.pl";
    const confirmUrl = `${siteUrl}/api/newsletter/confirm?token=${confirmToken}`;
    const result = await sendNewsletterConfirm(email, confirmUrl);
    if (!result.ok) {
      console.error("[/api/newsletter] confirm email send failed:", result.error);
      // Nie zwracamy bledu uzytkownikowi — wpis jest w DB, moze poprosic o resend
      // przez ponowny POST (regeneruje token).
    }
  } catch (err) {
    console.error("[/api/newsletter] Unexpected error:", (err as Error).message);
    return new Response(
      JSON.stringify({ error: "Zapis nie powiódł się — spróbuj ponownie." }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  return new Response(
    JSON.stringify({
      ok: true,
      message: "Sprawdź skrzynkę i kliknij link aktywacyjny.",
    }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}
