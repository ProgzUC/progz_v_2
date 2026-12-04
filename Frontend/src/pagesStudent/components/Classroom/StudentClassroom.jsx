import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { FaArrowLeft } from "react-icons/fa";
import { BiLinkExternal, BiVideo } from "react-icons/bi";
import { useJoinClass } from "../../../hooks/useClassSession";
import Loader from "../../../components/common/Loader/Loader";
import { showError, showSuccess } from "../../../utils/toast";
import "./StudentClassroom.css";

export default function StudentClassroom() {
  const { batchId } = useParams();
  const navigate = useNavigate();
  const joinClassMutation = useJoinClass();

  const [meetLink, setMeetLink] = useState("");
  const [batchName, setBatchName] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [joining, setJoining] = useState(true);
  const joinedRef = useRef(false);
  const openedRef = useRef(false);

  useEffect(() => {
    if (!batchId || joinedRef.current || joinClassMutation.isPending) return;
    joinedRef.current = true;
    setJoining(true);
    setError("");

    (async () => {
      try {
        const result = await joinClassMutation.mutateAsync(batchId);
        const link = result?.meetLink || "";
        setMeetLink(link);
        setBatchName(result?.session?.batch?.name || "");
        setStatus(result?.status || "");
        showSuccess(
          result?.status
            ? `Attendance marked: ${result.status}`
            : "Joined class session"
        );
        if (link && !openedRef.current) {
          openedRef.current = true;
          window.open(link, "_blank", "noopener,noreferrer");
        }
      } catch (err) {
        joinedRef.current = false;
        setError(
          err.response?.data?.message || err.message || "Could not join class"
        );
      } finally {
        setJoining(false);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- join once on mount
  }, [batchId]);

  const openMeet = () => {
    if (!meetLink) {
      showError("Google Meet link is not available");
      return;
    }
    window.open(meetLink, "_blank", "noopener,noreferrer");
  };

  if (joining) {
    return (
      <div className="student-classroom">
        <Loader message="Joining class & marking attendance…" />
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
          <button type="button" className="sc-open-meet" onClick={openMeet} disabled={!meetLink}>
            Open Google Meet <BiLinkExternal />
          </button>
          {meetLink ? <p className="sc-link">{meetLink}</p> : null}
        </div>
      </div>
    </div>
  );
}
