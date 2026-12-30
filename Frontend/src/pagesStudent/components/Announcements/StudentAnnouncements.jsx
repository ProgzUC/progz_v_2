import { useQuery } from "@tanstack/react-query";
import { fetchStudentAnnouncements } from "../../../api/studentApi";
import Loader from "../../../components/common/Loader/Loader";
import { PageHead } from "../../../components/dashboard/DashboardParts";
import { EmptyState, ErrorState } from "../../../components/common/PageState";
import "./StudentAnnouncements.css";

const formatDate = (value) =>
  new Date(value).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" });

export default function StudentAnnouncements() {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["studentAnnouncements"],
    queryFn: fetchStudentAnnouncements,
  });

  const items = data?.items || [];

  return (
    <div className="pz-page">
      <PageHead title="Announcements" text="Updates from your trainers and the academy" />
      {isLoading ? (
        <Loader message="Loading announcements…" />
      ) : isError ? (
        <ErrorState
          title="Couldn't load announcements"
          message="Check your connection and try again."
          onRetry={() => refetch()}
        />
      ) : items.length === 0 ? (
        <EmptyState
          title="No announcements yet"
          message="Updates from your trainer or admin show up here."
          icon="bi-megaphone"
        />
      ) : (
        <ul className="pz-card sn-list">
          {items.map((item) => (
            <li key={item.id || item._id}>
              <h2>{item.title}</h2>
              {item.createdAt ? <time dateTime={item.createdAt}>{formatDate(item.createdAt)}</time> : null}
              {item.body ? <p>{item.body}</p> : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
