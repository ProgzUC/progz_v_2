import React from "react";
import { getVideoEmbedUrl } from "../../../utils/videoUrl";
import "./RecordingPlayer.css";

function videoUrlOf(video) {
    if (!video) return "";
    return typeof video === "string" ? video : video.url || video.previewUrl || "";
}

export default function RecordingPlayer({
    video,
    title = "Class recording",
    canDownload = false,
    compact = false,
}) {
    const url = videoUrlOf(video);
    const embedUrl = getVideoEmbedUrl(url);
    const fileName =
        (typeof video === "object" && (video.name || video.fileName || video.title)) ||
        title;

    const handleDownload = async () => {
        if (!url || !canDownload) return;
        try {
            const response = await fetch(url);
            const blob = await response.blob();
            const blobUrl = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = blobUrl;
            link.download = fileName;
            document.body.appendChild(link);
            link.click();
            document.body.removeChild(link);
            window.URL.revokeObjectURL(blobUrl);
        } catch {
            window.open(url, "_blank", "noopener,noreferrer");
        }
    };

    if (!url) {
        return <p className="rp-empty">No recording available for this class.</p>;
    }

    return (
        <div className={`rp-player ${compact ? "rp-player--compact" : ""}`}>
            <div className="rp-frame-wrap">
                {embedUrl ? (
                    <iframe
                        className="rp-frame"
                        src={embedUrl}
                        title={title}
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                        allowFullScreen
                    />
                ) : (
                    <div className="rp-fallback">
                        <i className="bi bi-camera-video" aria-hidden="true"></i>
                        <p>This recording cannot be previewed here.</p>
                    </div>
                )}
            </div>
            <div className="rp-meta">
                <div>
                    <p className="rp-title">{title}</p>
                    <p className="rp-hint">Playing inside Progz</p>
                </div>
                {canDownload ? (
                    <button type="button" className="rp-download" onClick={handleDownload}>
                        <i className="bi bi-download" aria-hidden="true"></i>
                        Download
                    </button>
                ) : null}
            </div>
        </div>
    );
}
