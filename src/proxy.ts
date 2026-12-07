import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionCookieValue } from "@/lib/session";

export function proxy(request: NextRequest) {
  const session = verifySessionCookieValue(
    request.cookies.get(SESSION_COOKIE_NAME)?.value
  );

  if (!session) {
    const loginUrl = new URL("/login", request.url);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

// api/shared-download: 서명·만료를 라우트에서 직접 검증하는 다운로드 링크
export const config = {
  matcher: [
    "/((?!login|api/auth/login|logout|api/shared-download$|_next/static|_next/image|favicon.ico).*)",
  ],
};
