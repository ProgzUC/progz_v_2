import React, { useCallback, useMemo, useState, useEffect } from "react";
import "./CourseTrainers.css";
import { useParams, useNavigate } from "react-router-dom";
import ModalPortal from "../../../components/common/ModalPortal";
import { LuUsers, LuGraduationCap, LuX, LuPlus, LuInfo, LuTrash2 } from "react-icons/lu";

import { useCourse, useUpdateCourse } from "../../../hooks/useCourses";
import { useAllUsers } from "../../../hooks/useAdminUsers";
import { useBatches, useEnrollStudent, useRemoveStudent } from "../../../hooks/useBatches";
import Loader from "../../../components/common/Loader/Loader";
import StudentCombobox from "../Batches/StudentCombobox";
import AppSelect from "../../../components/common/AppSelect/AppSelect";
import { confirmDelete } from "../../../utils/confirmDelete";

import { showError, showSuccess, showWarning } from "../../../utils/toast";

const courseIdOf = (value) => String(value?._id || value || "");

const batchBelongsToCourse = (batch, courseId) => {
  if (!courseId) return false;
  if (courseIdOf(batch.course) === courseId) return true;
  return (batch.courses || []).some((course) => courseIdOf(course) === courseId);
};

const personId = (value) => String(value?._id || value?.id || value || "");

const personName = (value, fallback = "User") => {
  if (!value || typeof value !== "object") return fallback;
  return (
    value.name ||
    `${value.firstName || ""} ${value.lastName || ""}`.trim() ||
    value.email ||
    fallback
  );
};

