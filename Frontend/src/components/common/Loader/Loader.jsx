import './Loader.css';

const Loader = ({ message, inline = false }) => (
    <div className={`loader-container${inline ? " is-inline" : ""}`} role="status" aria-live="polite">
        <span className="loader-ring" aria-hidden="true" />
        <p className={message ? "loader-message" : "visually-hidden"}>{message || "Loading"}</p>
    </div>
);

export default Loader;
