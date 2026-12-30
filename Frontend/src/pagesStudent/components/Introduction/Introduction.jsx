import React, { useMemo } from "react";
import "./introduction.css";
import RichTextContent from "../../../components/common/RichTextEditor/RichTextContent";
import { isHtmlEmpty, sanitizeHtml } from "../../../components/common/RichTextEditor/richTextUtils";
import RecordingPlayer from "../../../components/common/RecordingPlayer/RecordingPlayer";
import { formatLessonNotes, notesNeedStructuredLayout } from "../../../utils/formatLessonNotes";

const FileItem = ({ name, url }) => {
  const handleDownload = async () => {
    if (!url) return;

    // For Cloudinary URLs, use the fl_attachment flag to force the browser to download the file
    if (url.includes("res.cloudinary.com") && url.includes("/upload/")) {
      const downloadUrl = url.replace("/upload/", "/upload/fl_attachment/");
      // Using an anchor with download attribute as a secondary trigger
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.setAttribute("download", name || "file");
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      return;
    }

    // Generic fetch-based download for other sources
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = blobUrl;
      link.download = name || "Material-File";
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.URL.revokeObjectURL(blobUrl);
    } catch {
      // Fallback if fetch is blocked by CORS
      window.open(url, "_blank");
    }
  };

  const handleExternalLink = () => {
    if (!url) return;

    const lowerUrl = url.toLowerCase();
    const officeExtensions = [".doc", ".docx", ".xls", ".xlsx", ".ppt", ".pptx"];
    const isOfficeFile = officeExtensions.some(ext => lowerUrl.endsWith(ext) || lowerUrl.includes(ext + "?"));

    if (isOfficeFile) {
      // Use Microsoft Office Online Viewer to preview office documents without downloading
      window.open(`https://view.officeapps.live.com/op/view.aspx?src=${encodeURIComponent(url)}`, "_blank");
    } else {
      // Open in a new tab directly for images, PDFs, etc.
      window.open(url, "_blank");
    }
  };

  return (
    <div className="file-box">
      <div className="file-left">
        {/* Link Icon */}
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none"
          stroke="#444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M10 13a5 5 0 0 0 7.54.54l1-1a5 5 0 0 0-7.07-7.07l-1 1" />
          <path d="M14 11a5 5 0 0 0-7.54-.54l-1 1a5 5 0 0 0 7.07 7.07l1-1" />
        </svg>

        <div>
          <div className="file-name">{name}</div>
          <div className="file-sub">res.cloudinary.com</div>
        </div>
      </div>

      <div className="file-actions">
        {/* Download Icon */}
        <button className="icon-btn" onClick={handleDownload} title="Download">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none"
            stroke="#1E8F45" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M12 3v14" />
            <polyline points="6 12 12 18 18 12" />
            <path d="M5 21h14a2 2 0 0 0 2-2v-1" />
          </svg>
        </button>

        {/* External Icon */}
        <button className="icon-btn" onClick={handleExternalLink} title="Open in new tab">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none"
            stroke="#000" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
            <polyline points="15 3 21 3 21 9" />
            <line x1="10" y1="14" x2="21" y2="3" />
          </svg>
        </button>
      </div>
    </div>
  );
};

function LessonNotesBody({ html }) {
  const safeHtml = useMemo(() => sanitizeHtml(html), [html]);
  const structured = notesNeedStructuredLayout(safeHtml);
  const blocks = useMemo(
    () => (structured ? formatLessonNotes(safeHtml) : []),
    [safeHtml, structured]
  );

  if (!structured) {
    return <RichTextContent html={safeHtml} className="lesson-notes-rich" />;
  }

  if (!blocks.length) {
    return <p className="lesson-notes-empty">Notes will appear here when your trainer adds them.</p>;
  }

  return (
    <article className="lesson-notes-body">
      {blocks.map((block, index) => {
        if (block.type === "title") {
          return <h3 key={`title-${index}`} className="lesson-notes-title">{block.text}</h3>;
        }
        if (block.type === "label") {
          return <p key={`label-${index}`} className="lesson-notes-label">{block.text}</p>;
        }
        if (block.type === "code") {
          return (
            <pre key={`code-${index}`} className="lesson-notes-code">
              <code>{block.text}</code>
            </pre>
          );
        }
        if (block.type === "list") {
          return (
            <ul key={`list-${index}`} className="lesson-notes-list">
              {block.items.map((item) => <li key={item}>{item}</li>)}
            </ul>
          );
        }
        return <p key={`p-${index}`} className="lesson-notes-p">{block.text}</p>;
      })}
    </article>
  );
}