const getInitials = (name = "") => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const CourseTrainers = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const { data: course, isLoading: isCourseLoading } = useCourse(id);
  const { data: allUsers, isLoading: isUsersLoading } = useAllUsers();
  const { data: allBatches, isLoading: isBatchesLoading } = useBatches();
  const { mutate: updateCourseMutation } = useUpdateCourse();
  const { mutate: enrollStudentMutation, isPending: isEnrolling } = useEnrollStudent();
  const { mutate: removeStudentMutation, isPending: isRemoving } = useRemoveStudent();

  const [activeTab, setActiveTab] = useState("add"); // add | add-student
  const [selectedInstructorId, setSelectedInstructorId] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedBatchId, setSelectedBatchId] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  const isLoading = isCourseLoading || isUsersLoading || isBatchesLoading;
  const currentInstructors = useMemo(() => course?.instructor || [], [course]);
  const busy = isUpdating || isEnrolling || isRemoving;

  const usersById = useMemo(() => {
    const map = new Map();
    (allUsers || []).forEach((user) => {
      const uid = personId(user);
      if (uid) map.set(uid, user);
    });
    return map;
  }, [allUsers]);

  const handleClose = useCallback(() => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigate("/admin/courses");
    }
  }, [navigate]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        handleClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleClose]);

  const courseBatches = useMemo(() => {
    const list = Array.isArray(allBatches) ? allBatches : [];
    return list.filter((batch) => batchBelongsToCourse(batch, String(id)));
  }, [allBatches, id]);

  const batchIdForAdd = selectedBatchId || (courseBatches.length === 1 ? String(courseBatches[0]._id) : "");

  const enrolledStudentIds = useMemo(() => {
    const ids = new Set();
    courseBatches.forEach((batch) => {
      (batch.students || []).forEach((student) => {
        const studentId = personId(student);
        if (studentId) ids.add(studentId);
      });
    });
    (course?.enrolledStudents || []).forEach((entry) => {
      const studentId = personId(entry?.student || entry);
      if (studentId) ids.add(studentId);
    });
    return ids;
  }, [course, courseBatches]);

  const enrolledRows = useMemo(() => {
    const rows = [];
    const seen = new Set();

    courseBatches.forEach((batch) => {
      (batch.students || []).forEach((student) => {
        const studentId = personId(student);
        if (!studentId) return;
        const key = `${batch._id}:${studentId}`;
        if (seen.has(key)) return;
        seen.add(key);
        const user = typeof student === "object" ? student : usersById.get(studentId);
        rows.push({
          key,
          studentId,
          batchId: String(batch._id),
          batchName: batch.name || "Batch",
          name: personName(user || student, "Student"),
          email: user?.email || student?.email || "",
        });
      });
    });

    (course?.enrolledStudents || []).forEach((entry) => {
      const student = entry?.student || entry;
      const studentId = personId(student);
      if (!studentId) return;
      if (rows.some((row) => row.studentId === studentId)) return;
      const user = typeof student === "object" ? student : usersById.get(studentId);
      const batchId = personId(entry?.batchId);
      rows.push({
        key: `course:${studentId}:${batchId || "none"}`,
        studentId,
        batchId,
        batchName: courseBatches.find((batch) => String(batch._id) === batchId)?.name || "",
        name: personName(user || student, "Student"),
        email: user?.email || student?.email || "",
      });
    });

    return rows;
  }, [course, courseBatches, usersById]);

  const assignedInstructors = useMemo(() => {
    return currentInstructors.map((inst) => {
      const instructorId = personId(inst);
      const user = typeof inst === "object" ? inst : usersById.get(instructorId);
      return {
        instructorId,
        name: personName(user || inst, "Instructor"),
        email: user?.email || inst?.email || "",
      };
    });
  }, [currentInstructors, usersById]);

  const availableInstructors = useMemo(() => {
    return (allUsers || []).filter((user) => {
      const isAlreadyAssigned = currentInstructors.some((inst) => personId(inst) === personId(user));
      const role = (user.role || "").toLowerCase();
      const isInstructor = role === "trainer" || role === "instructor";
      return !isAlreadyAssigned && isInstructor;
    });
  }, [allUsers, currentInstructors]);

  const availableStudents = useMemo(() => {
    return (allUsers || []).filter((user) => {
      const role = (user.role || "").toLowerCase();
      return role === "student" && !enrolledStudentIds.has(String(user._id));
    });
  }, [allUsers, enrolledStudentIds]);

  const handleUpdateInstructors = (newInstructorList, successMessage) => {
    setIsUpdating(true);
    const instructorIds = newInstructorList.map((inst) => personId(inst)).filter(Boolean);

    const payload = {
      ...course,
      instructor: instructorIds,
      courseName: course.courseName,
      courseId: course.courseId,
      courseDescription: course.courseDescription,
      courseDuration: course.courseDuration,
      courseDurationMonths: course.courseDurationMonths,
      thumbnail: course.thumbnail,
      modules: course.modules,
    };

    updateCourseMutation(
      { id, data: payload },
      {
        onSuccess: () => {
          showSuccess(successMessage);
          setIsUpdating(false);
          setSelectedInstructorId("");
        },
        onError: (err) => {
          showError(err.message || "Failed to update instructors");
          setIsUpdating(false);
        },
      }
    );
  };

  const handleAddInstructor = () => {
    if (!selectedInstructorId) {
      showWarning("Please select an instructor from the list first.");
      return;
    }
    const user = allUsers.find((u) => u._id === selectedInstructorId);
    if (!user) return;
    handleUpdateInstructors([...currentInstructors, user], "Instructor added to this course.");
  };

  const handleRemoveInstructor = async (instructor) => {
    const ok = await confirmDelete(
      "Remove instructor?",
      `Remove ${instructor.name} from this course?`
    );
    if (!ok) return;
    const next = currentInstructors.filter((inst) => personId(inst) !== instructor.instructorId);
    handleUpdateInstructors(next, "Instructor removed from this course.");
  };

  const handleAddStudent = () => {
    if (!courseBatches.length) {
      showWarning("Create a batch for this course before adding students.");
      return;
    }
    if (!batchIdForAdd) {
      showWarning("Select a batch for this student.");
      return;
    }
    if (!selectedStudentId) {
      showWarning("Please select a student from the list first.");
      return;
    }

    enrollStudentMutation(
      { batchId: batchIdForAdd, studentId: selectedStudentId },
      {
        onSuccess: () => {
          showSuccess("Student added to this course.");
          setSelectedStudentId("");
        },
        onError: (err) => {
          showError(err.response?.data?.message || err.response?.data?.msg || "Could not add student");
        },
      }
    );
  };

  const handleRemoveStudent = async (row) => {
    const batchId =
      row.batchId ||
      courseBatches.find((batch) =>
        (batch.students || []).some((student) => personId(student) === row.studentId)
      )?._id;

    if (!batchId) {
      showWarning("This student is not linked to a batch for this course.");
      return;
    }

    const ok = await confirmDelete(
      "Remove student?",
      `Remove ${row.name} from ${row.batchName || "this course"}?`
    );
    if (!ok) return;

    removeStudentMutation(
      { batchId: String(batchId), studentId: row.studentId },
      {
        onSuccess: () => {
          showSuccess("Student removed from this course.");
        },
        onError: (err) => {
          showError(err.response?.data?.message || err.response?.data?.msg || "Could not remove student");
        },
      }
    );
  };

  if (isLoading) {
    return (
      <ModalPortal>
        <div className="mi-overlay">
          <Loader />
        </div>
      </ModalPortal>
    );
  }

  if (!course) {
    return (
      <ModalPortal>
        <div className="mi-overlay">
          <div className="mi-modal mi-modal--error">
            <p>Course not found</p>
            <button type="button" className="mi-btn mi-btn--ghost" onClick={handleClose}>
              Close
            </button>
          </div>
        </div>
      </ModalPortal>
    );
  }

  return (
    <ModalPortal>
      <div
        className="mi-overlay"
        role="dialog"
        aria-modal="true"
        aria-labelledby="mi-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) handleClose();
        }}
      >
        <div className={`mi-modal ${busy ? "mi-modal--busy" : ""}`}>
        {busy && (
          <div className="mi-updating" aria-live="polite">
            {isEnrolling ? "Adding student…" : isRemoving ? "Removing student…" : "Updating…"}
          </div>
        )}

        <header className="mi-header">
          <div className="mi-header-left">
            <div className="mi-header-icon" aria-hidden="true">
              <LuUsers />
            </div>
            <div>
              <h2 id="mi-title" className="mi-title">
                Manage Instructors & Students
              </h2>
              <p className="mi-subtitle">
                Add or remove instructors and students for this course.
              </p>
            </div>
          </div>

          <div className="mi-header-right">
            <span className="mi-course-badge" title={course.courseName}>
              <LuGraduationCap aria-hidden="true" />
              <span>{course.courseName}</span>
            </span>
            <button
              type="button"
              className="mi-close-icon"
              onClick={handleClose}
              aria-label="Close"
            >
              <LuX />
            </button>
          </div>
        </header>

        <nav className="mi-tabs" aria-label="Manage people sections">
          <button
            type="button"
            className={`mi-tab ${activeTab === "add" ? "is-active" : ""}`}
            onClick={() => setActiveTab("add")}
          >
            Instructors
          </button>
          <button
            type="button"
            className={`mi-tab ${activeTab === "add-student" ? "is-active" : ""}`}
            onClick={() => setActiveTab("add-student")}
          >
            Students
          </button>
        </nav>

        {activeTab === "add" && (
          <div className="mi-body mi-body--add">
            <label className="mi-field-label" htmlFor="mi-add-search">
              Select instructor to assign
            </label>
            <div className="mi-add-row">
              <div className="mi-instructor-picker">
                <StudentCombobox
                  id="mi-add-search"
                  students={availableInstructors}
                  value={selectedInstructorId}
                  onChange={setSelectedInstructorId}
                  placeholder="Search instructor by name or email…"
                  disabled={busy}
                />
              </div>
              <button
                type="button"
                className="mi-btn mi-btn--primary"
                onClick={handleAddInstructor}
                disabled={busy || !selectedInstructorId}
              >
                <LuPlus aria-hidden="true" />
                Add Instructor
              </button>
            </div>
            <p className="mi-add-hint">
              Only instructors not already assigned to this course are shown.
            </p>

            <div className="mi-list-meta">
              <span>Assigned instructors</span>
            </div>
            {assignedInstructors.length === 0 ? (
              <p className="mi-empty">No instructors assigned yet.</p>
            ) : (
              <ul className="mi-instructor-list">
                {assignedInstructors.map((instructor) => (
                  <li key={instructor.instructorId} className="mi-instructor-card">
                    <div className="mi-instructor-main">
                      <span className="mi-avatar mi-avatar--initials" aria-hidden="true">
                        {getInitials(instructor.name)}
                      </span>
                      <div className="mi-instructor-info">
                        <div className="mi-instructor-top">
                          <span className="mi-instructor-name">{instructor.name}</span>
                        </div>
                        {instructor.email ? (
                          <span className="mi-instructor-email">{instructor.email}</span>
                        ) : null}
                      </div>
                    </div>
                    <div className="mi-instructor-actions">
                      <button
                        type="button"
                        className="mi-btn mi-btn--remove"
                        onClick={() => handleRemoveInstructor(instructor)}
                        disabled={busy}
                      >
                        <LuTrash2 aria-hidden="true" />
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        {activeTab === "add-student" && (
          <div className="mi-body mi-body--add">
            <label className="mi-field-label" htmlFor="mi-add-batch">
              Select batch
            </label>
            <div className="mi-add-stack">
              <AppSelect
                id="mi-add-batch"
                aria-label="Select batch"
                value={batchIdForAdd}
                onChange={(e) => setSelectedBatchId(e.target.value)}
                disabled={busy || !courseBatches.length}
                options={[
                  {
                    value: "",
                    label: courseBatches.length ? "Select batch" : "No batches for this course",
                  },
                  ...courseBatches.map((batch) => {
                    const name = batch.name || "Batch";
                    const duplicate =
                      courseBatches.filter((item) => (item.name || "Batch") === name).length > 1;
                    return {
                      value: String(batch._id),
                      label: `${name}${duplicate ? ` · ${String(batch._id).slice(-4)}` : ""}`,
                    };
                  }),
                ]}
              />
              <label className="mi-field-label" htmlFor="mi-add-student">
                Select student to enroll
              </label>
              <div className="mi-add-row">
                <div className="mi-instructor-picker">
                  <StudentCombobox
                    id="mi-add-student"
                    students={availableStudents}
                    value={selectedStudentId}
                    onChange={setSelectedStudentId}
                    placeholder="Search student by name or email…"
                    disabled={busy || !courseBatches.length}
                  />
                </div>
                <button
                  type="button"
                  className="mi-btn mi-btn--primary"
                  onClick={handleAddStudent}
                  disabled={busy || !selectedStudentId || !batchIdForAdd}
                >
                  <LuPlus aria-hidden="true" />
                  Add Student
                </button>
              </div>
            </div>
            <p className="mi-add-hint">
              {courseBatches.length
                ? "Students are enrolled through a batch for this course."
                : "Create a batch for this course before adding students."}
            </p>

            <div className="mi-list-meta">
              <span>Enrolled students</span>
            </div>
            {enrolledRows.length === 0 ? (
              <p className="mi-empty">No students enrolled yet.</p>
            ) : (
              <ul className="mi-instructor-list">
                {enrolledRows.map((row) => (
                  <li key={row.key} className="mi-instructor-card">
                    <div className="mi-instructor-main">
                      <span className="mi-avatar mi-avatar--initials" aria-hidden="true">
                        {getInitials(row.name)}
                      </span>
                      <div className="mi-instructor-info">
                        <div className="mi-instructor-top">
                          <span className="mi-instructor-name">{row.name}</span>
                        </div>
                        {row.email ? (
                          <span className="mi-instructor-email">{row.email}</span>
                        ) : null}
                        {row.batchName ? (
                          <span className="mi-student-batch">{row.batchName}</span>
                        ) : null}
                      </div>
                    </div>
                    <div className="mi-instructor-actions">
                      <button
                        type="button"
                        className="mi-btn mi-btn--remove"
                        onClick={() => handleRemoveStudent(row)}
                        disabled={busy}
                      >
                        <LuTrash2 aria-hidden="true" />
                        Remove
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <footer className="mi-footer">
          <p className="mi-footer-info">
            <LuInfo aria-hidden="true" />
            Add or remove instructors on this course, and manage students through its batches.
          </p>
          <button type="button" className="mi-btn mi-btn--ghost" onClick={handleClose}>
            Close
          </button>
        </footer>
      </div>
    </div>
    </ModalPortal>
  );
};

export default CourseTrainers;
