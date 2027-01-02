import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import "./Batches.css";
import { LuUserPlus, LuEye, LuPencil, LuTrash2 } from "react-icons/lu";
import { confirmDelete } from "../../../utils/confirmDelete";
import { confirmAction } from "../../../utils/confirmAction";
import { useBatches, useDeleteBatch } from "../../../hooks/useBatches";
import { deleteBatch } from "../../../api/batchApi";
import { useCourses } from "../../../hooks/useCourses";
import Loader from "../../../components/common/Loader/Loader";
import PaginationBar from "../../../components/common/PaginationBar/PaginationBar";
import PersonStack from "../../../components/common/PersonStack/PersonStack";
import CreateBatchModal from "../EnrollStudent/CreateBatchModal";
import AddStudentToBatchModal from "./AddStudentToBatchModal";
import EditBatchModal from "./EditBatchModal";
import AccessibleModal from "../../../components/common/AccessibleModal/AccessibleModal";
import AppSelect from "../../../components/common/AppSelect/AppSelect";
import { formatBatchCourseNames, getBatchCourseNames } from "../../../features/batches/batchFormState";
import { showError, showSuccess, showWarning } from "../../../utils/toast";
import {
  TABLE_SELECT_HINT_ACTIVE,
  TABLE_SELECT_HINT_IDLE,
  useTableRowSelect,
} from "../../../hooks/useTableRowSelect";

const getBatchId = (batch) => batch._id || batch.id;

