import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useTrainerBatchDetails } from "../../../hooks/useBatches";
import { useJoinClass } from "../../../hooks/useClassSession";
import Loader from "../../../components/common/Loader/Loader";
import TrainerStatus from "../TrainerStatus";
import { showError, showSuccess } from "../../../utils/toast";

/**
 * Classroom route is a Meet launcher only.
 * Topics / Attendance live in Meet → Activities → Progz (not this page).
 */
export default function TrainerClassroom() {
  const { batchId } = useParams();
  const navigate = useNavigate();
  const { data: batch, isLoading, isError, refetch } = useTrainerBatchDetails(batchId);
  const joinClassMutation = useJoinClass();
  const [status, setStatus] = useState("Starting class…");
  const startedRef = useRef(false);

  const openMeetPopup = (meetUrl) => {
    if (!meetUrl) {
      showError("No Google Meet link on this batch");
      return false;
    }
    if (/meet\.jit\.si/i.test(meetUrl)) {
      showError("This batch still has a Jitsi link. Ask admin to set a Google Meet URL.");
      return false;
    }

    const availW = window.screen.availWidth || window.screen.width || 1280;
    const availH = window.screen.availHeight || window.screen.height || 800;
    const width = Math.min(1100, Math.round(availW * 0.7));
    const height = Math.min(720, Math.round(availH * 0.7));
    const left = Math.max(0, Math.round((availW - width) / 2) + (window.screenX || 0));
    const top = Math.max(0, Math.round((availH - height) / 2) + (window.screenY || 0));
    const features = [
      `width=${width}`,
      `height=${height}`,
      `left=${left}`,
      `top=${top}`,
      "popup=yes",
      "menubar=no",
      "toolbar=no",
      "location=no",
      "status=no",
      "resizable=yes",
      "scrollbars=yes",
    ].join(",");

    const popup = window.open("about:blank", `progzMeet_${Date.now()}`, features);
    if (!popup) {
      showError("Popup blocked — allow popups for Progz, then open class again");
      return false;
    }
    try {
      popup.opener = null;
      popup.location.replace(meetUrl);
    } catch {
      popup.location.href = meetUrl;
    }
    return true;
  };

  useEffect(() => {
    if (!batchId || startedRef.current || joinClassMutation.isPending) return;
    startedRef.current = true;

    (async () => {
      try {
        setStatus("Starting class session…");
        const result = await joinClassMutation.mutateAsync(batchId);
        const meetUrl = result?.meetLink || batch?.meetLink || "";
        setStatus("Opening Google Meet…");
        const opened = openMeetPopup(meetUrl);
        if (opened) {
          showSuccess("Meet opened — use Activities → Progz for Topics");
        }
        navigate(`/trainer-dashboard/batches/${batchId}`, { replace: true });
      } catch (err) {
        startedRef.current = false;
        showError(err.response?.data?.message || err.message || "Could not start class");
        setStatus("Could not start class");
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- launch once
  }, [batchId, batch?.meetLink]);

  if (isLoading) return <Loader message="Opening class…" />;
  if (isError || !batch) {
    return (
      <TrainerStatus
        message="Classroom could not be loaded."
        onRetry={() => refetch()}
        onBack={() => navigate("/trainer-dashboard/batches")}
        backLabel="Back to batches"
      />
    );
  }

  return <Loader message={status} />;
}
