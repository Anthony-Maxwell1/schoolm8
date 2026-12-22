import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/firebaseAdmin";
import {
    assertAccess,
    getRequiredScopesForApiPath,
    requiresRevocationCheck,
} from "@/lib/access/serverAccessControl";
import { pageAccessControl, normalizePageKey } from "@/lib/access/pageAccessControl";
import { looksLikeOAuthAccessToken, verifyOAuthAccessToken } from "@/lib/oauth/jwt";
import { SESSION_COOKIE_NAME } from "@/lib/access/sessionCookie";

const excludeRegex = /^\/(_next\/static|_next\/image|.*\..*)/;

const PUBLIC_PREFIXES = [
    "/auth",
    "/api/auth/session",
    "/api/auth/google/callback",
    "/api/auth/onedrive/callback",
    "/api/oauth/token",
    "/docs",
];

function isPublicPath(pathname: string): boolean {
    return PUBLIC_PREFIXES.some(
        (prefix) => pathname === prefix || pathname.startsWith(prefix + "/"),
    );
}

type Credential = { uid: string; oauth: { clientId: string; scopes: string[] } | null };

async function resolveCredential(
    req: NextRequest,
    checkRevoked: boolean,
): Promise<Credential | null> {
    const authHeader = req.headers.get("authorization");
    const bearer = authHeader?.startsWith("Bearer ") ? authHeader.slice("Bearer ".length) : null;

    try {
        if (bearer && looksLikeOAuthAccessToken(bearer)) {
            const claims = verifyOAuthAccessToken(bearer);
            return {
                uid: claims.sub,
                oauth: { clientId: claims.cid, scopes: claims.scope.split(" ").filter(Boolean) },
            };
        }

        if (bearer) {
            const decoded = await auth.verifyIdToken(bearer, checkRevoked);
            return { uid: decoded.uid, oauth: null };
        }

        const sessionCookie = req.cookies.get(SESSION_COOKIE_NAME)?.value;
        if (sessionCookie) {
            // Revocation checks require a network request and make every dev request wait on Firebase.
            const decoded = await auth.verifySessionCookie(sessionCookie, checkRevoked);
            return { uid: decoded.uid, oauth: null };
        }
    } catch {
        return null;
    }

    return null;
}

function jsonError(status: number, error: string) {
    const response = NextResponse.json({ error }, { status });
    response.headers.set("Cache-Control", "no-store, max-age=0");
    return response;
}

export async function proxy(req: NextRequest) {
    const { pathname } = req.nextUrl;

    if (excludeRegex.test(pathname)) {
        return NextResponse.next();
    }

    if (isPublicPath(pathname)) {
        return NextResponse.next();
    }

    const isApi = pathname.startsWith("/api/");
    const credential = await resolveCredential(req, requiresRevocationCheck(pathname, req.method));

    if (!credential) {
        if (isApi) {
            return jsonError(401, "Missing or invalid credentials");
        }
        const signInUrl = new URL("/auth", req.url);
        signInUrl.searchParams.set("next", pathname);
        const response = NextResponse.redirect(signInUrl);
        response.headers.set("Cache-Control", "no-store, max-age=0");
        return response;
    }

    const { uid, oauth } = credential;

    if (isApi) {
        const requiredScopes = getRequiredScopesForApiPath(pathname);

        if (requiredScopes.length > 0) {
            const access = await assertAccess(uid, requiredScopes, {
                // Sensitive routes must not use a stale allow/deny decision.
                cacheTtl: requiresRevocationCheck(pathname, req.method) ? 0 : undefined,
            });
            if (access.status !== 200) {
                const response = NextResponse.json(access.body ?? { error: "Forbidden" }, {
                    status: access.status,
                });
                response.headers.set("Cache-Control", "no-store, max-age=0");
                return response;
            }
        }

        if (oauth) {
            // Third-party apps may only reach endpoints that have a defined,
            // grantable scope, AND only if that exact scope was granted.
            const leafScope = requiredScopes[0];
            if (!leafScope) {
                return jsonError(403, "This endpoint is not available to third-party apps");
            }
            if (!oauth.scopes.includes(leafScope)) {
                return jsonError(403, `Token is missing required scope: ${leafScope}`);
            }
        }

        const url = req.nextUrl.clone();

        const headers = new Headers(req.headers);
        headers.delete("x-schoolm8-uid");
        headers.set("x-schoolm8-uid", uid);
        headers.delete("x-schoolm8-oauth-client");
        headers.delete("x-schoolm8-oauth-scope");
        if (oauth) {
            headers.set("x-schoolm8-oauth-client", oauth.clientId);
            headers.set("x-schoolm8-oauth-scope", oauth.scopes.join(" "));
        }

        return NextResponse.rewrite(url, { request: { headers } });
    }

    // Third-party OAuth access tokens are API-only; they don't get to load pages.
    if (oauth) {
        return jsonError(403, "This credential cannot be used to load pages");
    }

    const pageKey = normalizePageKey(pathname);
    const pageAccess = await pageAccessControl(uid, pageKey);
    if (pageAccess.status !== 200) {
        const deniedUrl = new URL("/auth", req.url);
        deniedUrl.searchParams.set("error", "forbidden");
        const response = NextResponse.redirect(deniedUrl);
        response.headers.set("Cache-Control", "no-store, max-age=0");
        return response;
    }

    const response = NextResponse.next();
    response.headers.set("Cache-Control", "private, no-store, max-age=0");
    return response;
}
