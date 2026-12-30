import "./NextClassCard.css";

const pad = (value) => String(value).padStart(2, "0");

const STATUS = {
  live: { label: "Live now", tone: "is-live" },
  soon: { label: "Starts soon", tone: "is-warn" },
  upcoming: { label: "Next class", tone: "is-warn" },
};

function Countdown({ time }) {
  const units = [
    ...(time.days > 0 ? [["days", time.days]] : []),
    ["hours", time.hours],
    ["minutes", time.minutes],
    ...(time.days > 0 ? [] : [["seconds", time.seconds]]),
  ];
  return (
    <div className="nc-countdown" role="timer" aria-label="Time until class">
      {units.map(([unit, value]) => (
        <span key={unit}>
          <b>{pad(value)}</b>
          {unit}
        </span>
      ))}
    </div>
  );
}

function Shapes() {
  return (
    <svg className="nc-shapes" viewBox="0 0 300 200" preserveAspectRatio="xMaxYMid slice" aria-hidden="true">
      <path d="M100 0h50a50 50 0 0 1 50 50v50h-50a50 50 0 0 1-50-50z" fill="#16a374" />
      <path d="M200 0h100v100h-50a50 50 0 0 1-50-50z" fill="#062a1f" />
      <path d="M0 200v-50a50 50 0 0 1 100 0v50z" fill="#16a374" />
      <path d="M100 100h100v100h-50a50 50 0 0 1-50-50z" fill="#062a1f" />
      <circle cx="250" cy="150" r="50" fill="#16a374" />
    </svg>
  );
}

/**
 * The next or live class.
 * variant "hero": banner on a dashboard. "popup": floating card. "pill": collapsed popup.
 */
export default function NextClassCard({
  variant = "popup",
  status = "upcoming",
  title,
  subtitle,
  time,
  joinLabel,
  onJoin,
  onCopy,
  copied = false,
  onToggle,
  onDismiss,
}) {
  const { label, tone } = STATUS[status];
  const live = status === "live";

  if (variant === "pill") {
    return (
      <button type="button" className={`nc-pill ${tone}`} onClick={onToggle}>
        <i className="bi bi-camera-video" aria-hidden="true" />
        <span>
          {live ? "Live now: " : "Next class: "}
          <b>{title}</b>
        </span>
        <i className="bi bi-chevron-up" aria-hidden="true" />
      </button>
    );
  }

  const actions = (
    <div className="nc-actions">
      <button type="button" className="nc-btn is-main" onClick={onJoin}>
        <i className="bi bi-camera-video" aria-hidden="true" />
        {joinLabel}
      </button>
      {onCopy ? (
        <button type="button" className="nc-btn" onClick={onCopy}>
          <i className={`bi ${copied ? "bi-check-lg" : "bi-copy"}`} aria-hidden="true" />
          {copied ? "Copied" : "Copy Meet link"}
        </button>
      ) : null}
    </div>
  );

  if (variant === "hero") {
    return (
      <section className="nc-hero" aria-label={label}>
        <Shapes />
        <div className="nc-copy">
          <span className={`pz-pill ${tone}`}>{label}</span>
          <h2>{title}</h2>
          <p>{subtitle}</p>
          {actions}
        </div>
        {live ? null : <Countdown time={time} />}
      </section>
    );
  }

  return (
    <aside className="nc-popup" aria-label={label}>
      <header>
        <span className={`pz-pill ${tone}`}>{label}</span>
        <div>
          <button type="button" className="pz-icon-btn" onClick={onToggle} aria-label="Minimize class reminder">
            <i className="bi bi-dash-lg" aria-hidden="true" />
          </button>
          <button type="button" className="pz-icon-btn" onClick={onDismiss} aria-label="Close class reminder">
            <i className="bi bi-x-lg" aria-hidden="true" />
          </button>
        </div>
      </header>
      <h2>{title}</h2>
      <p>{subtitle}</p>
      {live ? null : <Countdown time={time} />}
      {actions}
    </aside>
  );
}
