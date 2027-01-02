import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FaArrowLeft } from "react-icons/fa";
import { BiLinkExternal, BiVideo, BiRefresh } from "react-icons/bi";
import { useJoinClass } from "../../../hooks/useClassSession";
import { getStudentLiveClass } from "../../../api/classSessionApi";
import Loader from "../../../components/common/Loader/Loader";
import { showError, showSuccess } from "../../../utils/toast";
import "./StudentClassroom.css";

const studentJoinInFlight = new Map();
let lastStudentJoinToast = { key: "", at: 0 };

function showStudentJoinErrorOnce(batchId, message) {
  const key = `${batchId}:${message}`;
  const now = Date.now();
  if (lastStudentJoinToast.key === key && now - lastStudentJoinToast.at < 800) {
    return;
  }
  lastStudentJoinToast = { key, at: now };
  showError(message);
}

export default function StudentClassroom() {
  const { batchId } = useParams();
  const navigate = useNavigate();
  const joinClassMutation = useJoinClass();

  const [meetLink, setMeetLink] = useState("");
  const [batchName, setBatchName] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [waitingForTrainer, setWaitingForTrainer] = useState(false);
  const [classEnded, setClassEnded] = useState(false);
  const [joining, setJoining] = useState(true);
  const openedRef = useRef(false);
  const successToastRef = useRef(false);

  const attemptJoin = useCallback(async ({ silent = false, shouldApply } = {}) => {
    if (!batchId) return;
    const apply = () => !shouldApply || shouldApply();
    if (!silent) {
      setJoining(true);
      setError("");
    }

    let request = studentJoinInFlight.get(batchId);
    if (!request) {
      request = joinClassMutation.mutateAsync(batchId).finally(() => {
        if (studentJoinInFlight.get(batchId) === request) {
          studentJoinInFlight.delete(batchId);
        }
      });
      studentJoinInFlight.set(batchId, request);
    }

    try {
      const result = await request;
      if (!apply()) return;
      const link = result?.meetLink || "";
      setMeetLink(link);
      setBatchName(result?.session?.batch?.name || "");
      setStatus(result?.status || "");
      setWaitingForTrainer(false);
      setClassEnded(false);
      setError("");
      if (!successToastRef.current) {
        successToastRef.current = true;
        showSuccess(
          result?.status
            ? `Attendance marked: ${result.status}`
            : "Joined class session"
        );
      }
      if (link && !openedRef.current) {
        openedRef.current = true;
        window.open(link, "_blank", "noopener,noreferrer");
      }
    } catch (err) {
      if (!apply()) return;
      const message =
        err.response?.data?.message || err.message || "Could not join class";
      const waiting =
        /has not started yet|wait for the trainer/i.test(String(message));
      const ended = Boolean(err.response?.data?.ended) || /class has ended/i.test(String(message));
      setWaitingForTrainer(waiting && !ended);
      setClassEnded(ended);
      setError(message);
      if (!waiting && !silent) {
        showStudentJoinErrorOnce(batchId, message);
      }
    } finally {
      if (apply()) setJoining(false);
    }
  }, [batchId, joinClassMutation]);

  useEffect(() => {
    let active = true;
    openedRef.current = false;
    successToastRef.current = false;
    attemptJoin({ shouldApply: () => active });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- join once per batch
  }, [batchId]);

  // While waiting for trainer, keep checking so class opens when session starts
  useEffect(() => {
    if (!waitingForTrainer || !batchId) return undefined;
    const timer = setInterval(() => {
      attemptJoin({ silent: true });
    }, 8_000);
    return () => clearInterval(timer);
  }, [waitingForTrainer, batchId, attemptJoin]);

  // After join, watch for trainer End Class so the student session also ends
  useEffect(() => {
    if (!batchId || waitingForTrainer || classEnded || joining || error) return undefined;
    const timer = setInterval(async () => {
      try {
        const live = await getStudentLiveClass(batchId);
        if (!live?.live) {
          setClassEnded(true);
          setMeetLink("");
          setError("This class has ended.");
        }
      } catch {
        /* keep the current classroom state if the status check fails */
      }
    }, 5_000);
    return () => clearInterval(timer);
  }, [batchId, waitingForTrainer, classEnded, joining, error]);

  const openMeet = () => {
    if (!meetLink) {
      showError("Google Meet link is not available");
      return;
    }
    window.open(meetLink, "_blank", "noopener,noreferrer");
  };

  if (joining && !waitingForTrainer) {
    return (
      <div className="student-classroom">
        <Loader message="Joining class & marking attendance…" />
      </div>
    );
  }

  if (classEnded) {
    return (
      <div className="student-classroom student-classroom--waiting">
        <button type="button" className="sc-back" onClick={() => navigate("/student-dashboard")}>
          <FaArrowLeft /> Back
        </button>
        <h1>Class ended</h1>
        <p>Your trainer ended this class. You can leave Google Meet now.</p>
      </div>
    );
  }

  if (waitingForTrainer) {
    return (
      <div className="student-classroom student-classroom--waiting">
        <button type="button" className="sc-back" onClick={() => navigate(-1)}>
          <FaArrowLeft /> Back
        </button>
        <h1>Waiting for trainer</h1>
        <p>
          Class session has not started yet. This page will update automatically
          when your trainer opens the classroom.
        </p>
        <button
          type="button"
          className="sc-open-meet"
          onClick={() => attemptJoin()}
          disabled={joinClassMutation.isPending}
        >
          <BiRefresh />
          {joinClassMutation.isPending ? "Checking…" : "Check again"}
        </button>
      </div>
    );
  }

  if (error) {
    return (
      <div className="student-classroom student-classroom--error">
        <button type="button" className="sc-back" onClick={() => navigate(-1)}>
          <FaArrowLeft /> Back
        </button>
        <h1>Could not join class</h1>
        <p>{error}</p>
        <button
          type="button"
          className="sc-open-meet"
          onClick={() => attemptJoin()}
          disabled={joinClassMutation.isPending}
        >
          <BiRefresh /> Try again
        </button>
      </div>
    );
  }

  return (
    <div className="student-classroom">
      <header className="sc-head">
        <button type="button" className="sc-back" onClick={() => navigate("/student-dashboard")}>
          <FaArrowLeft />
          <span>Dashboard</span>
        </button>
        <div className="sc-title">
          <p className="sc-kicker">Live class</p>
          <h1>{batchName || "Classroom"}</h1>
        </div>
        <span className={`sc-status ${status ? "is-marked" : ""}`}>
          {status ? `Attendance: ${status}` : "Session joined"}
        </span>
      </header>

      <div className="sc-meet sc-meet--google">
        <div className="sc-google-card">
          <BiVideo className="sc-google-icon" />
          <h2>Google Meet</h2>
          <p>
            Attendance is marked when you join from Progz (your login). Open Google Meet to enter
            the live class. Free Google Meet cannot be embedded inside the app.
          </p>
          <p className="sc-audio-hint">
            In Meet, allow the microphone and keep it unmuted so you and your trainer can hear each
            other. If Meet shows View only, leave the call and join again.
          </p>
          <button type="button" className="sc-open-meet" onClick={openMeet} disabled={!meetLink}>
            Open Google Meet <BiLinkExternal />
          </button>
          <p className="sc-link">Join from this page after your trainer starts class.</p>
        </div>
      </div>
    </div>
  );
}
