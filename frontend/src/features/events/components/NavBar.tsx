import { Link, NavLink } from "react-router-dom";
import { Ticket } from "lucide-react";
import { useAuth } from "../../auth/context/AuthContext";

function NavBar() {
  const { logout, user } = useAuth();

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `text-sm font-medium transition ${
      isActive ? "text-rose-400" : "text-white hover:text-rose-300"
    }`;

  return (
    <header className="bg-[#1F2233] text-white">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
        <Link to="/events" className="flex items-center gap-2">
          <Ticket className="text-rose-400" aria-hidden="true" />
          <span className="text-lg font-bold">BookYourPass</span>
        </Link>

        <nav className="flex items-center gap-6" aria-label="Main navigation">
          <NavLink to="/events" className={linkClass}>
            Events
          </NavLink>
          <NavLink
            to={user?.role === "admin" ? "/admin/events" : "/bookings"}
            className={linkClass}
          >
            {user?.role === "admin" ? "Manage Events" : "My Bookings"}
          </NavLink>

          <button
            type="button"
            onClick={logout}
            className="rounded-lg border border-white/30 px-4 py-2 text-sm font-medium transition hover:bg-white/10"
          >
            Log out
          </button>
        </nav>
      </div>
    </header>
  );
}

export default NavBar;
