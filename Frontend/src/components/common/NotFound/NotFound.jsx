import { Link } from "react-router-dom";
import "./NotFound.css";

const NotFound = ({ homeTo = "/login", homeLabel = "Go to login" }) => (
  <div className="not-found-page">
    <p className="not-found-kicker">ProgZ</p>
    <h1>Page not found</h1>
    <p>This link does not match any ProgZ screen. Check the address, or go back to a known page.</p>
    <Link className="not-found-btn" to={homeTo}>
      {homeLabel}
    </Link>
  </div>
);

export default NotFound;
