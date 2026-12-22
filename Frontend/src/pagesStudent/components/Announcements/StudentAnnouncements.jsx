import React from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchStudentAnnouncements } from "../../../api/studentApi";
import Loader from "../../../components/common/Loader/Loader";
import { EmptyState, ErrorState } from "../../../components/common/PageState";

export default function StudentAnnouncements() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["studentAnnouncements"],
    queryFn: fetchStudentAnnouncements,
  });

  const items = data?.items || [];

  return (
    <div style={{ padding: "24px 0 48px" }}>
      <div style={{ maxWidth: "1000px", margin: "0 auto", padding: "0 24px", boxSizing: "border-box" }}>
        <header
          style={{
            background: "var(--color-surface)",
            border: "1px solid var(--color-border)",
            borderRadius: "18px",
            padding: "22px 24px",
            marginBottom: "18px",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            gap: "12px",
            flexWrap: "wrap",
          }}
        >
          <div>
            <h1 style={{ margin: 0, fontSize: "1.5rem", fontWeight: 800, color: "var(--color-text)" }}>
              Announcements
            </h1>
            <p style={{ margin: "4px 0 0", fontSize: "14px", color: "var(--color-text-secondary)" }}>
              Updates and notices from your trainers and academy team.
            </p>
          </div>
          <span
            style={{
              padding: "6px 14px",
              borderRadius: "999px",
              background: "var(--color-primary-light)",
              color: "var(--color-primary)",
              fontSize: "13px",
              fontWeight: 700,
            }}
          >
            {items.length} {items.length === 1 ? "Update" : "Updates"}
          </span>
        </header>

        {isLoading ? (
          <Loader message="Loading announcements..." />
        ) : isError ? (
          <ErrorState
            title="Announcements could not be loaded"
            message="Please try again shortly."
            onRetry={() => refetch()}
          />
        ) : items.length === 0 ? (
          <div
            style={{
              background: "var(--color-surface)",
              border: "1px solid var(--color-border)",
              borderRadius: "18px",
              padding: "28px",
            }}
          >
            <EmptyState
              title="No announcements yet"
              message="When your trainer or admin posts an update, it will appear here."
              icon="bi-megaphone"
            />
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {items.map((item) => (
              <article
                key={item.id || item._id}
                style={{
                  background: "var(--color-surface)",
                  border: "1px solid var(--color-border)",
                  borderRadius: "16px",
                  padding: "18px 20px",
                  boxShadow: "var(--shadow-xs)",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", gap: "12px", flexWrap: "wrap" }}>
                  <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 700, color: "var(--color-text)" }}>
                    {item.title}
                  </h2>
                  {item.createdAt ? (
                    <span style={{ fontSize: "12px", color: "var(--color-text-secondary)" }}>
                      {new Date(item.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                  ) : null}
                </div>
                {item.body ? (
                  <p style={{ margin: "8px 0 0", fontSize: "14px", color: "var(--color-text-secondary)", lineHeight: 1.6 }}>
                    {item.body}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
