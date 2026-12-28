import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowRight,
  BadgeCheck,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RotateCcw,
  Search,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { organizersApi } from "../../api/organizers.api";
import { extractApiError } from "../../api/auth.api";
import { useAuth } from "../../context/AuthContext";

export default function OrganizersDirectoryPage() {
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [searchInput, setSearchInput] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sort, setSort] = useState("followers");
  const [page, setPage] = useState(1);

  const [organizers, setOrganizers] = useState([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 12,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchOrganizers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await organizersApi.listPublic({
        search: debouncedSearch,
        sort,
        page,
        limit: 12,
      });
      setOrganizers(res.data || []);
      if (res.pagination) {
        setPagination(res.pagination);
      }
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load organizers."));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, sort, page]);

  useEffect(() => {
    fetchOrganizers();
  }, [fetchOrganizers]);

  const handleToggleFollow = async (organizer) => {
    if (!isAuthenticated) {
      toast("Sign in to follow organizers.");
      navigate("/login", { state: { from: location } });
      return;
    }

    if (togglingId) return;
    setTogglingId(organizer._id);
    try {
      const res = await organizersApi.toggleFollow(organizer._id);
      const { isFollowing, followerCount } = res.data || {};
      setOrganizers((prev) =>
        prev.map((item) =>
          item._id === organizer._id
            ? { ...item, isFollowing, followerCount }
            : item
        )
      );
      toast.success(
        isFollowing
          ? `Following ${organizer.organizerProfile?.orgName || organizer.name}`
          : `Unfollowed ${organizer.organizerProfile?.orgName || organizer.name}`
      );
    } catch (err) {
      toast.error(extractApiError(err, "Could not update follow status."));
    } finally {
      setTogglingId(null);
    }
  };

  const handleReset = () => {
    setSearchInput("");
    setDebouncedSearch("");
    setSort("followers");
    setPage(1);
  };

  const hasFilters = Boolean(searchInput.trim() || sort !== "followers");

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
            <Users className="h-3.5 w-3.5" />
            Verified Hosts &amp; Communities
          </span>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
            Explore Organizers
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Follow verified event hosts to stay updated when they announce upcoming conferences,
            workshops, and live experiences.
          </p>
        </div>

        {isAuthenticated && user?.role === "user" && (
          <Link to="/become-organizer" className="btn-primary shrink-0">
            Become an Organizer
            <ArrowRight className="h-4 w-4" />
          </Link>
        )}
      </div>

      {/* Search & Sort Bar */}
      <div className="mt-8 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search organizers by name or description..."
            className="input-field pl-10"
            aria-label="Search organizers"
          />
        </div>

        <div className="flex items-center gap-2.5">
          <select
            value={sort}
            onChange={(e) => {
              setSort(e.target.value);
              setPage(1);
            }}
            className="input-field w-full sm:w-auto"
            aria-label="Sort organizers"
          >
            <option value="followers">Sort: Most Followed</option>
            <option value="events">Sort: Most Upcoming Events</option>
            <option value="newest">Sort: Newest Hosts</option>
          </select>

          {hasFilters && (
            <button type="button" onClick={handleReset} className="btn-secondary py-2 text-xs">
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      <p className="mt-6 text-sm font-medium text-slate-600">
        {loading ? (
          "Loading verified organizers..."
        ) : (
          <>
            Showing <span className="font-bold text-slate-900">{organizers.length}</span> of{" "}
            <span className="font-bold text-slate-900">{pagination.total}</span> verified{" "}
            {pagination.total === 1 ? "organizer" : "organizers"}
          </>
        )}
      </p>

      {loading ? (
        <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((idx) => (
            <div
              key={idx}
              className="animate-pulse rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex items-center gap-4">
                <div className="h-14 w-14 rounded-2xl bg-slate-200" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-36 rounded bg-slate-200" />
                  <div className="h-3 w-24 rounded bg-slate-100" />
                </div>
              </div>
              <div className="mt-4 space-y-2">
                <div className="h-3 w-full rounded bg-slate-100" />
                <div className="h-3 w-4/5 rounded bg-slate-100" />
              </div>
              <div className="mt-6 h-9 w-full rounded-xl bg-slate-100" />
            </div>
          ))}
        </div>
      ) : organizers.length === 0 ? (
        <div className="mt-5 rounded-3xl border border-slate-200 bg-white p-14 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <Users className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-lg font-bold text-slate-900">No organizers found</h2>
          <p className="mt-1 text-sm text-slate-500">
            {debouncedSearch
              ? `No verified organizers matched "${debouncedSearch}".`
              : "Approved organizers will appear here once they join the platform."}
          </p>
          {hasFilters && (
            <div className="mt-6">
              <button type="button" onClick={handleReset} className="btn-primary">
                Clear Search
              </button>
            </div>
          )}
        </div>
      ) : (
        <>
          <div className="mt-5 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {organizers.map((org) => {
              const profile = org.organizerProfile || {};
              const orgName = profile.orgName || org.name;
              const profileUrl = profile.slug ? `/organizers/${profile.slug}` : `/organizers/${org._id}`;
              const isOwn = user && String(user._id) === String(org._id);
              const isBusy = togglingId === org._id;

              return (
                <article
                  key={org._id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md"
                >
                  <div>
                    <div className="flex items-start gap-4">
                      <Link to={profileUrl} className="shrink-0">
                        {profile.logoUrl ? (
                          <img
                            src={profile.logoUrl}
                            alt={orgName}
                            className="h-14 w-14 rounded-2xl border border-slate-200 object-cover"
                          />
                        ) : (
                          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-600 text-base font-bold text-white shadow-xs">
                            {orgName.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                      </Link>

                      <div className="min-w-0 flex-1">
                        <Link
                          to={profileUrl}
                          className="flex items-center gap-1.5 text-base font-bold text-slate-900 hover:text-indigo-600"
                        >
                          <span className="truncate">{orgName}</span>
                          <BadgeCheck className="h-4 w-4 shrink-0 text-indigo-600" />
                        </Link>
                        <p className="mt-0.5 text-xs text-slate-500">Hosted by {org.name}</p>
                      </div>
                    </div>

                    <p className="mt-4 line-clamp-2 min-h-[2.5rem] text-sm leading-relaxed text-slate-600">
                      {profile.bio || "Verified EventHub organizer."}
                    </p>

                    <div className="mt-4 flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <Users className="h-3.5 w-3.5 text-indigo-500" />
                        <strong className="text-slate-900">{org.followerCount}</strong>{" "}
                        {org.followerCount === 1 ? "Follower" : "Followers"}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        <strong className="text-slate-900">{org.upcomingEventCount}</strong>{" "}
                        Upcoming {org.upcomingEventCount === 1 ? "Event" : "Events"}
                      </span>
                    </div>
                  </div>

                  <div className="mt-5 flex items-center gap-2.5 border-t border-slate-100 pt-4">
                    <Link to={profileUrl} className="btn-secondary flex-1 py-2 text-xs">
                      View Profile
                    </Link>

                    {isOwn ? (
                      <Link to="/organizer/settings" className="btn-primary flex-1 py-2 text-xs">
                        Edit Profile
                      </Link>
                    ) : (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleToggleFollow(org)}
                        className={`flex-1 py-2 text-xs ${
                          org.isFollowing
                            ? "btn-secondary border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                            : "btn-primary"
                        }`}
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : org.isFollowing ? (
                          <UserCheck className="h-3.5 w-3.5" />
                        ) : (
                          <UserPlus className="h-3.5 w-3.5" />
                        )}
                        {org.isFollowing ? "Following" : "Follow"}
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>

          {pagination.totalPages > 1 && (
            <div className="mt-8 flex items-center justify-center gap-3">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="btn-secondary py-2"
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>
              <span className="text-sm font-semibold text-slate-600">
                Page {pagination.page} of {pagination.totalPages}
              </span>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                className="btn-secondary py-2"
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
