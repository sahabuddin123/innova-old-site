import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (pathname === "/seminors" || pathname === "/seminors/") {
    const dest = new URL(`/seminars${search}`, request.url);
    return NextResponse.redirect(dest, 301);
  }

  const semRegMatch = pathname.match(/^\/seminorsreg\/(\d+)\/?$/);
  if (semRegMatch) {
    const dest = new URL(`/seminars/${semRegMatch[1]}/register${search}`, request.url);
    return NextResponse.redirect(dest, 301);
  }

  if (pathname === "/frelanching" || pathname === "/frelanching/") {
    const dest = new URL(`/freelancing${search}`, request.url);
    return NextResponse.redirect(dest, 301);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/seminors", "/seminors/", "/seminorsreg/:id*", "/frelanching", "/frelanching/"],
};
