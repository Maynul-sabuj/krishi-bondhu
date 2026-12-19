import { Navigate } from "react-router-dom";
import { apiConfigured, getSession } from "../api";

// With a backend, every working screen needs a signed-in account of the right role, so nothing is saved for
// anonymous visitors and nobody sees sample data by mistake. Without a backend (the static GitHub Pages demo)
// the screens stay open and show sample data.
const HOME = { farmer: "/app", buyer: "/buyer", worker: "/labour", expert: "/expert", lender: "/lender", admin: "/admin" };
export default function Private({ role, children }) {
  if (!apiConfigured) return children;
  const s = getSession();
  if (!s) return <Navigate to="/login" replace />;
  return s.user.role === role ? children : <Navigate to={HOME[s.user.role] ?? "/login"} replace />;
}
