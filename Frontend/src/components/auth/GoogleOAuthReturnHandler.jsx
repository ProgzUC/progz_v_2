import { useEffect, useRef } from "react";
import { exchangeGoogleOAuthCode } from "../../api/googleApi";
import { getAuthData } from "../../utils/authStorage";

/**
 * Completes Google OAuth when Google redirects back to the SPA origin
 * with ?code=&state= (must match the OAuth client redirect URI).
 */
export default function GoogleOAuthReturnHandler() {
  const started = useRef(false);

  useEffect(() => {
    if (started.current) return;
    const params = new URLSearchParams(window.location.search);
    const code = params.get("code");
    const state = params.get("state");
    if (!code || !state) return;

    started.current = true;
    const { isAuthenticated } = getAuthData();
    if (!isAuthenticated) {
      window.location.replace("/login?google=error");
      return;
    }

    exchangeGoogleOAuthCode({ code, state })
      .then((result) => {
        const returnTo = result?.returnTo || "/";
        const join = returnTo.includes("?") ? "&" : "?";
        window.location.replace(`${returnTo}${join}google=connected`);
      })
      .catch(() => {
        window.location.replace("/login?google=error");
      });
  }, []);

  return null;
}
