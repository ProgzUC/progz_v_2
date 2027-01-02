import React, { useEffect, useRef, useState } from "react";
import { useCreateBatch } from "../../../hooks/useBatches";
import { useCourse } from "../../../hooks/useCourses";
import { useAllUsers } from "../../../hooks/useAdminUsers";
import { getErrorMessage } from "../../../utils/apiError";
import {
    emptyBatchForm,
    emptyTrainerRow,
    toBatchApiPayload,
    isTrainerRole,
    isStudentRole,
} from "../../../features/batches/batchFormState";
import CourseMultiSelect from "../Batches/CourseMultiSelect";
import AppSelect from "../../../components/common/AppSelect/AppSelect";
import ModalPortal from "../../../components/common/ModalPortal";
import "../Modal.css";
import "./EnrollStudents.css";

import { showError, showSuccess } from "../../../utils/toast";

const CreateBatchModal = ({ isOpen, onClose, coursesList, weekDays }) => {
    const { mutate: createBatchMutation, isPending: isCreating } = useCreateBatch();
    const submittingRef = useRef(false);
    const { data: users } = useAllUsers();

    const usersArray = Array.isArray(users) ? users : [];
    const instructorsList = usersArray.filter(isTrainerRole);
    const studentsList = usersArray.filter(isStudentRole);

    const [batchData, setBatchData] = useState(() => emptyBatchForm());
    const [studentSearch, setStudentSearch] = useState("");

    const primaryCourseId = batchData.courseIds[0] || "";
    const { data: selectedCourse } = useCourse(primaryCourseId);

    const handleClose = () => {
        if (submittingRef.current) return;
        setBatchData(emptyBatchForm());
        setStudentSearch("");
        onClose();
    };

    const formHasInput =
        Boolean(String(batchData.name || "").trim()) ||
        (batchData.courseIds || []).length > 0 ||
        (batchData.daysOfWeek || []).length > 0 ||
        Boolean(batchData.classTiming?.startTime || batchData.classTiming?.endTime) ||
        Boolean(String(batchData.meetLink || "").trim()) ||
        Boolean(batchData.startDate || batchData.endDate) ||
        (batchData.trainers || []).some((row) => row.trainer || (row.assignedModules || []).length) ||
        (batchData.students || []).length > 0 ||
        Boolean(String(studentSearch || "").trim());

    useEffect(() => {
        if (!isOpen) return undefined;
        const onKey = (e) => {
            if (e.key !== "Escape") return;
            // Nested dropdowns (courses / selects) handle Escape first
            if (e.defaultPrevented) return;
            if (document.querySelector(".app-select.is-open, .course-multi-select-trigger.open")) return;
            if (formHasInput) return;
            handleClose();
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
        // eslint-disable-next-line react-hooks/exhaustive-deps -- close resets local form only
    }, [isOpen, formHasInput]);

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

    const filteredStudents = studentsList.filter((s) => {
        const q = studentSearch.trim().toLowerCase();
        if (!q) return true;
        return (
            String(s.name || "").toLowerCase().includes(q) ||
            String(s.email || "").toLowerCase().includes(q)
        );
    });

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
        if (submittingRef.current) return;
        if (!batchData.name.trim()) {
            showError("Batch Name is required");
            return;
        }
        if (!batchData.courseIds.length) {
            showError("Please select at least one course");
            return;
        }
        if (!batchData.startDate || !batchData.endDate) {
            showError("Start and End dates are required");
            return;
        }

        if (new Date(batchData.endDate) < new Date(batchData.startDate)) {
            showError("End date cannot be before start date");
            return;
        }

        if (!batchData.classTiming.startTime || !batchData.classTiming.endTime) {
            showError("Class start and end times are required");
            return;
        }
        if (batchData.classTiming.endTime <= batchData.classTiming.startTime) {
            showError("Class end time must be after start time");
            return;
        }

        if (batchData.daysOfWeek.length === 0) {
            showError("Please select at least one day for the batch");
            return;
        }

        for (let i = 0; i < batchData.trainers.length; i++) {
            const t = batchData.trainers[i];
            if (!t.trainer) {
                showError(`Please select a trainer for row ${i + 1}`);
                return;
            }
            if (t.fromDate && t.toDate && new Date(t.toDate) < new Date(t.fromDate)) {
                showError(`Trainer ${i + 1}: End date cannot be before start date`);
                return;
            }
        }

        const payload = toBatchApiPayload(batchData, { includeStudents: true });

        submittingRef.current = true;
        createBatchMutation(payload, {
            onSuccess: (data) => {
                submittingRef.current = false;
                const meetLink = data?.meet?.meetLink || data?.batch?.meetLink;
                if (meetLink) {
                    showSuccess(`Batch created. Meet link: ${meetLink}`);
                } else {
                    showSuccess("Batch Created Successfully");
                    if (data?.meet?.error || data?.meet?.skipped) {
                        showError(
                            data.meet.error ||
                                "Meet link was not created. Admin login could not create the Meet."
                        );
                    }
                }
                handleClose();
            },
            onError: (err) => {
                submittingRef.current = false;
                showError(getErrorMessage(err, "Failed to create batch"));
            },
            onSettled: () => {
                submittingRef.current = false;
            }
        });
    };

    if (!isOpen) return null;

    return (
        <ModalPortal>
        <div
            className="admin-modal-overlay"
            onClick={handleClose}
            role="presentation"
        >
            <div
                className="modal-content"
                style={{ maxWidth: "800px", maxHeight: "90vh", overflowY: "auto" }}
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="create-batch-title"
            >
                <div className="modal-header">
                    <h3 id="create-batch-title" className="modal-title">Create New Batch</h3>
                    <button
                        type="button"
                        className="modal-close-btn"
                        onClick={handleClose}
                        aria-label="Close"
                        title="Close"
                    >
                        ×
                    </button>
                </div>

                <div className="modal-field">
                    <label className="modal-label">Batch Name</label>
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
                        <label className="modal-label">Start Date</label>
                        <input
                            type="date"
                            name="startDate"
                            className="modal-input"
                            value={batchData.startDate}
                            onChange={handleChange}
                        />
                    </div>
                    <div className="modal-field">
                        <label className="modal-label">End Date</label>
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
                        <label className="modal-label">Start Time</label>
                        <input
                            type="time"
                            name="startTime"
                            className="modal-input"
                            value={batchData.classTiming.startTime}
                            onChange={handleChange}
                        />
                    </div>
                    <div className="modal-field">
                        <label className="modal-label">End Time</label>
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
                    <label className="modal-label">Gmeet Link (optional)</label>
                    <input
                        name="meetLink"
                        className="modal-input"
                        placeholder="Leave blank to auto-create Meet"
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
                            (all)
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
                        <h4>Trainers & Modules</h4>
                        <button type="button" className="batch-add-trainer-btn" onClick={addTrainerRow}>
                            + Add Trainer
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
                                                value: ins._id,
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
                                            <span style={{ fontWeight: 400, color: "#718096", marginLeft: 8 }}>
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

                <div style={{ marginTop: "20px", borderTop: "1px solid #eee", paddingTop: "20px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "10px", gap: "12px", flexWrap: "wrap" }}>
                        <h4 style={{ margin: 0 }}>
                            Students
                            <span style={{ fontWeight: 400, color: "#718096", marginLeft: 8 }}>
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
                    <p style={{ margin: "0 0 12px", fontSize: "13px", color: "#64748b" }}>
                        Approved students only. Scroll the list to see everyone. Pending Zen / approval leads appear here after you approve them.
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
                            <p style={{ textAlign: "center", color: "#999", fontSize: "13px", margin: "12px 0" }}>
                                {studentsList.length === 0
                                    ? "No approved students yet. Approve students first, then create the batch."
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
                                            <span style={{ color: "#64748b", marginLeft: 8 }}>{s.email}</span>
                                        </span>
                                    </label>
                                );
                            })
                        )}
                    </div>
                    {filteredStudents.length > 6 ? (
                        <p style={{ margin: "8px 0 0", fontSize: "12px", color: "#94a3b8" }}>
                            Scroll inside the list to see all {filteredStudents.length} students.
                        </p>
                    ) : null}
                </div>

                <div className="modal-actions">
                    <button type="button" className="cancel-btn" onClick={handleClose} disabled={isCreating}>Cancel</button>
                    <button
                        type="button"
                        className="create-btn"
                        onClick={handleSubmit}
                        disabled={isCreating}
                        aria-busy={isCreating}
                        style={isCreating ? { opacity: 0.7, cursor: "wait" } : undefined}
                    >
                        {isCreating ? "Creating..." : "Create Batch"}
                    </button>
                </div>
            </div>
        </div>
        </ModalPortal>
    );
};

export default CreateBatchModal;
