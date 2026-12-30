import { useEffect, useState } from "react";
import {
  disconnectGoogleOAuth,
  fetchGoogleOAuthStatus,
  startGoogleOAuth,
} from "../../../api/googleApi";
import { showError, showSuccess } from "../../../utils/toast";
import "./GoogleConnectCard.css";

export default function GoogleConnectCard({
  title = "Google account",
  description,
  returnTo,
  connectLabel = "Connect Google account",
}) {
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    try {
      const data = await fetchGoogleOAuthStatus();
      setStatus(data);
    } catch (error) {
      setStatus({ connected: false, configured: false });
      showError(error.response?.data?.message || "Couldn't load the Google connection. Try again.");
    }
  };

  useEffect(() => {
    load();
    const params = new URLSearchParams(window.location.search);
    if (params.get("google") === "connected") {
      showSuccess("Google account connected");
    }
    if (params.get("google") === "error") {
      showError("Google account connection failed");
    }
  }, []);

  const handleConnect = async () => {
    try {
      setBusy(true);
      const data = await startGoogleOAuth(returnTo);
      if (!data?.url) throw new Error("Google login URL missing");
      window.location.href = data.url;
    } catch (error) {
      showError(error.response?.data?.message || error.message || "Couldn't connect Google. Try again.");
      setBusy(false);
    }
  };

  const handleDisconnect = async () => {
    try {
      setBusy(true);
      await disconnectGoogleOAuth();
      showSuccess("Google account disconnected");
      await load();
    } catch (error) {
      showError(error.response?.data?.message || "Couldn't disconnect Google. Try again.");
    } finally {
      setBusy(false);
    }
  };

  const connected = Boolean(status?.connected);

  return (
    <section className="google-connect-card">
      <div className="google-connect-copy">
        <h3>{title}</h3>
        <p>{description}</p>
        {connected ? (
          <p className="google-connect-status is-on">
            Connected as <strong>{status.googleEmail}</strong>
          </p>
        ) : (
          <p className="google-connect-status">Not connected</p>
        )}
        {status?.needsReconnect ? (
          <p className="google-connect-warn">
            {status.expectedOrganizerEmail &&
            status.googleEmail &&
            status.googleEmail !== status.expectedOrganizerEmail
              ? `Connect ${status.expectedOrganizerEmail} so Progz can create batch Meet links from that account.`
              : "Reconnect Google and allow Meet + Drive access so Progz can create meetings and fetch recordings."}
          </p>
        ) : null}
        {status && status.configured === false ? (
          <p className="google-connect-warn">Google OAuth is not configured on the server.</p>
        ) : null}
      </div>
      <div className="google-connect-actions">
        {connected ? (
          <>
            {status?.needsReconnect ? (
              <button type="button" className="google-connect-btn" onClick={handleConnect} disabled={busy}>
                Reconnect Google
              </button>
            ) : null}
            <button type="button" className="google-connect-btn is-secondary" onClick={handleDisconnect} disabled={busy}>
              Disconnect
            </button>
          </>
        ) : (
          <button type="button" className="google-connect-btn" onClick={handleConnect} disabled={busy || status?.configured === false}>
            {connectLabel}
          </button>
        )}
      </div>
    </section>
  );
}
