export const sessionCookieName = "pasa_sesion";
export const mfaChallengeCookieName = "pasa_mfa";

function readCookie(cookieHeader: string | undefined, cookieName: string): string | null {
  if (!cookieHeader) return null;
  for (const item of cookieHeader.split(";")) {
    const separator = item.indexOf("=");
    if (separator < 0 || item.slice(0, separator).trim() !== cookieName) continue;
    try {
      return decodeURIComponent(item.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

export function readSessionCookie(cookieHeader?: string): string | null { return readCookie(cookieHeader, sessionCookieName); }
export function readMfaChallengeCookie(cookieHeader?: string): string | null { return readCookie(cookieHeader, mfaChallengeCookieName); }
