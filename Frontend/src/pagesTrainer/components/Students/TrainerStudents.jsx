import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchTrainerStudentRequests,
  createTrainerStudentRequest,
  cancelTrainerStudentRequest,
} from "../../../api/trainerApi";
import { useTrainerBootstrap } from "../../../hooks/useTrainerBootstrap";
import { getErrorMessage } from "../../../utils/apiError";
import { showError, showSuccess } from "../../../utils/toast";
import { confirmAction } from "../../../utils/confirmAction";
import AppSelect from "../../../components/common/AppSelect/AppSelect";
import Loader from "../../../components/common/Loader/Loader";
import { ErrorState } from "../../../components/common/PageState";
import "./TrainerStudents.css";

const STATUS_LABEL = {
  pending: "Waiting for approval",
  approved: "Approved",
  rejected: "Rejected",
  cancelled: "Cancelled",
};

const emptyForm = { name: "", email: "", phone: "", batchId: "" };

function formatWhen(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function TrainerStudents() {
  const queryClient = useQueryClient();
  const { data: bootstrap } = useTrainerBootstrap();
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["trainerStudentRequests"],
    queryFn: fetchTrainerStudentRequests,
  });
  const [form, setForm] = useState(emptyForm);
  const [created, setCreated] = useState(null);
  const [filter, setFilter] = useState("all");

  const batches = bootstrap?.activeBatches || [];
  const requests = useMemo(() => data?.requests || [], [data?.requests]);
  const visible = useMemo(
    () => (filter === "all" ? requests : requests.filter((row) => row.status === filter)),
    [requests, filter]
  );
  const pendingCount = requests.filter((row) => row.status === "pending").length;

  const createMutation = useMutation({
    mutationFn: createTrainerStudentRequest,
    onSuccess: (result) => {
      setCreated(result);
      setForm(emptyForm);
      queryClient.invalidateQueries({ queryKey: ["trainerStudentRequests"] });
      showSuccess("Student request sent to admin");
    },
    onError: (err) => showError(getErrorMessage(err, "Couldn't send the student request. Try again.")),
  });

  const cancelMutation = useMutation({
    mutationFn: cancelTrainerStudentRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["trainerStudentRequests"] });
      showSuccess("Student request cancelled");
    },
    onError: (err) => showError(getErrorMessage(err, "Couldn't cancel the request. Try again.")),
  });

  const onChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const onSubmit = (e) => {
    e.preventDefault();
    if (createMutation.isPending) return;
    createMutation.mutate({
      name: form.name.trim(),
      email: form.email.trim(),
      phone: form.phone.trim(),
      batchId: form.batchId || undefined,
    });
  };

  const onCancel = async (row) => {
    const ok = await confirmAction({
      title: "Cancel this request?",
      text: `${row.name || row.email} will not be sent to the admin.`,
      tone: "danger",
      confirmButtonText: "Cancel request",
      cancelButtonText: "Keep it",
    });
    if (ok) cancelMutation.mutate(row.id);
  };

  const copyPassword = async () => {
    if (!created?.temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(created.temporaryPassword);
      showSuccess("Temporary password copied");
    } catch {
      showError("Couldn't copy the password. Try again.");
    }
  };

  if (isLoading) return <Loader message="Loading student requests..." />;
  if (isError) {
    return (
      <div className="pz-frame trainer-students-page">
        <ErrorState
          title="Student requests could not be loaded"
          message="Try again to refresh the list."
          onRetry={() => refetch()}
        />
      </div>
    );
  }

  return (
    <div className="pz-frame trainer-students-page">
      <header className="pz-page-head">
        <div>
        <h1>Add a student</h1>
        <p>
          Submit the student here. The account stays inactive until an admin approves it.
          After approval, the student can sign in with the temporary password.
        </p>
        </div>
      </header>

      <div className="ts-layout">
        <form className="ts-card ts-form" onSubmit={onSubmit}>
          <h2>New student request</h2>
          <label>
            Full name
            <input name="name" value={form.name} onChange={onChange} placeholder="Student name" required />
          </label>
          <label>
            Email
            <input name="email" type="email" value={form.email} onChange={onChange} placeholder="student@email.com" required />
          </label>
          <label>
            Phone <span>optional</span>
            <input name="phone" value={form.phone} onChange={onChange} placeholder="Phone number" />
          </label>
          <label>
            Batch <span>optional</span>
            <AppSelect
              value={form.batchId}
              onChange={(e) => setForm((prev) => ({ ...prev, batchId: e.target.value }))}
              aria-label="Batch"
              placeholder="Add to a batch after approval"
              options={[
                { value: "", label: "No batch yet" },
                ...batches.map((batch) => ({
                  value: String(batch.batchId),
                  label: batch.batchName || "Batch",
                })),
              ]}
            />
          </label>
          <button type="submit" className="ts-submit" disabled={createMutation.isPending}>
            {createMutation.isPending ? "Sending..." : "Send for admin approval"}
          </button>
        </form>

        {created?.temporaryPassword && (
          <aside className="ts-card ts-created" aria-live="polite">
            <h2>{created.request?.name}</h2>
            <p>{created.request?.email}</p>
            <div className="ts-password">
              <code>{created.temporaryPassword}</code>
              <button type="button" onClick={copyPassword}>Copy</button>
            </div>
            <p className="ts-note">
              This password is shown only now. The student can sign in after the admin approves the request.
            </p>
          </aside>
        )}
      </div>

      <section className="ts-card ts-list">
        <div className="ts-list-head">
          <div>
            <h2>Your requests</h2>
            <p>{pendingCount} waiting for admin approval</p>
          </div>
          <div className="ts-filters" role="tablist" aria-label="Filter requests">
            {[
              ["all", "All"],
              ["pending", "Waiting"],
              ["approved", "Approved"],
              ["rejected", "Rejected"],
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={filter === id}
                className={filter === id ? "active" : ""}
                onClick={() => setFilter(id)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {visible.length === 0 ? (
          <p className="ts-empty">No student requests in this view.</p>
        ) : (
          <div className="ts-table-wrap">
            <table className="pz-table">
              <thead>
                <tr>
                  <th>Student</th>
                  <th>Batch</th>
                  <th>Requested</th>
                  <th>Status</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {visible.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <strong>{row.name || "Student"}</strong>
                      <span>{row.email}</span>
                    </td>
                    <td>{row.batchName || "—"}</td>
                    <td>{formatWhen(row.requestedAt)}</td>
                    <td>
                      <span className={`ts-status is-${row.status}`}>{STATUS_LABEL[row.status] || row.status}</span>
                    </td>
                    <td>
                      {row.status === "pending" && (
                        <button
                          type="button"
                          className="ts-cancel"
                          onClick={() => onCancel(row)}
                          disabled={cancelMutation.isPending}
                        >
                          Cancel
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
