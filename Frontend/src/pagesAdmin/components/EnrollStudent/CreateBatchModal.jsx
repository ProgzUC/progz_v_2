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
import BatchScheduleFields from "../Batches/BatchScheduleFields";
import AppSelect from "../../../components/common/AppSelect/AppSelect";
import ModalPortal from "../../../components/common/ModalPortal";
import "../Modal.css";
import "../Batches/BatchForm.css";
import "./EnrollStudents.css";

import { showError, showSuccess } from "../../../utils/toast";

const studentInitials = (name = "") => {
    const parts = String(name).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "S";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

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

    const handleToggleAllDays = () => {
        setBatchData(prev => {
            const allSelected = weekDays.every(day => prev.daysOfWeek.includes(day));
            return {
                ...prev,
                daysOfWeek: allSelected ? [] : [...weekDays]
            };
        });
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
                className="modal-content batch-form-modal"
                onClick={(e) => e.stopPropagation()}
                role="dialog"
                aria-modal="true"
                aria-labelledby="create-batch-title"
            >
                <div className="modal-header">
                    <div>
                        <p className="batch-form-kicker">Batches</p>
                        <h3 id="create-batch-title" className="modal-title">Create new batch</h3>
                        <p className="batch-form-subtitle">Add the course, one schedule, trainers, and students.</p>
                    </div>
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

                <div className="batch-form-body">
                <section className="batch-form-section">
                    <div className="batch-form-section-head">
                        <h4>Batch details</h4>
                        <p>Name the batch and choose the courses it belongs to.</p>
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
                </section>

                <BatchScheduleFields
                    batchData={batchData}
                    weekDays={weekDays}
                    onChange={handleChange}
                    onDayToggle={handleDayToggle}
                    onToggleAllDays={handleToggleAllDays}
                />

                <div className="batch-form-section batch-trainers-section">
                    <div className="batch-trainers-head">
                        <h4>Trainers & Modules</h4>
                        <button type="button" className="batch-add-trainer-btn" onClick={addTrainerRow}>
                            + Add Trainer
                        </button>
                    </div>
                    <p className="batch-trainer-note">
                        Every assigned trainer joins this batch Meet as a co-host. Dates and class time come from the schedule above.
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
                                    <label className="modal-label">Assignment</label>
                                    <label className="batch-current-toggle">
                                        <input
                                            type="checkbox"
                                            checked={t.isCurrent}
                                            onChange={(e) => updateTrainer(index, "isCurrent", e.target.checked)}
                                        />
                                        Current trainer
                                    </label>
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

                <div className="batch-form-section batch-students-section">
                    <div className="batch-students-toolbar">
                        <h4>
                            Students
                            <span className="batch-students-count">
                                {filteredStudents.length} shown
                                {batchData.students.length > 0 ? `, ${batchData.students.length} selected` : ""}
                                {studentsList.length !== filteredStudents.length
                                    ? ` of ${studentsList.length}`
                                    : ""}
                            </span>
                        </h4>
                        <input
                            className="modal-input batch-students-search"
                            placeholder="Search students…"
                            value={studentSearch}
                            onChange={(e) => setStudentSearch(e.target.value)}
                            aria-label="Search students"
                        />
                    </div>
                    <p className="batch-students-hint">
                        Approved students only. Pending Zen / approval leads appear here after you approve them.
                    </p>
                    <div className="create-batch-student-list">
                        {filteredStudents.length === 0 ? (
                            <p className="batch-empty">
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
                                        className={`batch-student-row${checked ? " is-selected" : ""}`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={checked}
                                            onChange={() => toggleStudent(id)}
                                        />
                                        <span className="batch-student-avatar" aria-hidden="true">
                                            {studentInitials(s.name)}
                                        </span>
                                        <span className="batch-student-meta">
                                            <strong>{s.name || "Student"}</strong>
                                            <span>{s.email}</span>
                                        </span>
                                    </label>
                                );
                            })
                        )}
                    </div>
                </div>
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
