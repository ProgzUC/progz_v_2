import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useAllUsers } from "../../../hooks/useAdminUsers";
import { useEnrollStudent, useRemoveStudent } from "../../../hooks/useBatches";
import ModalPortal from "../../../components/common/ModalPortal";
import StudentCombobox from "./StudentCombobox";
import { confirmDelete } from "../../../utils/confirmDelete";
import "../Modal.css";
import "./AddStudentToBatchModal.css";

import { showError, showSuccess } from "../../../utils/toast";

const studentIdOf = (student) => String(student?._id || student?.id || student || "");

const AddStudentToBatchModal = ({ batch, isOpen, onClose }) => {
    const [selectedStudentId, setSelectedStudentId] = useState("");

    const { data: users, isLoading } = useAllUsers();
    const { mutate: enrollStudentMutation, isPending } = useEnrollStudent();
    const { mutate: removeStudentMutation, isPending: isRemoving } = useRemoveStudent();

    if (!isOpen && selectedStudentId) {
        setSelectedStudentId("");
    }

    const studentsList = useMemo(() => {
        const usersArray = Array.isArray(users) ? users : [];
        return usersArray.filter((u) => (u.role || "").toLowerCase() === "student");
    }, [users]);

    const enrolledStudents = useMemo(() => {
        const usersById = new Map(studentsList.map((user) => [String(user._id), user]));
        return (batch?.students || []).map((student) => {
            const id = studentIdOf(student);
            const user = typeof student === "object" ? student : usersById.get(id);
            return {
                id,
                name: user?.name || student?.name || user?.email || "Student",
                email: user?.email || student?.email || "",
            };
        }).filter((row) => row.id);
    }, [batch, studentsList]);

    const enrolledIds = useMemo(
        () => new Set(enrolledStudents.map((row) => row.id)),
        [enrolledStudents]
    );

    const availableStudents = useMemo(
        () => studentsList.filter((user) => !enrolledIds.has(String(user._id))),
        [studentsList, enrolledIds]
    );

    if (!isOpen || !batch) return null;

    const batchId = batch._id || batch.id;
    const busy = isPending || isRemoving;

    const handleEnroll = () => {
        if (!selectedStudentId) {
            showError("Please select a student");
            return;
        }
        if (!batch.course && !(Array.isArray(batch.courses) && batch.courses.length)) {
            showError("Batch does not have a valid course linked");
            return;
        }

        enrollStudentMutation(
            { batchId, studentId: selectedStudentId },
            {
                onSuccess: () => {
                    showSuccess("Student Added to Batch Successfully!");
                    setSelectedStudentId("");
                },
                onError: (err) => {
                    showError(
                        err.response?.data?.message ||
                            err.response?.data?.msg ||
                            "Enrollment failed"
                    );
                },
            }
        );
    };

    const handleRemove = async (row) => {
        const ok = await confirmDelete(
            "Remove student?",
            `Remove ${row.name} from ${batch.name}?`
        );
        if (!ok) return;
        removeStudentMutation(
            { batchId, studentId: row.id },
            {
                onSuccess: () => {
                    showSuccess("Student removed from this batch.");
                },
                onError: (err) => {
                    showError(
                        err.response?.data?.message ||
                            err.response?.data?.msg ||
                            "Could not remove student"
                    );
                },
            }
        );
    };

    return (
        <ModalPortal>
            <div className="admin-modal-overlay" onClick={onClose}>
                <div
                    className="modal-content asb-modal"
                    onClick={(e) => e.stopPropagation()}
                >
                    <div className="asb-header">
                        <div>
                            <p className="asb-eyebrow">Manage students</p>
                            <h3 className="modal-title asb-title">{batch.name}</h3>
                        </div>
                        <button
                            type="button"
                            className="modal-close-btn"
                            aria-label="Close"
                            onClick={onClose}
                        >
                            ×
                        </button>
                    </div>

                    {isLoading ? (
                        <p className="asb-loading">Loading students…</p>
                    ) : (
                        <div className="asb-body">
                            <div className="asb-field">
                                <label className="modal-label" htmlFor="asb-combo-input">
                                    Add student
                                </label>
                                <StudentCombobox
                                    id="asb-combo-input"
                                    students={availableStudents}
                                    value={selectedStudentId}
                                    onChange={setSelectedStudentId}
                                    placeholder="Search by name or email…"
                                />
                            </div>

                            <p className="asb-hint">
                                Need a college email list?{" "}
                                <Link
                                    to={`/admin/enroll?tab=import&batchId=${batchId}`}
                                    onClick={onClose}
                                >
                                    Import & invite
                                </Link>
                                {" · "}
                                <Link
                                    to={`/admin/enroll?tab=bulk&batchId=${batchId}`}
                                    onClick={onClose}
                                >
                                    Bulk select existing
                                </Link>
                            </p>

                            <div className="asb-actions">
                                <button type="button" className="asb-btn asb-btn-ghost" onClick={onClose}>
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    className="asb-btn asb-btn-primary"
                                    onClick={handleEnroll}
                                    disabled={!selectedStudentId || busy}
                                >
                                    {isPending ? "Adding…" : "Add to batch"}
                                </button>
                            </div>

                            <div className="asb-enrolled">
                                <p className="asb-enrolled-title">Enrolled students</p>
                                {enrolledStudents.length === 0 ? (
                                    <p className="asb-enrolled-empty">No students enrolled yet.</p>
                                ) : (
                                    <ul className="asb-enrolled-list">
                                        {enrolledStudents.map((row) => (
                                            <li key={row.id} className="asb-enrolled-row">
                                                <div>
                                                    <strong>{row.name}</strong>
                                                    {row.email ? <span>{row.email}</span> : null}
                                                </div>
                                                <button
                                                    type="button"
                                                    className="asb-remove-btn"
                                                    onClick={() => handleRemove(row)}
                                                    disabled={busy}
                                                >
                                                    Remove
                                                </button>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </ModalPortal>
    );
};

export default AddStudentToBatchModal;
