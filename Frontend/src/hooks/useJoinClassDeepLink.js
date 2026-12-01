import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useJoinClass } from "./useClassSession";
import { showError, showSuccess } from "../utils/toast";

/**
 * When URL has ?joinBatch=<id>, call join API (marks attendance) then open meetLink.
 * Used by class reminder emails and in-app deep links.
 */
export default function useJoinClassDeepLink() {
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
        const result = await mutateAsync(batchId);
        const link = result?.meetLink;
        if (link) {
          window.open(link, "_blank", "noopener,noreferrer");
        }
        if (result?.status) {
          showSuccess(`Marked ${result.status}. Opening class meeting…`);
        } else {
          showSuccess("Opening class meeting…");
        }
        clearParam();
      } catch (err) {
        // Allow retry on the same joinBatch after a failed attempt
        handledRef.current = null;
        showError(
          err.response?.data?.message || err.message || "Could not join class"
        );
        clearParam();
      } finally {
        joiningRef.current = false;
      }
    })();
  }, [batchId, isPending, mutateAsync, setSearchParams]);
}
