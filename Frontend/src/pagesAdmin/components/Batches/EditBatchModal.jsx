import React, { useMemo, useState } from "react";
import { useBatch, useUpdateBatch } from "../../../hooks/useBatches";
import { useCourse } from "../../../hooks/useCourses";
import { useAllUsers } from "../../../hooks/useAdminUsers";
import { getErrorMessage } from "../../../utils/apiError";
import {
    hydrateBatchForm,
    emptyTrainerRow,
    toBatchApiPayload,
    isTrainerRole,
    isStudentRole,
} from "../../../features/batches/batchFormState";
import CourseMultiSelect from "./CourseMultiSelect";
import AppSelect from "../../../components/common/AppSelect/AppSelect";
import ModalPortal from "../../../components/common/ModalPortal";
import Loader from "../../../components/common/Loader/Loader";
import "../Modal.css";
import "../EnrollStudent/EnrollStudents.css";

import { showError, showSuccess } from "../../../utils/toast";

const EditBatchForm = ({ onClose, batch, coursesList, weekDays }) => {
    const { mutate: updateBatchMutation, isPending: isSaving } = useUpdateBatch();
    const { data: users } = useAllUsers();

    const usersArray = useMemo(() => (Array.isArray(users) ? users : []), [users]);
    const instructorsList = useMemo(() => usersArray.filter(isTrainerRole), [usersArray]);
    const studentsList = useMemo(() => usersArray.filter(isStudentRole), [usersArray]);

    const [batchData, setBatchData] = useState(() => hydrateBatchForm(batch));
    const [studentSearch, setStudentSearch] = useState("");

    const primaryCourseId = batchData.courseIds[0] || "";
    const { data: selectedCourse } = useCourse(primaryCourseId);

    const handleChange = (e) => {
        const { name, value } = e.target;
        if (name === "startTime" || name === "endTime") {
            setBatchData(prev => ({
                ...prev,
                classTiming: { ...prev.classTiming, [name]: value }
            }));
        } else {
            setBatchData(prev => ({ ...prev, [name]: value }));
        }
    };

    const handleCourseToggle = (courseId) => {
        setBatchData(prev => {
            const id = String(courseId);
            const exists = prev.courseIds.includes(id);
            const courseIds = exists
                ? prev.courseIds.filter((c) => c !== id)
                : [...prev.courseIds, id];
            // Clear module assignments if primary course changes
            const primaryChanged = (courseIds[0] || "") !== (prev.courseIds[0] || "");
            return {
                ...prev,
                courseIds,
                trainers: primaryChanged
                    ? prev.trainers.map((t) => ({ ...t, assignedModules: [] }))
                    : prev.trainers,
            };
        });
    };

    const allCoursesSelected =
        coursesList.length > 0 &&
        coursesList.every((c) => batchData.courseIds.includes(String(c._id)));

    const handleToggleAllCourses = () => {
        setBatchData(prev => ({
            ...prev,
            courseIds: allCoursesSelected ? [] : coursesList.map((c) => String(c._id)),
            trainers: prev.trainers.map((t) => ({ ...t, assignedModules: [] })),
        }));
    };

    const handleDayToggle = (day) => {
        setBatchData(prev => {
            const newDays = prev.daysOfWeek.includes(day)
                ? prev.daysOfWeek.filter(d => d !== day)
                : [...prev.daysOfWeek, day];
            return { ...prev, daysOfWeek: newDays };
        });
    };

    const allDaysSelected = weekDays.every(day => batchData.daysOfWeek.includes(day));

    const handleToggleAllDays = () => {
        setBatchData(prev => ({
            ...prev,
            daysOfWeek: allDaysSelected ? [] : [...weekDays]
        }));
    };

    const addTrainerRow = () => {
        setBatchData(prev => ({
            ...prev,
            trainers: [...prev.trainers, emptyTrainerRow()]
        }));
    };

    const removeTrainerRow = (index) => {
        setBatchData(prev => ({
            ...prev,
            trainers: prev.trainers.filter((_, i) => i !== index)
        }));
    };

    const updateTrainer = (index, field, value) => {
        setBatchData(prev => {
            const updatedTrainers = prev.trainers.map((t, i) =>
                i === index ? { ...t, [field]: value } : t
            );
            return { ...prev, trainers: updatedTrainers };
        });
    };

    const toggleTrainerModule = (tIndex, mIndex) => {
        setBatchData(prev => {
            const updatedTrainers = prev.trainers.map((t, i) => {
                if (i !== tIndex) return t;

                const currentModules = t.assignedModules || [];
                let newModules;
                if (currentModules.includes(mIndex)) {
                    newModules = currentModules.filter(m => m !== mIndex);
                } else {
                    newModules = [...currentModules, mIndex];
                }
                return { ...t, assignedModules: newModules };
            });
            return { ...prev, trainers: updatedTrainers };
        });
    };

    const isModuleAssignedToOther = (currentTrainerIndex, moduleIndex) => {
        return batchData.trainers.some((trainer, idx) =>
            idx !== currentTrainerIndex &&
            (trainer.assignedModules || []).includes(moduleIndex)
        );
    };

    const filteredStudents = useMemo(() => {
        const q = studentSearch.trim().toLowerCase();
        if (!q) return studentsList;
        return studentsList.filter((s) =>
            String(s.name || "").toLowerCase().includes(q) ||
            String(s.email || "").toLowerCase().includes(q)
        );
    }, [studentsList, studentSearch]);

    const toggleStudent = (studentId) => {
        const id = String(studentId);
        setBatchData((prev) => {
            const has = prev.students.includes(id);
            return {
                ...prev,
                students: has
                    ? prev.students.filter((sid) => sid !== id)
                    : [...prev.students, id],
            };
        });
    };

    const handleSubmit = () => {
        if (!batchData.name.trim()) {
            showError("Enter a batch name");
            return;
        }
        if (!batchData.courseIds.length) {
            showError("Choose at least one course");
            return;
        }
        if (!batchData.startDate || !batchData.endDate) {
            showError("Choose a start and an end date");
            return;
        }

        if (new Date(batchData.endDate) < new Date(batchData.startDate)) {
            showError("The end date must be after the start date");
            return;
        }

        if (!batchData.classTiming.startTime || !batchData.classTiming.endTime) {
            showError("Choose when the class starts and ends");
            return;
        }
        if (batchData.classTiming.endTime <= batchData.classTiming.startTime) {
            showError("The class must end after it starts");
            return;
        }

        if (batchData.daysOfWeek.length === 0) {
            showError("Choose at least one class day");
            return;
        }

        for (let i = 0; i < batchData.trainers.length; i++) {
            const t = batchData.trainers[i];
            if (!t.trainer) {
                showError(`Choose a trainer in row ${i + 1}`);
                return;
            }
            if (t.fromDate && t.toDate && new Date(t.toDate) < new Date(t.fromDate)) {
                showError(`Trainer ${i + 1}: the end date must be after the start date`);
                return;
            }
        }

        const payload = toBatchApiPayload(batchData, {
            includeStatus: true,
            includeStudents: true,
        });

        if (!payload.trainers.length && batchData.trainers.length > 0) {
            showError("Choose the trainers again. The earlier choice was lost.");
            return;
        }

        updateBatchMutation({ batchId: batch._id || batch.id, batchData: payload }, {
            onSuccess: () => {
                showSuccess("Batch saved");
                onClose();
            },
            onError: (err) => {
                showError(getErrorMessage(err, "Couldn't update the batch. Try again."));
            }
        });
    };

    return (
        <ModalPortal>
        <div className="admin-modal-overlay" onClick={onClose} role="presentation">
            <div
                className="modal-content"
                style={{ maxWidth: "800px", maxHeight: "90vh", overflowY: "auto" }}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="edit-batch-title"
            >
                <div className="modal-header">
                    <h3 id="edit-batch-title" className="modal-title">Edit batch</h3>
                    <button
                        type="button"
                        className="modal-close-btn"
                        onClick={onClose}
                        aria-label="Close"
                        title="Close"
                    >
                        ×
                    </button>
                </div>

                <div className="modal-field">
                    <label className="modal-label">Batch name</label>
                    <input
                        name="name"
                        className="modal-input"
                        value={batchData.name}
                        onChange={handleChange}
                        placeholder="e.g. FSD-Morning-01"
                    />
                </div>

                <div className="modal-field">
                    <label className="modal-label">Courses</label>
                    <CourseMultiSelect
                        coursesList={coursesList}
                        selectedIds={batchData.courseIds}
                        onToggle={handleCourseToggle}
                        onToggleAll={handleToggleAllCourses}
                    />
                </div>

                <div className="input-grid-2">
                    <div className="modal-field">
                        <label className="modal-label">Start date</label>
                        <input
                            type="date"
                            name="startDate"
                            className="modal-input"
                            value={batchData.startDate}
                            onChange={handleChange}
                        />
                    </div>
                    <div className="modal-field">
                        <label className="modal-label">End date</label>
                        <input
                            type="date"
                            name="endDate"
                            className="modal-input"
                            value={batchData.endDate}
                            onChange={handleChange}
                        />
                    </div>
                </div>

                <div className="input-grid-2">
                    <div className="modal-field">
                        <label className="modal-label">Start time</label>
                        <input
                            type="time"
                            name="startTime"
                            className="modal-input"
                            value={batchData.classTiming.startTime}
                            onChange={handleChange}
                        />
                    </div>
                    <div className="modal-field">
                        <label className="modal-label">End time</label>
                        <input
                            type="time"
                            name="endTime"
                            className="modal-input"
                            value={batchData.classTiming.endTime}
                            onChange={handleChange}
                        />
                    </div>
                </div>

                <div className="modal-field">
                    <label className="modal-label">Status</label>
                    <AppSelect
                        name="status"
                        className="modal-input"
                        value={batchData.status}
                        onChange={handleChange}
                        aria-label="Status"
                        options={[
                            { value: "active", label: "Active" },
                            { value: "completed", label: "Completed" },
                            { value: "upcoming", label: "Upcoming" },
                        ]}
                    />
                </div>

                <div className="modal-field">
                    <label className="modal-label">Google Meet link</label>
                    <input
                        name="meetLink"
                        className="modal-input"
                        placeholder="Leave blank to create one"
                        value={batchData.meetLink}
                        onChange={handleChange}
                    />
                </div>

                <div className="modal-field">
                    <label className="modal-label">Days</label>
                    <div className="days-checkbox-group">
                        <label className="day-checkbox">
                            <input
                                type="checkbox"
                                checked={allDaysSelected}
                                onChange={handleToggleAllDays}
                            />
                            Every day
                        </label>
                        {weekDays.map(day => (
                            <label key={day} className="day-checkbox">
                                <input
                                    type="checkbox"
                                    checked={batchData.daysOfWeek.includes(day)}
                                    onChange={() => handleDayToggle(day)}
                                />
                                {day}
                            </label>
                        ))}
                    </div>
                </div>

                <div className="batch-trainers-section">
                    <div className="batch-trainers-head">
                        <h4>Trainers and modules</h4>
                        <button type="button" className="batch-add-trainer-btn" onClick={addTrainerRow}>
                            + Add trainer
                        </button>
                    </div>
                    <p className="batch-empty">
                        Every assigned trainer joins this batch Meet as a co-host with their login email.
                        Class recordings are saved to the topic taught in that session.
                    </p>

                    {batchData.trainers.map((t, index) => (
                        <div key={index} className="batch-trainer-card">
                            <div className="batch-trainer-card-top">
                                <button
                                    type="button"
                                    className="batch-trainer-remove"
                                    onClick={() => removeTrainerRow(index)}
                                >
                                    Remove
                                </button>
                            </div>

                            <div className="input-grid-2">
                                <div className="modal-field">
                                    <label className="modal-label">Trainer</label>
                                    <AppSelect
                                        className="modal-input"
                                        value={t.trainer}
                                        onChange={(e) => updateTrainer(index, "trainer", e.target.value)}
                                        aria-label="Trainer"
                                        icon="bi-person"
                                        searchable
                                        searchPlaceholder="Search trainers…"
                                        options={[
                                            { value: "", label: "Select Trainer" },
                                            ...instructorsList.map((ins) => ({
                                                value: String(ins._id),
                                                label: ins.name,
                                            })),
                                        ]}
                                    />
                                </div>
                                <div className="modal-field">
                                    <label className="modal-label inline-check">
                                        Is Current?
                                        <input
                                            type="checkbox"
                                            checked={t.isCurrent}
                                            onChange={(e) => updateTrainer(index, "isCurrent", e.target.checked)}
                                        />
                                    </label>
                                </div>
                            </div>

                            <div className="input-grid-2">
                                <div className="modal-field">
                                    <label className="modal-label">From Date</label>
                                    <input type="date" className="modal-input" value={t.fromDate} onChange={(e) => updateTrainer(index, "fromDate", e.target.value)} />
                                </div>
                                <div className="modal-field">
                                    <label className="modal-label">To Date</label>
                                    <input type="date" className="modal-input" value={t.toDate} onChange={(e) => updateTrainer(index, "toDate", e.target.value)} />
                                </div>
                            </div>

                            {selectedCourse && selectedCourse.modules && (
                                <div className="modal-field">
                                    <label className="modal-label">
                                        Assigned Modules
                                        {batchData.courseIds.length > 1 && selectedCourse.courseName && (
                                            <span style={{ fontWeight: 400, color: "var(--color-text-secondary)", marginLeft: 8 }}>
                                                (from {selectedCourse.courseName})
                                            </span>
                                        )}
                                    </label>
                                    <div className="batch-modules-wrap">
                                        {selectedCourse.modules.map((mod, modIdx) => {
                                            const isAssignedToOther = isModuleAssignedToOther(index, modIdx);
                                            const isAssignedToCurrent = (t.assignedModules || []).includes(modIdx);
                                            return (
                                                <label
                                                    key={modIdx}
                                                    className={`batch-module-chip${isAssignedToOther ? " is-locked" : ""}`}
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={isAssignedToCurrent}
                                                        disabled={isAssignedToOther}
                                                        onChange={() => toggleTrainerModule(index, modIdx)}
                                                    />
                                                    <span>{mod.title || `Module ${modIdx + 1}`}</span>
                                                    {isAssignedToOther && <span>(assigned)</span>}
                                                </label>
                                            );
                                        })}
                                    </div>
                                </div>
                            )}
                            {(!batchData.courseIds.length) && <p className="batch-hint">Select a course to see modules</p>}
                        </div>
                    ))}
                    {batchData.trainers.length === 0 && (
                        <p className="batch-empty">No trainers assigned yet.</p>
                    )}

                </div>

                <div style={{ marginTop: "20px", borderTop: "1px solid var(--color-border)", paddingTop: "20px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px", gap: "12px", flexWrap: "wrap" }}>
                        <h4 style={{ margin: 0 }}>
                            Students
                            <span style={{ fontWeight: 400, color: "var(--color-text-secondary)", marginLeft: 8 }}>
                                ({filteredStudents.length} shown
                                {batchData.students.length > 0 ? `, ${batchData.students.length} selected` : ""}
                                {studentsList.length !== filteredStudents.length
                                    ? ` of ${studentsList.length}`
                                    : ""})
                            </span>
                        </h4>
                        <input
                            className="modal-input"
                            style={{ maxWidth: "240px", margin: 0 }}
                            placeholder="Search students…"
                            value={studentSearch}
                            onChange={(e) => setStudentSearch(e.target.value)}
                            aria-label="Search students"
                        />
                    </div>
                    <p style={{ margin: "0 0 12px", fontSize: "13px", color: "var(--color-text-secondary)" }}>
                        Tick students to keep them in this batch. Untick to remove on save.
                    </p>
                    <div
                        className="create-batch-student-list"
                        style={{
                            maxHeight: "320px",
                            overflowY: "auto",
                            border: "1px solid #e2e8f0",
                            borderRadius: "10px",
                            padding: "8px 12px",
                            background: "#f8fafc",
                        }}
                    >
                        {filteredStudents.length === 0 ? (
                            <p style={{ textAlign: "center", color: "var(--color-text-secondary)", fontSize: "13px", margin: "12px 0" }}>
                                {studentsList.length === 0
                                    ? "No approved students yet."
                                    : "No students match your search."}
                            </p>
                        ) : (
                            filteredStudents.map((s) => {
                                const id = String(s._id);
                                const checked = batchData.students.includes(id);
                                return (
                                    <label
                                        key={id}
                                        style={{
                                            display: "flex",
                                            alignItems: "center",
                                            gap: "10px",
                                            padding: "8px 4px",
                                            borderBottom: "1px solid #eef2f7",
                                            cursor: "pointer",
                                            fontSize: "13px",
                                        }}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() => toggleStudent(id)}
                                        />
                                        <span style={{ flex: 1 }}>
                                            <strong>{s.name || "Student"}</strong>
                                            <span style={{ color: "var(--color-text-secondary)", marginLeft: 8 }}>{s.email}</span>
                                        </span>
                                    </label>
                                );
                            })
                        )}
                    </div>
                </div>

                <div className="modal-actions">
                    <button type="button" className="cancel-btn" onClick={onClose} disabled={isSaving}>
                        Cancel
                    </button>
                    <button
                        type="button"
                        className="create-btn"
                        onClick={handleSubmit}
                        disabled={isSaving}
                    >
                        {isSaving ? "Saving…" : "Save changes"}
                    </button>
                </div>
            </div>
        </div>
        </ModalPortal>
    );
};

