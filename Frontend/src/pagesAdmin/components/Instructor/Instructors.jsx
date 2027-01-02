import React, { useState, useMemo } from "react";
import "./Instructors.css";
import Loader from "../../../components/common/Loader/Loader";
import PaginationBar from "../../../components/common/PaginationBar/PaginationBar";
import { useAllUsers, useDeleteUser } from "../../../hooks/useAdminUsers";
import { deleteUser } from "../../../api/userApi";
import { LuEye, LuPencil, LuTrash2 } from "react-icons/lu";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { getErrorMessage } from "../../../utils/apiError";
import { confirmDelete } from "../../../utils/confirmDelete";
import { confirmAction } from "../../../utils/confirmAction";
import { showError, showSuccess, showWarning } from "../../../utils/toast";
import {
  TABLE_SELECT_HINT_ACTIVE,
  TABLE_SELECT_HINT_IDLE,
  useTableRowSelect,
} from "../../../hooks/useTableRowSelect";

const AVATAR_TONES = ["green", "blue", "orange", "purple", "teal", "rose"];

const getUserId = (user) => user._id || user.id;

const getInitials = (name = "") => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
};

const toneForName = (name = "") => {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash + name.charCodeAt(i) * (i + 1)) % AVATAR_TONES.length;
  }
  return AVATAR_TONES[hash];
};

