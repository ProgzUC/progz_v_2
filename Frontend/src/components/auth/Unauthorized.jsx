import { Link } from "react-router-dom";
import AuthLayout from "../../pagesAuth/AuthLayout";

const Unauthorized = () => (
  <AuthLayout
    title="You can't open this page"
    subtitle="Your account does not have access to it. Log in with a different account, or ask your admin."
  >
    <Link to="/login" className="pz-btn is-primary">
      Go to log in
    </Link>
  </AuthLayout>
);

export default Unauthorized;