const EditBatchModal = ({ isOpen, onClose, batch, coursesList, weekDays }) => {
    const batchId = batch?._id || batch?.id;
    const { data: freshBatch, isLoading, isError, refetch } = useBatch(isOpen ? batchId : null);

    if (!isOpen || !batchId) return null;

    if (isLoading && !freshBatch) {
        return (
            <ModalPortal>
                <div className="admin-modal-overlay" onClick={onClose} role="presentation">
                    <div className="modal-content" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
                        <Loader message="Loading batch..." />
                    </div>
                </div>
            </ModalPortal>
        );
    }

    if (isError && !freshBatch && !batch) {
        return (
            <ModalPortal>
                <div className="admin-modal-overlay" onClick={onClose} role="presentation">
                    <div className="modal-content" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
                        <p>Could not load batch details.</p>
                        <div className="modal-actions">
                            <button type="button" className="cancel-btn" onClick={onClose}>Close</button>
                            <button type="button" className="create-btn" onClick={() => refetch()}>Retry</button>
                        </div>
                    </div>
                </div>
            </ModalPortal>
        );
    }

    const sourceBatch = freshBatch || batch;

    return (
        <EditBatchForm
            key={`${batchId}-${sourceBatch?.updatedAt || sourceBatch?.students?.length || 0}-${sourceBatch?.trainers?.length || 0}`}
            batch={sourceBatch}
            onClose={onClose}
            coursesList={coursesList}
            weekDays={weekDays}
        />
    );
};

export default EditBatchModal;
