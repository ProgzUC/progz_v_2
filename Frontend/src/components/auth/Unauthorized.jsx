const Unauthorized = () => (
  <div className="unauthorized-page-layout">
    <div style={{ padding: "40px", textAlign: "center", fontFamily: "var(--font-family-base)", flex: 1 }}>
      <h2>Access Denied</h2>
      <p>You do not have permission to view this page.</p>
      <a href="/login" style={{ color: "var(--color-primary)", fontWeight: 600 }}>Go to Login</a>
    </div>
  </div>
);

export default Unauthorized;
