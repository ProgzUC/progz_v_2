import "./AuthLayout.css";

const leaf = (x, y, s) =>
  `M${x} ${y}h${s / 2}a${s / 2} ${s / 2} 0 0 1 ${s / 2} ${s / 2}v${s / 2}h${-s / 2}a${s / 2} ${s / 2} 0 0 1 ${-s / 2} ${-s / 2}z`;
const arch = (x, y, s) => `M${x} ${y + s}v${-s / 2}a${s / 2} ${s / 2} 0 0 1 ${s} 0v${s / 2}z`;
const cup = (x, y, s) => `M${x} ${y}h${s}v${s / 2}a${s / 2} ${s / 2} 0 0 1 ${-s} 0z`;
const dot = (x, y, s) =>
  `M${x} ${y + s / 2}a${s / 2} ${s / 2} 0 1 0 ${s} 0a${s / 2} ${s / 2} 0 1 0 ${-s} 0z`;

const ART = [
  ["#10a879", leaf(0, 0, 200) + cup(400, 200, 200) + dot(200, 400, 200) + arch(0, 600, 200) + leaf(400, 600, 200)],
  ["#7dcbb0", dot(200, 0, 200) + arch(0, 200, 200) + leaf(400, 400, 200) + cup(200, 600, 200)],
  ["#f3f6f4", arch(400, 0, 200) + leaf(200, 200, 200)],
  ["#062820", cup(0, 400, 200)],
];

/** Shared frame for every signed-out page: brand and form on one side, artwork on the other. */
const AuthLayout = ({ title, subtitle, wide = false, children }) => (
  <div className={`auth-page-layout${wide ? " is-wide" : ""}`}>
    <main className="auth-panel">
      <div className="auth-box">
        <div className="auth-brand">
          <img src="/logo.png" alt="" />
          ProgZ
        </div>
        <div className="auth-head">
          <h1>{title}</h1>
          {subtitle ? <p>{subtitle}</p> : null}
        </div>
        {children}
      </div>
    </main>
    <svg className="auth-art" viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {ART.map(([fill, d]) => (
        <path key={fill} fill={fill} d={d} />
      ))}
    </svg>
  </div>
);

export default AuthLayout;
