import { Link } from "react-router-dom";

export function PageHead({ title, text, children }) {
  return (
    <div className="pz-page-head">
      <div>
        <h1>{title}</h1>
        {text ? <p>{text}</p> : null}
      </div>
      {children ? <div className="pz-page-actions">{children}</div> : null}
    </div>
  );
}

export function Panel({ title, note, link, size = "", children }) {
  return (
    <section className={`pz-card ${size}`.trim()}>
      <div className="pz-card-head">
        <h2>
          {title}
          {note ? <small>{note}</small> : null}
        </h2>
        {link ? (
          <Link className="pz-link" to={link.to}>
            {link.label}
          </Link>
        ) : null}
      </div>
      {children}
    </section>
  );
}

export function Row({ icon, title, text, progress, children }) {
  return (
    <li className="pz-row">
      <span className="pz-tile">
        <i className={`bi ${icon}`} aria-hidden="true" />
      </span>
      <div className="pz-row-main">
        <b>{title}</b>
        {text ? <small>{text}</small> : null}
        {progress != null ? <Progress value={progress} label={`${title} progress`} /> : null}
      </div>
      {children ? <div className="pz-row-end">{children}</div> : null}
    </li>
  );
}

export function Progress({ value, label }) {
  const percent = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
  return (
    <div
      className="pz-progress"
      role="progressbar"
      aria-label={label}
      aria-valuenow={percent}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <i style={{ width: `${percent}%` }} />
    </div>
  );
}

export function Pill({ tone = "", children }) {
  return <span className={`pz-pill ${tone ? `is-${tone}` : ""}`.trim()}>{children}</span>;
}

/** items: [{ label, icon, value, note, to, hot }] */
export function KpiStrip({ items }) {
  return (
    <section className="pz-kpis" style={{ "--kpi-count": items.length }} aria-label="Summary">
      {items.map((item) => {
        const Tag = item.to ? Link : "div";
        return (
          <Tag
            key={item.label}
            {...(item.to ? { to: item.to } : {})}
            className={`pz-kpi${item.hot ? " is-hot" : ""}`}
          >
            <span>
              <i className={`bi ${item.icon}`} aria-hidden="true" />
              {item.label}
            </span>
            <strong>{item.value}</strong>
            <em>{item.note}</em>
          </Tag>
        );
      })}
    </section>
  );
}

/** days: [{ key, weekday, day, text, tone }] */
export function WeekStrip({ days }) {
  return (
    <ul className="pz-week">
      {days.map((day) => (
        <li key={day.key} className={day.tone ? `is-${day.tone}` : ""}>
          <small>{day.weekday}</small>
          <b>{day.day}</b>
          <em>{day.text}</em>
        </li>
      ))}
    </ul>
  );
}

export function EmptyNote({ icon = "bi-inbox", title, text, children }) {
  return (
    <div className="pz-empty">
      <span className="pz-tile">
        <i className={`bi ${icon}`} aria-hidden="true" />
      </span>
      <h3>{title}</h3>
      {text ? <p>{text}</p> : null}
      {children}
    </div>
  );
}