const Introduction = ({ sectionData, courseName, moduleName, canDownload = false, embedded = false }) => {
  if (!sectionData) return <div className="p-5">Loading lesson data...</div>;

  // Extract data with fallbacks
  const {
    title,
    sectionName,
    notes,
    learningMaterialNotes,
    learningMaterialFile = [],
    learningMaterialFiles = [],
    codeChallengeInstructions,
    codeChallengeFile = [],
    codeChallengeFiles = [],
    videos = [],
    videoReferences = []
  } = sectionData;

  const displayTitle = sectionName || title || "Lesson";
  const notesHtml = learningMaterialNotes || notes || "";
  const challengeHtml = codeChallengeInstructions || "";

  // Handle inconsistent naming (API vs Frontend conventions)
  const materials = learningMaterialFiles.length > 0 ? learningMaterialFiles : learningMaterialFile;
  const challengeFiles = codeChallengeFiles.length > 0 ? codeChallengeFiles : codeChallengeFile;
  const classVideos = videos.length > 0 ? videos : videoReferences;
  const recordingsLocked = Boolean(sectionData.recordingsLocked);
  const allowDownload = Boolean(canDownload || sectionData.canDownloadRecordings);

  return (
    <div className="intro-container">

      {embedded ? null : (
        <>
          <p className="breadcrumb">
            My Courses / {courseName} / <strong>{moduleName}</strong>
          </p>
          <h1 className="intro-title">{displayTitle}</h1>
        </>
      )}

      <section className="lesson-block lesson-block--recording">
        <header className="lesson-block-head">
          <span className="lesson-block-icon" aria-hidden="true">
            <i className="bi bi-camera-video-fill"></i>
          </span>
          <div>
            <h2>Class recording</h2>
            <p>{classVideos.length ? "Watch the class first, then read the notes." : "The class video will appear here after it is uploaded."}</p>
          </div>
        </header>

        {recordingsLocked ? (
          <p className="lesson-notes-empty recordings-locked">
            Recordings are available for this lesson, but your account does not have access yet.
            Ask your admin to enable Class recordings permission.
          </p>
        ) : classVideos.length > 0 ? (
          <div className="lesson-recordings-stack">
            {classVideos.map((video, index) => {
              const url = typeof video === "string" ? video : video?.url;
              if (!url) return null;
              return (
                <RecordingPlayer
                  key={`${url}-${index}`}
                  video={url}
                  title={typeof video === "object" && video.title ? video.title : `Class recording ${index + 1}`}
                  canDownload={allowDownload}
                />
              );
            })}
          </div>
        ) : (
          <p className="lesson-notes-empty">No recording for this topic yet.</p>
        )}
      </section>

      <section className="lesson-block lesson-block--notes">
        <header className="lesson-block-head">
          <span className="lesson-block-icon" aria-hidden="true">
            <i className="bi bi-journal-text"></i>
          </span>
          <div>
            <h2>Notes</h2>
            <p>Read the class notes after the recording.</p>
          </div>
        </header>

        {isHtmlEmpty(notesHtml) ? (
          <p className="lesson-notes-empty">Notes will appear here when your trainer adds them.</p>
        ) : (
          <LessonNotesBody html={notesHtml} />
        )}

        {materials.length > 0 ? (
          <div className="lesson-notes-files">
            <p className="lesson-notes-files-label">Study files</p>
            <div className="file-row">
              {materials.map((file, index) => (
                <FileItem
                  key={index}
                  name={typeof file === "string" ? "Material File" : (file.name || file.fileName || file.originalName || "Material File")}
                  url={typeof file === "string" ? file : file.url}
                />
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {embedded ? null : (
      <>
      <section className="lesson-block">
        <header className="lesson-block-head">
          <span className="lesson-block-icon" aria-hidden="true">
            <i className="bi bi-code-slash"></i>
          </span>
          <div>
            <h2>Code Challenge</h2>
            <p>Practice after you finish the recording and notes.</p>
          </div>
        </header>

        {isHtmlEmpty(challengeHtml) ? (
          <p className="lesson-notes-empty">No instructions provided.</p>
        ) : (
          <RichTextContent html={challengeHtml} className="lesson-notes-rich" />
        )}

        {challengeFiles.length > 0 ? (
          <div className="lesson-notes-files">
            <div className="file-row">
              {challengeFiles.map((file, index) => (
                <FileItem
                  key={index}
                  name={typeof file === "string" ? "Challenge File" : (file.name || file.fileName || "Challenge File")}
                  url={typeof file === "string" ? file : file.url}
                />
              ))}
            </div>
          </div>
        ) : null}
      </section>
      </>
      )}

    </div>
  );
};

export default Introduction;
