import { useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useJoinClass } from "./useClassSession";
import { showError, showSuccess } from "../utils/toast";

/**
 * When URL has ?joinBatch=<id>:
 * - Trainer → classroom (topics + Google Meet)
 * - Student → join API (marks attendance) then open Google Meet
 */
export default function useJoinClassDeepLink({ role = "student" } = {}) {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { mutateAsync, isPending } = useJoinClass();
  const handledRef = useRef(null);
  const joiningRef = useRef(false);

  const batchId = searchParams.get("joinBatch");

  useEffect(() => {
    if (!batchId || isPending || joiningRef.current) return;
    if (handledRef.current === batchId) return;

    handledRef.current = batchId;
    joiningRef.current = true;

    const clearParam = () => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.delete("joinBatch");
          return next;
        },
        { replace: true }
      );
    };

    (async () => {
      try {
        if (role === "trainer") {
          clearParam();
          navigate(`/trainer-dashboard/batches/${batchId}/classroom`, { replace: true });
          return;
        }

        const result = await mutateAsync(batchId);
        const link = result?.meetLink;
        if (link) {
          window.open(link, "_blank", "noopener,noreferrer");
        }
        if (result?.status) {
          showSuccess(`Marked ${result.status}. Opening Google Meet…`);
        } else {
          showSuccess("Opening Google Meet…");
        }
        clearParam();
      } catch (err) {
        handledRef.current = null;
        showError(
          err.response?.data?.message || err.message || "Couldn't join the class. Try again."
        );
        clearParam();
      } finally {
        joiningRef.current = false;
      }
    })();
  }, [batchId, isPending, mutateAsync, setSearchParams, navigate, role]);
}