const Batches = () => {
  const { data: batchesData, isLoading, isError, error } = useBatches();
  const { mutate: deleteBatchMutation } = useDeleteBatch();
  const { data: coursesData } = useCourses();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();

  const batches = batchesData || [];
  const coursesList = coursesData || [];
  const weekDays = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

  const [currentPage, setCurrentPage] = useState(1);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [selectedBatchForEnroll, setSelectedBatchForEnroll] = useState(null);
  const [selectedBatchForEdit, setSelectedBatchForEdit] = useState(null);
  const liveEnrollBatch = useMemo(() => {
    if (!selectedBatchForEnroll) return null;
    const enrollId = String(getBatchId(selectedBatchForEnroll));
    return (batchesData || []).find((batch) => String(getBatchId(batch)) === enrollId) || selectedBatchForEnroll;
  }, [batchesData, selectedBatchForEnroll]);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [selectMode, setSelectMode] = useState(false);
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);

  const [showModal, setShowModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  const [filterStatus, setFilterStatus] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const rowsPerPage = 7;

  const filteredBatches = useMemo(() => {
    return batches.filter((batch) => {
      const matchesStatus =
        !filterStatus || (batch.status || "").toLowerCase() === filterStatus.toLowerCase();
      const matchesSearch =
        (batch.name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        getBatchCourseNames(batch).join(" ").toLowerCase().includes(searchTerm.toLowerCase());
      return matchesStatus && matchesSearch;
    }).sort((a, b) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      if (tb !== ta) return tb - ta;
      return String(getBatchId(b) || "").localeCompare(String(getBatchId(a) || ""));
    });
  }, [batches, filterStatus, searchTerm]);

  const filterKey = `${filterStatus}|${searchTerm}`;
  const [seenFilterKey, setSeenFilterKey] = useState(filterKey);
  if (filterKey !== seenFilterKey) {
    setSeenFilterKey(filterKey);
    setCurrentPage(1);
    setSelectedIds(new Set());
    setSelectMode(false);
  }

  const editId = searchParams.get("edit");
  if (editId && batches.length) {
    const match = batches.find((b) => String(getBatchId(b)) === String(editId));
    if (match && (!showEditModal || String(getBatchId(selectedBatchForEdit)) !== String(editId))) {
      setSelectedBatchForEdit(match);
      setShowEditModal(true);
    }
  }

  useEffect(() => {
    if (!searchParams.get("edit")) return;
    const next = new URLSearchParams(searchParams);
    next.delete("edit");
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const totalPages = Math.ceil(filteredBatches.length / rowsPerPage);
  const paginatedBatches = filteredBatches.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  const pageIds = paginatedBatches.map(getBatchId);
  const filteredIds = useMemo(() => filteredBatches.map(getBatchId), [filteredBatches]);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const somePageSelected = pageIds.some((id) => selectedIds.has(id));
  const allFilteredSelected =
    filteredIds.length > 0 && filteredIds.every((id) => selectedIds.has(id));

  const toggleSelect = (id) => {
    if (isBulkProcessing) return;
    setSelectMode(true);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const enterSelectModeFromSno = (id) => {
    if (isBulkProcessing) return;
    setSelectMode(true);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const getRowSelectProps = useTableRowSelect(enterSelectModeFromSno);

  const toggleSelectAllPage = () => {
    if (isBulkProcessing) return;
    setSelectMode(true);
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (allPageSelected) {
        pageIds.forEach((id) => next.delete(id));
      } else {
        pageIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const selectAllFiltered = () => {
    if (isBulkProcessing || filteredIds.length === 0) return;
    setSelectMode(true);
    setSelectedIds(new Set(filteredIds));
  };

  const clearSelection = () => {
    setSelectedIds(new Set());
    setSelectMode(false);
  };

  const handleViewMore = (batch) => {
    navigate(`/admin/batches/${batch._id || batch.id}`);
  };

  const closeModal = () => {
    setShowModal(false);
    setSelectedBatch(null);
  };

  const handleAddStudent = (batch) => {
    setSelectedBatchForEnroll(batch);
    setShowAddStudentModal(true);
  };

  const handleEditBatch = (batch) => {
    setSelectedBatchForEdit(batch);
    setShowEditModal(true);
  };

  const handleDelete = async (batch) => {
    const ok = await confirmDelete(
      "Delete Batch?",
      `Are you sure you want to delete "${batch.name}"? This action cannot be undone.`
    );
    if (!ok) return;
    deleteBatchMutation(batch._id || batch.id);
  };

  const runBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    const ok = await confirmAction({
      title: "Delete selected batches?",
      text: `${ids.length} batch(es) will be moved to recycle bin.`,
      icon: "warning",
      confirmButtonColor: "#d33",
      confirmButtonText: "Yes, delete all",
    });
    if (!ok) return;

    setIsBulkProcessing(true);
    const outcomes = await Promise.allSettled(ids.map((id) => deleteBatch(id)));
    const successCount = outcomes.filter((o) => o.status === "fulfilled").length;
    const failCount = outcomes.length - successCount;

    await queryClient.invalidateQueries({ queryKey: ["batches"] });
    await queryClient.invalidateQueries({ queryKey: ["courses"] });
    setSelectedIds(new Set());
    setSelectMode(false);
    setIsBulkProcessing(false);

    if (failCount === 0) {
      showSuccess(`${successCount} batch(es) deleted successfully.`);
    } else if (successCount > 0) {
      showWarning(`${successCount} succeeded, ${failCount} failed.`);
    } else {
      showError(`${successCount} succeeded, ${failCount} failed.`);
    }
  };

  const getStatusClass = (status) => {
    const s = (status || "").toLowerCase();
    switch (s) {
      case "active":
        return "status-active";
      case "completed":
        return "status-completed";
      case "upcoming":
        return "status-upcoming";
      default:
        return "";
    }
  };

  const getCourseName = (batch) => formatBatchCourseNames(batch);

  const getTrainerList = (batch) => {
    if (!batch.trainers || batch.trainers.length === 0) return [];
    return batch.trainers
      .map((t) => {
        const trainer = t?.trainer;
        if (!trainer) return null;
        if (typeof trainer === "object") {
          return trainer.name || trainer.firstName || trainer.email || null;
        }
        return null;
      })
      .filter(Boolean);
  };

  return (
    <div className="admin-batches-page">
      <header className="page-hero">
        <h1 className="page-title">Batch management</h1>
        <p className="page-subtitle">
          Create batches, assign instructors and track enrolled students.
        </p>
      </header>

      <div className="top-row">
        <div className="search-actions">
          <div className="search-box">
            <i className="bi bi-search" aria-hidden="true"></i>
            <input
              type="text"
              placeholder="Search batches"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search batches"
            />
          </div>

          <div className="status-filter">
            <AppSelect
              icon="bi-funnel"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              aria-label="Filter by status"
              options={[
                { value: "", label: "All status" },
                { value: "active", label: "Active" },
                { value: "completed", label: "Completed" },
                { value: "upcoming", label: "Upcoming" },
              ]}
            />
            {filterStatus && (
              <button
                type="button"
                className="clear-filter-btn"
                onClick={() => setFilterStatus("")}
                title="Clear filter"
                aria-label="Clear status filter"
              >
                <i className="bi bi-x" aria-hidden="true" />
              </button>
            )}
          </div>

          <button
            type="button"
            className="create-btn"
            onClick={() => setShowCreateModal(true)}
          >
            + Create new batch
          </button>
        </div>
      </div>

      <div className="content-card">
        <div className="card-title-row">
          <h2 className="card-title">All batches</h2>
          <span className="card-count">{filteredBatches.length} shown</span>
        </div>

        {isLoading ? (
          <Loader />
        ) : isError ? (
          <div className="page-error">
            Error loading batches: {error?.message || "Something went wrong"}
          </div>
        ) : (
          <>
            {(selectMode || selectedIds.size > 0) && (
              <div className="bulk-actions-bar">
                <span className="bulk-selection-count">{selectedIds.size} selected</span>
                <div className="bulk-actions-buttons">
                  {!allFilteredSelected && filteredIds.length > 0 && (
                    <button
                      type="button"
                      className="bulk-btn bulk-clear-btn"
                      disabled={isBulkProcessing}
                      onClick={selectAllFiltered}
                    >
                      Select all {filteredIds.length}
                    </button>
                  )}
                  <button
                    type="button"
                    className="bulk-btn bulk-reject-btn"
                    disabled={isBulkProcessing || selectedIds.size === 0}
                    onClick={runBulkDelete}
                  >
                    Delete selected
                  </button>
                  <button
                    type="button"
                    className="bulk-btn bulk-clear-btn"
                    disabled={isBulkProcessing}
                    onClick={clearSelection}
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}

            <p className="admin-table-scroll-hint">
              {selectMode ? TABLE_SELECT_HINT_ACTIVE : TABLE_SELECT_HINT_IDLE}
            </p>
            <div
              className="table-responsive admin-table-wrap"
              tabIndex={0}
              aria-label="Batches table"
            >
              <table
                className={`data-table admin-data-table${selectMode ? " is-select-mode" : ""}`}
              >
                <caption className="sr-only">All batches</caption>
                <thead>
                  <tr>
                    <th className="col-sno" scope="col">
                      {selectMode ? (
                        <label className="sno-select-header">
                          <input
                            type="checkbox"
                            checked={allPageSelected}
                            ref={(el) => {
                              if (el) el.indeterminate = somePageSelected && !allPageSelected;
                            }}
                            onChange={toggleSelectAllPage}
                            disabled={paginatedBatches.length === 0 || isBulkProcessing}
                            aria-label="Select all on this page"
                          />
                          <span>S.No</span>
                        </label>
                      ) : (
                        "S.No"
                      )}
                    </th>
                    <th scope="col">Batch</th>
                    <th scope="col">Course</th>
                    <th scope="col">Instructors</th>
                    <th scope="col">Start Date</th>
                    <th scope="col">Students</th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedBatches.length > 0 ? (
                    paginatedBatches.map((batch, index) => {
                      const trainers = getTrainerList(batch);
                      const batchId = getBatchId(batch);
                      const isSelected = selectedIds.has(batchId);
                      const sno = (currentPage - 1) * rowsPerPage + index + 1;
                      return (
                        <tr
                          key={batchId}
                          className={isSelected ? "row-selected" : ""}
                          {...getRowSelectProps(batchId)}
                        >
                          <td className="col-sno">
                            {selectMode ? (
                              <label className="sno-select-cell">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleSelect(batchId)}
                                  disabled={isBulkProcessing}
                                  aria-label={`Select ${batch.name}`}
                                />
                                <span className="sno-num">{sno}</span>
                              </label>
                            ) : (
                              <button
                                type="button"
                                className="sno-click"
                                onClick={() => enterSelectModeFromSno(batchId)}
                                disabled={isBulkProcessing}
                                aria-label={`Select row ${sno}, ${batch.name}`}
                                title="Click to multi-select"
                              >
                                {sno}
                              </button>
                            )}
                          </td>
                          <td className="col-batch">{batch.name}</td>
                          <td>{getCourseName(batch) || "—"}</td>
                          <td>
                            <PersonStack names={trainers} />
                          </td>
                          <td>
                            {batch.startDate
                              ? new Date(batch.startDate).toLocaleDateString()
                              : "—"}
                          </td>
                          <td>
                            <PersonStack
                              names={(batch.students || []).map((student) =>
                                typeof student === "object"
                                  ? student.name || student.email || "Student"
                                  : "Student"
                              )}
                              emptyLabel="No students"
                              singularLabel="student"
                              pluralLabel="students"
                            />
                          </td>
                          <td>
                            <span className={`status-badge ${getStatusClass(batch.status)}`}>
                              <span className="dot" aria-hidden="true"></span>
                              {batch.status || "Unknown"}
                            </span>
                          </td>
                          <td className="actions-cell">
                            <div className="admin-action-group">
                              <button
                                type="button"
                                className="admin-action-btn"
                                aria-label={`Manage students for ${batch.name}`}
                                title="Add or remove students"
                                onClick={() => handleAddStudent(batch)}
                              >
                                <LuUserPlus aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                className="admin-action-btn"
                                aria-label={`View ${batch.name}`}
                                onClick={() => handleViewMore(batch)}
                              >
                                <LuEye aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                className="admin-action-btn"
                                aria-label={`Edit ${batch.name}`}
                                onClick={() => handleEditBatch(batch)}
                              >
                                <LuPencil aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                className="admin-action-btn admin-action-btn--danger"
                                aria-label={`Delete ${batch.name}`}
                                onClick={() => handleDelete(batch)}
                              >
                                <LuTrash2 aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan="8" className="empty-row">
                        No batches found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {filteredBatches.length > 0 && totalPages > 1 && (
              <PaginationBar
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={setCurrentPage}
                className="pagination"
              />
            )}
          </>
        )}
      </div>

      {showModal && selectedBatch && (
        <AccessibleModal isOpen={showModal} onClose={closeModal} title="Batch Details">
          <p>
            <strong>Batch:</strong> {selectedBatch.name}
          </p>
          <p>
            <strong>Course:</strong> {getCourseName(selectedBatch)}
          </p>
          <p>
            <strong>Status:</strong> {selectedBatch.status}
          </p>
          <p>
            <strong>Start Date:</strong>{" "}
            {selectedBatch.startDate
              ? new Date(selectedBatch.startDate).toLocaleDateString()
              : "N/A"}
          </p>
          <p>
            <strong>Instructors:</strong>{" "}
            {getTrainerList(selectedBatch).join(", ") || "—"}
          </p>

          <div className="modal-students-list">
            <strong>Students ({selectedBatch.students?.length || 0}):</strong>
            {selectedBatch.students && selectedBatch.students.length > 0 ? (
              <ul>
                {selectedBatch.students.map((s, i) => (
                  <li key={i}>{typeof s === "object" ? s.name || s.email : s}</li>
                ))}
              </ul>
            ) : (
              <p className="modal-empty">No students enrolled.</p>
            )}
          </div>
          <button type="button" className="close-btn" onClick={closeModal}>
            Close
          </button>
        </AccessibleModal>
      )}

      <CreateBatchModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        coursesList={coursesList}
        weekDays={weekDays}
      />

      <AddStudentToBatchModal
        isOpen={showAddStudentModal}
        onClose={() => setShowAddStudentModal(false)}
        batch={liveEnrollBatch}
      />

      <EditBatchModal
        isOpen={showEditModal}
        onClose={() => {
          setShowEditModal(false);
          setSelectedBatchForEdit(null);
        }}
        batch={selectedBatchForEdit}
        coursesList={coursesList}
        weekDays={weekDays}
      />
    </div>
  );
};

export default Batches;
