import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Calendar,
  ChevronDown,
  Compass,
  LayoutDashboard,
  LogOut,
  Menu,
  Receipt,
  ShieldCheck,
  Sparkles,
  Ticket,
  Users,
  X,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";

const ROLE_BADGE_STYLES = {
  admin: "bg-rose-50 text-rose-700 ring-rose-600/20",
  organizer: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  user: "bg-slate-100 text-slate-700 ring-slate-500/20",
};

const ROLE_LABELS = {
  admin: "Admin",
  organizer: "Organizer",
  user: "Attendee",
};

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const handleLogout = () => {
    logout();
    setMenuOpen(false);
    setMobileOpen(false);
    toast.success("Signed out successfully");
    navigate("/login");
  };

  const navLinkClass = ({ isActive }) =>
    `inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition ${
      isActive
        ? "bg-indigo-50 text-indigo-700"
        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
    }`;

  const initials = (user?.name || "U")
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link to="/" className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm">
              <Calendar className="h-5 w-5" />
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900">
              Event<span className="text-indigo-600">Hub</span>
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            <NavLink to="/" end className={navLinkClass}>
              <Compass className="h-4 w-4" />
              Explore
            </NavLink>

            <NavLink to="/organizers" end className={navLinkClass}>
              <Users className="h-4 w-4" />
              Organizers
            </NavLink>

            {isAuthenticated && (
              <>
                <NavLink to="/my-tickets" className={navLinkClass}>
                  <Ticket className="h-4 w-4" />
                  My Tickets
                </NavLink>
                <NavLink to="/my-orders" className={navLinkClass}>
                  <Receipt className="h-4 w-4" />
                  My Orders
                </NavLink>
              </>
            )}

            {isAuthenticated && user?.role === "user" && (
              <NavLink to="/become-organizer" className={navLinkClass}>
                <Sparkles className="h-4 w-4" />
                Host Events
                {user?.organizerStatus === "pending" && (
                  <span className="ml-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                    Pending
                  </span>
                )}
              </NavLink>
            )}

            {isAuthenticated && user?.role === "organizer" && (
              <NavLink to="/organizer" className={navLinkClass}>
                <LayoutDashboard className="h-4 w-4" />
                Organizer Studio
              </NavLink>
            )}

            {isAuthenticated && user?.role === "admin" && (
              <NavLink to="/admin" className={navLinkClass}>
                <ShieldCheck className="h-4 w-4" />
                Admin Panel
              </NavLink>
            )}
          </nav>
        </div>

        <div className="hidden items-center gap-3 md:flex">
          {!isAuthenticated ? (
            <>
              <Link to="/login" className="btn-secondary">
                Sign In
              </Link>
              <Link to="/register" className="btn-primary">
                Get Started
              </Link>
            </>
          ) : (
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setMenuOpen((prev) => !prev)}
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white py-1.5 pl-2 pr-3 text-left shadow-sm transition hover:bg-slate-50"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                  {initials}
                </span>
                <div className="leading-tight">
                  <p className="max-w-[130px] truncate text-sm font-semibold text-slate-900">
                    {user?.name}
                  </p>
                  <span
                    className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${
                      ROLE_BADGE_STYLES[user?.role] || ROLE_BADGE_STYLES.user
                    }`}
                  >
                    {ROLE_LABELS[user?.role] || "Attendee"}
                  </span>
                </div>
                <ChevronDown className="h-4 w-4 text-slate-400" />
              </button>

              {menuOpen && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg ring-1 ring-slate-900/5">
                  <div className="border-b border-slate-100 px-3 py-2.5">
                    <p className="truncate text-sm font-semibold text-slate-900">{user?.name}</p>
                    <p className="truncate text-xs text-slate-500">{user?.email}</p>
                  </div>
                  <div className="py-1">
                    <Link
                      to="/my-tickets"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <Ticket className="h-4 w-4 text-slate-400" />
                      My Tickets
                    </Link>
                    <Link
                      to="/my-orders"
                      onClick={() => setMenuOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                    >
                      <Receipt className="h-4 w-4 text-slate-400" />
                      My Orders
                    </Link>
                    {user?.role === "organizer" && (
                      <Link
                        to="/organizer"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <LayoutDashboard className="h-4 w-4 text-slate-400" />
                        Organizer Studio
                      </Link>
                    )}
                    {user?.role === "admin" && (
                      <Link
                        to="/admin"
                        onClick={() => setMenuOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"
                      >
                        <ShieldCheck className="h-4 w-4 text-slate-400" />
                        Admin Panel
                      </Link>
                    )}
                  </div>
                  <div className="border-t border-slate-100 pt-1">
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex items-center justify-center rounded-lg p-2 text-slate-600 hover:bg-slate-100 md:hidden"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 pb-4 pt-3 md:hidden">
          <div className="flex flex-col gap-1">
            <NavLink to="/" end onClick={() => setMobileOpen(false)} className={navLinkClass}>
              <Compass className="h-4 w-4" />
              Explore
            </NavLink>

            <NavLink
              to="/organizers"
              end
              onClick={() => setMobileOpen(false)}
              className={navLinkClass}
            >
              <Users className="h-4 w-4" />
              Organizers
            </NavLink>

            {isAuthenticated ? (
              <>
                <NavLink
                  to="/my-tickets"
                  onClick={() => setMobileOpen(false)}
                  className={navLinkClass}
                >
                  <Ticket className="h-4 w-4" />
                  My Tickets
                </NavLink>
                <NavLink
                  to="/my-orders"
                  onClick={() => setMobileOpen(false)}
                  className={navLinkClass}
                >
                  <Receipt className="h-4 w-4" />
                  My Orders
                </NavLink>
                {user?.role === "user" && (
                  <NavLink
                    to="/become-organizer"
                    onClick={() => setMobileOpen(false)}
                    className={navLinkClass}
                  >
                    <Sparkles className="h-4 w-4" />
                    Host Events
                  </NavLink>
                )}
                {user?.role === "organizer" && (
                  <NavLink
                    to="/organizer"
                    onClick={() => setMobileOpen(false)}
                    className={navLinkClass}
                  >
                    <LayoutDashboard className="h-4 w-4" />
                    Organizer Studio
                  </NavLink>
                )}
                {user?.role === "admin" && (
                  <NavLink
                    to="/admin"
                    onClick={() => setMobileOpen(false)}
                    className={navLinkClass}
                  >
                    <ShieldCheck className="h-4 w-4" />
                    Admin Panel
                  </NavLink>
                )}
                <div className="mt-2 border-t border-slate-100 pt-3">
                  <div className="mb-2 px-3">
                    <p className="text-sm font-semibold text-slate-900">{user?.name}</p>
                    <p className="text-xs text-slate-500">{user?.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-rose-600 hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4" />
                    Sign Out
                  </button>
                </div>
              </>
            ) : (
              <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3">
                <Link
                  to="/login"
                  onClick={() => setMobileOpen(false)}
                  className="btn-secondary w-full"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="btn-primary w-full"
                >
                  Get Started
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
