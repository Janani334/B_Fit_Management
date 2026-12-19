import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/auth-constants";

// Sends anyone without a login cookie to the login page.
// Each page still checks the session properly in the database.
export function proxy(request: NextRequest) {
  if (!request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.redirect(new URL("/login", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!login|checkin|api/health|_next|__nextjs|brand/|favicon.ico).*)",
  ],
};