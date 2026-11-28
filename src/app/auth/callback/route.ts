import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

// Only these in-app destinations are allowed after the email link is verified.
const ALLOWED_NEXT = new Set(["/reset-password"]);

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const requested = searchParams.get("next") ?? "";
  const next = ALLOWED_NEXT.has(requested) ? requested : "/";

  const supabase = createClient();
  if (supabase && code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(`${origin}${next}`);
  }
  return NextResponse.redirect(`${origin}/forgot-password?error=link`);
}
