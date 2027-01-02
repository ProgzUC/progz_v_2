import React, { useState, useMemo } from "react";
import { LuEye, LuCheck, LuX } from "react-icons/lu";
import { useNavigate } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { usePendingUsers, useApproveUser, useRejectUser } from "../../../hooks/useAdminUsers";
import { approveUser, rejectUser } from "../../../api/userApi";
import { ErrorState, Skeleton } from "../../../components/common/PageState";
import { getErrorMessage } from "../../../utils/apiError";
import PaginationBar from "../../../components/common/PaginationBar/PaginationBar";
import { confirmAction } from "../../../utils/confirmAction";
import { showError, showSuccess, showWarning } from "../../../utils/toast";
import {
  TABLE_SELECT_HINT_ACTIVE,
  TABLE_SELECT_HINT_IDLE,
  useTableRowSelect,
} from "../../../hooks/useTableRowSelect";
import "./ApproveUser.css";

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

const ApproveUser = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const { data: pendingUsers = [], isLoading, isError, error, refetch } = usePendingUsers();
  const [activeTab, setActiveTab] = useState("student");
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [selectMode, setSelectMode] = useState(false);
  const [isBulkProcessing, setIsBulkProcessing] = useState(false);
  const rowsPerPage = 7;

  const filteredUsers = useMemo(() => {
    return pendingUsers.filter((user) => {
      const role = (user.role || "").toLowerCase();
      const matchesTab =
        activeTab === "student"
          ? role === "student"
          : role === "trainer" || role === "instructor";
      const matchesSearch =
        (user.name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (user.source || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (user.requestedByName || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
        (user.zenCourseName || "").toLowerCase().includes(searchTerm.toLowerCase());
      return matchesTab && matchesSearch;
    });
  }, [pendingUsers, activeTab, searchTerm]);

  const filterKey = `${activeTab}|${searchTerm}`;
  const [seenFilterKey, setSeenFilterKey] = useState(filterKey);
  if (filterKey !== seenFilterKey) {
    setSeenFilterKey(filterKey);
    setCurrentPage(1);
    setSelectedIds(new Set());
    setSelectMode(false);
  }

  const totalPages = Math.ceil(filteredUsers.length / rowsPerPage);
  const paginatedData = filteredUsers.slice(
    (currentPage - 1) * rowsPerPage,
    currentPage * rowsPerPage
  );

  const changePage = (page) => {
    if (page >= 1 && page <= totalPages) {
      setCurrentPage(page);
    }
  };

  const pageIds = paginatedData.map(getUserId);
  const filteredIds = useMemo(() => filteredUsers.map(getUserId), [filteredUsers]);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.has(id));
  const somePageSelected = pageIds.some((id) => selectedIds.has(id));
  const allFilteredSelected =
    filteredIds.length > 0 && filteredIds.every((id) => selectedIds.has(id));
  const colSpan = activeTab === "student" ? 6 : 5;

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

  const runBulkAction = async (action) => {
    const ids = Array.from(selectedIds);
    if (ids.length === 0) return;

    const isApprove = action === "approve";
    const ok = await confirmAction({
      title: isApprove ? "Approve selected users?" : "Reject selected users?",
      text: `${ids.length} ${activeTab}(s) will be ${isApprove ? "approved" : "rejected"}.`,
      icon: isApprove ? "question" : "warning",
      confirmButtonColor: isApprove ? "#10A879" : "#d33",
      confirmButtonText: isApprove ? "Yes, approve all" : "Yes, reject all",
    });

    if (!ok) return;

    setIsBulkProcessing(true);
    const outcomes = await Promise.allSettled(
      ids.map((id) => (isApprove ? approveUser(id) : rejectUser(id)))
    );

    const successCount = outcomes.filter((o) => o.status === "fulfilled").length;
    const failCount = outcomes.length - successCount;

    await queryClient.invalidateQueries({ queryKey: ["pendingUsers"] });
    if (isApprove) {
      await queryClient.invalidateQueries({ queryKey: ["allUsers"] });
    }

    setSelectedIds(new Set());
    setSelectMode(false);
    setIsBulkProcessing(false);

    if (failCount === 0) {
      showSuccess(
        `${successCount} user(s) ${isApprove ? "approved" : "rejected"} successfully.`
      );
    } else if (successCount > 0) {
      showWarning(`${successCount} succeeded, ${failCount} failed.`);
    } else {
      showError(`${successCount} succeeded, ${failCount} failed.`);
    }
  };

  const { mutateAsync: approve } = useApproveUser();
  const { mutateAsync: reject } = useRejectUser();

  const handleView = (user) => {
    const id = getUserId(user);
    navigate(`/admin/user-detail-view?id=${encodeURIComponent(id)}`, { state: { user } });
  };

  const handleApprove = async (user) => {
    const ok = await confirmAction({
      title: "Approve User?",
      text: `Are you sure you want to approve ${user.name}?`,
      icon: "question",
      confirmButtonColor: "#10A879",
      confirmButtonText: "Yes, approve!",
    });
    if (!ok) return;
    try {
      await approve(user._id || user.id);
      showSuccess("User has been approved.");
    } catch (err) {
      showError(getErrorMessage(err, "The user could not be approved. Try again."));
    }
  };

  const handleReject = async (user) => {
    const ok = await confirmAction({
      title: "Reject User?",
      text: `Are you sure you want to reject ${user.name}?`,
      icon: "warning",
      confirmButtonColor: "#d33",
      confirmButtonText: "Yes, reject!",
    });
    if (!ok) return;
    try {
      await reject(user._id || user.id);
      showSuccess("User has been rejected.");
    } catch (err) {
      showError(getErrorMessage(err, "The user could not be rejected. Try again."));
    }
  };

  return (
    <div className="admin-approve-user-page">
      <header className="page-hero">
        <h1 className="page-title">Approve users</h1>
        <p className="page-subtitle">
          Review pending registrations, including students added by trainers, and approve or reject them.
        </p>
      </header>

      <div className="top-row">
        <div className="search-actions">
          <div className="search-box">
            <i className="bi bi-search" aria-hidden="true"></i>
            <input
              type="text"
              placeholder={`Search ${activeTab}s`}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label={`Search ${activeTab}s`}
            />
          </div>

          <div className="tab-pills" role="tablist" aria-label="User type">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "student"}
              className={`tab-pill ${activeTab === "student" ? "active" : ""}`}
              onClick={() => setActiveTab("student")}
            >
              Students
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === "trainer"}
              className={`tab-pill ${activeTab === "trainer" ? "active" : ""}`}
              onClick={() => setActiveTab("trainer")}
            >
              Trainers
            </button>
          </div>
        </div>
      </div>

      <div className="content-card">
        <div className="card-title-row">
          <h2 className="card-title">Pending registrations</h2>
          <span className="card-count">{filteredUsers.length} shown</span>
        </div>

        {isLoading ? (
          <Skeleton variant="table" label="Loading registrations" />
        ) : isError ? (
          <ErrorState
            title="Registrations could not be loaded"
            message={getErrorMessage(error, "Pending users did not come through.")}
            onRetry={() => refetch()}
          />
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
                    className="bulk-btn bulk-approve-btn"
                    disabled={isBulkProcessing || selectedIds.size === 0}
                    onClick={() => runBulkAction("approve")}
                  >
                    Approve selected
                  </button>
                  <button
                    type="button"
                    className="bulk-btn bulk-reject-btn"
                    disabled={isBulkProcessing || selectedIds.size === 0}
                    onClick={() => runBulkAction("reject")}
                  >
                    Reject selected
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
              aria-label="Pending registrations table"
            >
              <table
                className={`data-table admin-data-table${selectMode ? " is-select-mode" : ""}${
                  activeTab === "student" ? " is-student-tab" : " is-trainer-tab"
                }`}
              >
                <caption className="sr-only">Pending {activeTab} registrations</caption>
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
                    <th className="col-name" scope="col">Name</th>
                    <th className="col-source" scope="col">Source</th>
                    {activeTab === "student" && (
                      <th className="col-zen" scope="col">Zen Course</th>
                    )}
                    <th className="col-date" scope="col">Requested</th>
                    <th className="actions-cell" scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedData.length === 0 ? (
                    <tr>
                      <td colSpan={colSpan} className="empty-row">
                        No pending {activeTab}s found.
                      </td>
                    </tr>
                  ) : (
                    paginatedData.map((user, index) => {
                      const userId = getUserId(user);
                      const isSelected = selectedIds.has(userId);
                      const name = user.name || "User";
                      const sno = (currentPage - 1) * rowsPerPage + index + 1;

                      return (
                        <tr
                          key={userId}
                          className={isSelected ? "row-selected" : ""}
                          {...getRowSelectProps(userId)}
                        >
                          <td className="col-sno">
                            {selectMode ? (
                              <label className="sno-select-cell">
                                <input
                                  type="checkbox"
                                  checked={isSelected}
                                  onChange={() => toggleSelect(userId)}
                                  disabled={isBulkProcessing}
                                  aria-label={`Select ${name}`}
                                />
                                <span className="sno-num">{sno}</span>
                              </label>
                            ) : (
                              <button
                                type="button"
                                className="sno-click"
                                onClick={() => enterSelectModeFromSno(userId)}
                                disabled={isBulkProcessing}
                                aria-label={`Select row ${sno}, ${name}`}
                                title="Click to multi-select"
                              >
                                {sno}
                              </button>
                            )}
                          </td>
                          <td className="col-name">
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
                          <td className="col-source">
                            {user.requestedByName
                              ? `Trainer · ${user.requestedByName}`
                              : user.source || "—"}
                          </td>
                          {activeTab === "student" && (
                            <td className="col-zen">{user.zenCourseName || "—"}</td>
                          )}
                          <td className="col-date">
                            {new Date(user.date || user.createdAt).toLocaleString("en-US", {
                              year: "numeric",
                              month: "short",
                              day: "numeric",
                              hour: "numeric",
                              minute: "2-digit",
                              hour12: true,
                            })}
                          </td>
                          <td className="actions-cell">
                            <div className="admin-action-group">
                              <button
                                type="button"
                                className="admin-action-btn"
                                onClick={() => handleView(user)}
                                aria-label={`View details for ${name}`}
                              >
                                <LuEye aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                className="admin-action-btn admin-action-btn--success"
                                onClick={() => handleApprove(user)}
                                aria-label={`Approve ${name}`}
                              >
                                <LuCheck aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                className="admin-action-btn admin-action-btn--danger"
                                onClick={() => handleReject(user)}
                                aria-label={`Reject ${name}`}
                              >
                                <LuX aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {filteredUsers.length > 0 && totalPages > 1 && (
              <PaginationBar
                currentPage={currentPage}
                totalPages={totalPages}
                onPageChange={changePage}
                className="pagination"
              />
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default ApproveUser;