const Instructors = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [selectMode, setSelectMode] = useState(false);
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);

  const { data: allUsers = [], isLoading, isError, error } = useAllUsers();
  const { mutate: deleteOneUser } = useDeleteUser();

  const instructors = useMemo(
    () => allUsers.filter((user) => user.role === "trainer" || user.role === "instructor"),
    [allUsers]
  );

  const rowsPerPage = 7;

  const filtered = useMemo(() => {
    const term = search.toLowerCase();
    return instructors.filter((i) => {
      return (
        (i.name || "").toLowerCase().includes(term) ||
        (i.email || "").toLowerCase().includes(term) ||
        (i.phone || "").includes(search)
      );
    });
  }, [instructors, search]);

  const [seenSearch, setSeenSearch] = useState(search);
  if (search !== seenSearch) {
    setSeenSearch(search);
    setCurrentPage(1);
    setSelectedIds(new Set());
    setSelectMode(false);
  }

  const totalPages = Math.ceil(filtered.length / rowsPerPage);
  const paginatedData = filtered.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  const pageIds = paginatedData.map(getUserId);
  const filteredIds = useMemo(() => filtered.map(getUserId), [filtered]);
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

  const handleDelete = async (user) => {
    const ok = await confirmDelete(
      "Delete Instructor?",
      `Are you sure you want to delete ${user.name}? This action cannot be undone.`
    );
    if (!ok) return;
    deleteOneUser(user._id || user.id, {
      onSuccess: () => {
        showSuccess("Instructor has been deleted.");
      },
      onError: (err) => {
        showError(getErrorMessage(err, "Failed to delete instructor"));
      },
    });
  };

  const runBulkDelete = async () => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    const ok = await confirmAction({
      title: "Delete selected instructors?",
      text: `${ids.length} instructor(s) will be deleted.`,
      icon: "warning",
      confirmButtonColor: "#d33",
      confirmButtonText: "Yes, delete all",
    });
    if (!ok) return;

    setIsBulkProcessing(true);
    const outcomes = await Promise.allSettled(ids.map((id) => deleteUser(id)));
    const successCount = outcomes.filter((o) => o.status === "fulfilled").length;
    const failCount = outcomes.length - successCount;

    await queryClient.invalidateQueries({ queryKey: ["allUsers"] });
    setSelectedIds(new Set());
    setSelectMode(false);
    setIsBulkProcessing(false);

    if (failCount === 0) {
      showSuccess(`${successCount} instructor(s) deleted successfully.`);
    } else if (successCount > 0) {
      showWarning(`${successCount} succeeded, ${failCount} failed.`);
    } else {
      showError(`${successCount} succeeded, ${failCount} failed.`);
    }
  };

  return (
    <div className="admin-instructors-page">
      <header className="page-hero">
        <h1 className="page-title">Instructor management</h1>
        <p className="page-subtitle">
          Add instructors, update profiles and manage who teaches your courses.
        </p>
      </header>

      <div className="top-row">
        <div className="search-actions">
          <div className="search-box">
            <i className="bi bi-search" aria-hidden="true"></i>
            <input
              type="text"
              placeholder="Search instructors"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search instructors"
            />
          </div>

          <button
            type="button"
            className="create-btn"
            onClick={() => navigate("/admin/add-instructor")}
          >
            + Add instructor
          </button>
        </div>
      </div>

      <div className="content-card">
        <div className="card-title-row">
          <h2 className="card-title">All instructors</h2>
          <span className="card-count">{filtered.length} shown</span>
        </div>

        {isLoading ? (
          <Loader />
        ) : isError ? (
          <div className="page-error">
            Error loading instructors: {error?.message || "Something went wrong"}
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
            <div className="table-responsive admin-table-wrap" tabIndex={0} aria-label="Instructors table">
              <table
                className={`data-table admin-data-table${selectMode ? " is-select-mode" : ""}`}
              >
                <caption className="sr-only">All instructors</caption>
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
                            disabled={paginatedData.length === 0 || isBulkProcessing}
                            aria-label="Select all on this page"
                          />
                          <span>S.No</span>
                        </label>
                      ) : (
                        "S.No"
                      )}
                    </th>
                    <th scope="col">Instructor</th>
                    <th scope="col">E-mail</th>
                    <th scope="col">Mobile No</th>
                    <th scope="col">Qualification</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedData.length > 0 ? (
                    paginatedData.map((item, index) => {
                      const name = item.name || "Instructor";
                      const instructorId = getUserId(item);
                      const isSelected = selectedIds.has(instructorId);
                      const sno = (currentPage - 1) * rowsPerPage + index + 1;
                      return (
                        <tr
                          key={instructorId || index}
                          className={isSelected ? "row-selected" : ""}
                          {...getRowSelectProps(instructorId)}
                        >
                          <td className="col-sno">
                            {selectMode ? (
                              <label className="sno-select-cell">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleSelect(instructorId)}
                                  disabled={isBulkProcessing}
                                  aria-label={`Select ${name}`}
                                />
                                <span className="sno-num">{sno}</span>
                              </label>
                            ) : (
                              <button
                                type="button"
                                className="sno-click"
                                onClick={() => enterSelectModeFromSno(instructorId)}
                                disabled={isBulkProcessing}
                                aria-label={`Select row ${sno}, ${name}`}
                                title="Click to multi-select"
                              >
                                {sno}
                              </button>
                            )}
                          </td>
                          <td>
                            <div className="person-chip">
                              <span
                                className={`person-avatar tone-${toneForName(name)}`}
                                aria-hidden="true"
                              >
                                {getInitials(name)}
                              </span>
                              <span className="person-name">{name}</span>
                            </div>
                          </td>
                          <td>{item.email || "—"}</td>
                          <td>{item.phone || "—"}</td>
                          <td>
                            <div className="qual-cell">
                              {(item.education || item.qualification || "Not specified")
                                .split("\n")
                                .map((line, idx) => (
                                  <div key={idx}>{line}</div>
                                ))}
                            </div>
                          </td>
                          <td className="actions-cell">
                            <div className="admin-action-group">
                              <button
                                type="button"
                                className="admin-action-btn"
                                aria-label={`View ${name}`}
                                onClick={() =>
                                  navigate("/admin/instructor-preview", {
                                    state: { instructor: item, initialEditMode: false },
                                  })
                                }
                              >
                                <LuEye aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                className="admin-action-btn"
                                aria-label={`Edit ${name}`}
                                onClick={() =>
                                  navigate("/admin/instructor-preview", {
                                    state: { instructor: item, initialEditMode: true },
                                  })
                                }
                              >
                                <LuPencil aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                className="admin-action-btn admin-action-btn--danger"
                                aria-label={`Delete ${name}`}
                                onClick={() => handleDelete(item)}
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
                      <td colSpan="6" className="empty-row">
                        No instructors found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {filtered.length > 0 && totalPages > 1 && (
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
    </div>
  );
};

export default Instructors;
