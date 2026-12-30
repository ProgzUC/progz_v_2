import React, { useCallback, useMemo, useState, useEffect } from "react";
import "./CourseTrainers.css";
import { useParams, useNavigate } from "react-router-dom";
import ModalPortal from "../../../components/common/ModalPortal";
import { LuUsers, LuGraduationCap, LuX, LuPlus, LuInfo } from "react-icons/lu";

import { useCourse, useUpdateCourse } from "../../../hooks/useCourses";
import { useAllUsers } from "../../../hooks/useAdminUsers";
import { useBatches, useEnrollStudent } from "../../../hooks/useBatches";
import Loader from "../../../components/common/Loader/Loader";
import StudentCombobox from "../Batches/StudentCombobox";
import AppSelect from "../../../components/common/AppSelect/AppSelect";

import { showError, showSuccess, showWarning } from "../../../utils/toast";

const courseIdOf = (value) => String(value?._id || value || "");

const batchBelongsToCourse = (batch, courseId) => {
  if (!courseId) return false;
  if (courseIdOf(batch.course) === courseId) return true;
  return (batch.courses || []).some((course) => courseIdOf(course) === courseId);
};

const CourseTrainers = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const { data: course, isLoading: isCourseLoading } = useCourse(id);
  const { data: allUsers, isLoading: isUsersLoading } = useAllUsers();
  const { data: allBatches, isLoading: isBatchesLoading } = useBatches();
  const { mutate: updateCourseMutation } = useUpdateCourse();
  const { mutate: enrollStudentMutation, isPending: isEnrolling } = useEnrollStudent();

  const [activeTab, setActiveTab] = useState("add"); // add | add-student
  const [selectedInstructorId, setSelectedInstructorId] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");
  const [selectedBatchId, setSelectedBatchId] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  const isLoading = isCourseLoading || isUsersLoading || isBatchesLoading;
  const currentInstructors = useMemo(() => course?.instructor || [], [course]);
  const busy = isUpdating || isEnrolling;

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
        const studentId = String(student?._id || student || "");
        if (studentId) ids.add(studentId);
      });
    });
    (course?.enrolledStudents || []).forEach((entry) => {
      const studentId = String(entry?.student?._id || entry?.student || entry?._id || "");
      if (studentId) ids.add(studentId);
    });
    return ids;
  }, [course, courseBatches]);

  const availableInstructors = useMemo(() => {
    return (allUsers || []).filter((user) => {
      const isAlreadyAssigned = currentInstructors.some((inst) => inst._id === user._id);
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

  const handleUpdateInstructors = (newInstructorList) => {
    setIsUpdating(true);
    const instructorIds = newInstructorList.map((inst) => inst._id);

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
          showSuccess("Instructor added to this course.");
          setIsUpdating(false);
          setSelectedInstructorId("");
        },
        onError: (err) => {
          showError(err.message || "Couldn't update the instructors. Try again.");
          setIsUpdating(false);
        },
      }
    );
  };

  const handleAddInstructor = () => {
    if (!selectedInstructorId) {
      showWarning("Choose an instructor from the list");
      return;
    }
    const user = allUsers.find((u) => u._id === selectedInstructorId);
    if (!user) return;
    handleUpdateInstructors([...currentInstructors, user]);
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
      showWarning("Choose a student from the list");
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
          showError(err.response?.data?.message || err.response?.data?.msg || "Couldn't add the student. Try again.");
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
            {isEnrolling ? "Adding student…" : "Updating…"}
          </div>
        )}

        <header className="mi-header">
          <div className="mi-header-left">
            <div className="mi-header-icon" aria-hidden="true">
              <LuUsers />
            </div>
            <div>
              <h2 id="mi-title" className="mi-title">
                Add Instructors & Students
              </h2>
              <p className="mi-subtitle">
                Add an instructor or a student to this course.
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

        <nav className="mi-tabs" aria-label="Add people sections">
          <button
            type="button"
            className={`mi-tab ${activeTab === "add" ? "is-active" : ""}`}
            onClick={() => setActiveTab("add")}
          >
            <LuPlus aria-hidden="true" />
            Add New Instructor
          </button>
          <button
            type="button"
            className={`mi-tab ${activeTab === "add-student" ? "is-active" : ""}`}
            onClick={() => setActiveTab("add-student")}
          >
            <LuPlus aria-hidden="true" />
            Add New Student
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
                    const count = (batch.students || []).length;
                    return {
                      value: String(batch._id),
                      label: `${name}${duplicate ? ` · ${String(batch._id).slice(-4)}` : ""} · ${count} ${
                        count === 1 ? "student" : "students"
                      }`,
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
          </div>
        )}

        <footer className="mi-footer">
          <p className="mi-footer-info">
            <LuInfo aria-hidden="true" />
            Add instructors to this course, and add students through its batches.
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
