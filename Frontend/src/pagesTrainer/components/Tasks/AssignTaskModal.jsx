import React, { useEffect, useMemo, useState } from "react";
import "./AssignTaskModal.css";
import { useCreateAssignment } from "../../../hooks/useAssignments";
import { uploadToCloudinary } from "../../../utils/cloudinary";
import { showError, showSuccess } from "../../../utils/toast";
import { getErrorMessage } from "../../../utils/apiError";

const tomorrowLocal = () => {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  d.setHours(23, 59, 0, 0);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function AssignTaskModal({ open, onClose, batchId, students = [] }) {
  const createMutation = useCreateAssignment();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [dueAt, setDueAt] = useState(tomorrowLocal);
  const [referenceLink, setReferenceLink] = useState("");
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [files, setFiles] = useState([]);
  const [uploading, setUploading] = useState(false);

  const studentList = useMemo(
    () => (Array.isArray(students) ? students : []).filter((s) => s?._id),
    [students]
  );

  useEffect(() => {
    if (!open) return;
    setTitle("");
    setDescription("");
    setDueAt(tomorrowLocal());
    setReferenceLink("");
    setFiles([]);
    setSelectedIds(new Set(studentList.map((s) => String(s._id))));
  }, [open, studentList]);

  if (!open) return null;

  const allSelected =
    studentList.length > 0 && selectedIds.size === studentList.length;

  const toggleAll = () => {
    if (allSelected) setSelectedIds(new Set());
    else setSelectedIds(new Set(studentList.map((s) => String(s._id))));
  };

  const toggleOne = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const onPickFiles = async (e) => {
    const picked = Array.from(e.target.files || []);
    if (!picked.length) return;
    setUploading(true);
    try {
      const uploaded = [];
      for (const file of picked) {
        const result = await uploadToCloudinary(file, "assignments");
        uploaded.push({
          url: result.url || result.secure_url,
          publicId: result.publicId || result.public_id || "",
          fileType: result.fileType || file.type || "",
          originalName: result.originalName || file.name,
        });
      }
      setFiles((prev) => [...prev, ...uploaded].slice(0, 5));
      showSuccess("Attachment uploaded");
    } catch (err) {
      showError(getErrorMessage(err, "Upload failed"));
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  const handlePublish = async () => {
    if (!title.trim()) return showError("Task title is required");
    if (!dueAt) return showError("Due date is required");
    if (selectedIds.size === 0) return showError("Select at least one student");

    try {
      await createMutation.mutateAsync({
        title: title.trim(),
        description: description.trim(),
        batchId,
        dueAt: new Date(dueAt).toISOString(),
        referenceLinks: referenceLink.trim() ? [referenceLink.trim()] : [],
        attachments: files,
        studentIds: Array.from(selectedIds),
      });
      showSuccess("Task published to students");
      onClose?.();
    } catch (err) {
      showError(getErrorMessage(err, "Could not publish task"));
    }
  };

  return (
    <div className="assign-task-overlay" role="dialog" aria-modal="true">
      <div className="assign-task-modal">
        <header className="assign-task-header">
          <div>
            <p className="assign-task-kicker">Tasks &amp; Assignments</p>
            <h2>Assign task</h2>
          </div>
          <button type="button" className="assign-task-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </header>

        <div className="assign-task-body">
          <label className="assign-field">
            <span>Task title</span>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. JavaScript Array Methods"
            />
          </label>

          <label className="assign-field">
            <span>Description / instructions</span>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What should students complete?"
            />
          </label>

          <div className="assign-grid-2">
            <label className="assign-field">
              <span>Due date</span>
              <input
                type="datetime-local"
                value={dueAt}
                onChange={(e) => setDueAt(e.target.value)}
              />
            </label>
            <label className="assign-field">
              <span>Reference link (optional)</span>
              <input
                value={referenceLink}
                onChange={(e) => setReferenceLink(e.target.value)}
                placeholder="YouTube / docs URL"
              />
            </label>
          </div>

          <div className="assign-field">
            <span>Attachments (ZIP / PDF / images)</span>
            <input type="file" multiple onChange={onPickFiles} disabled={uploading} />
            {files.length > 0 && (
              <ul className="assign-file-list">
                {files.map((f) => (
                  <li key={f.url}>
                    {f.originalName || "File"}
                    <button
                      type="button"
                      onClick={() => setFiles((prev) => prev.filter((x) => x.url !== f.url))}
                    >
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="assign-students">
            <div className="assign-students-head">
              <strong>Students</strong>
              <label className="assign-check">
                <input type="checkbox" checked={allSelected} onChange={toggleAll} />
                Select all ({studentList.length})
              </label>
            </div>
            <div className="assign-students-list">
              {studentList.map((s) => {
                const id = String(s._id);
                return (
                  <label key={id} className="assign-check">
                    <input
                      type="checkbox"
                      checked={selectedIds.has(id)}
                      onChange={() => toggleOne(id)}
                    />
                    <span>
                      {s.name || "Student"}
                      <small>{s.email}</small>
                    </span>
                  </label>
                );
              })}
              {studentList.length === 0 && <p>No students in this batch.</p>}
            </div>
          </div>
        </div>

        <footer className="assign-task-footer">
          <button type="button" className="btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={handlePublish}
            disabled={createMutation.isPending || uploading}
          >
            {createMutation.isPending ? "Publishing…" : "Publish task"}
          </button>
        </footer>
      </div>
    </div>
  );
}
