import { NextResponse, type NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";

/**
 * Keeps sessions alive across refreshes and sends signed-out visitors away from dashboards.
 * This is only the first gate: each dashboard page repeats the full session + role + status
 * check on the server (src/lib/auth/access.ts), which is the check that counts.
 */
export async function middleware(request: NextRequest) {
  const { response, signedIn } = await updateSession(request);
  const path = request.nextUrl.pathname;
  const dashboard = path.match(/^\/(parent|student|teacher)\/dashboard(?:\/|$)/);
  const teacherSection = /^\/teacher\/(?:batches|students|attendance|study-materials)(?:\/|$)/.test(path);
  const ownerArea = /^\/teacher\/owner(?:\/(?!login(?:\/|$)).*)?$/.test(path);
  const loginPath = dashboard ? `/${dashboard[1]}/login` : teacherSection ? "/teacher/login" : ownerArea ? "/teacher/owner/login" : path === "/change-password" ? "/" : null;

  if (loginPath && !signedIn) {
    const url = request.nextUrl.clone();
    url.pathname = loginPath;
    url.search = "";
    return NextResponse.redirect(url);
  }
  return response;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)"],
};
