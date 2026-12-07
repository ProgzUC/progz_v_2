import { useEffect, useState } from "react";
import { meet } from "@googleworkspace/meet-addons/meet.addons";
import "./MeetAddon.css";

const CLOUD_PROJECT_NUMBER = String(
  import.meta.env.VITE_MEET_ADDON_CLOUD_PROJECT_NUMBER || "4751568202"
).trim();

/**
 * Minimal main-stage page required by Meet Add-ons SDK.
 * Topics/Attendance stay in the side panel — this only signals load complete.
 */
export default function MeetAddonMainStage() {
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!CLOUD_PROJECT_NUMBER) {
        setError("Missing VITE_MEET_ADDON_CLOUD_PROJECT_NUMBER");
        return;
      }
      try {
        const session = await meet.addon.createAddonSession({
          cloudProjectNumber: CLOUD_PROJECT_NUMBER,
        });
        await session.createMainStageClient();
        if (!cancelled) setReady(true);
      } catch (err) {
        if (!cancelled) setError(err?.message || "Meet main stage init failed");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="ma-root ma-mainstage">
      <strong>Progz</strong>
      <p>{ready ? "Use the side panel for Topics and Attendance." : error || "Loading…"}</p>
    </div>
  );
}
