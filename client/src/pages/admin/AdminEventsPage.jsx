import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  BarChart3,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  EyeOff,
  Loader2,
  Search,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";
import DashboardLayout from "../../components/layout/DashboardLayout";
import { adminApi } from "../../api/admin.api";
import { extractApiError } from "../../api/auth.api";

const STATUS_TABS = [
  { key: "all", label: "All" },
  { key: "published", label: "Published" },
  { key: "draft", label: "Draft" },
  { key: "cancelled", label: "Cancelled" },
];

const STATUS_BADGE = {
  published: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  draft: "bg-amber-50 text-amber-800 ring-amber-600/20",
  cancelled: "bg-rose-50 text-rose-700 ring-rose-600/20",
};

export default function AdminEventsPage() {
  const [activeStatus, setActiveStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [page, setPage] = useState(1);

  const [events, setEvents] = useState([]);
  const [counts, setCounts] = useState({ all: 0, published: 0, draft: 0, cancelled: 0 });
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const [moderateModal, setModerateModal] = useState(null); // { event, status: "draft"|"cancelled" }
  const [reason, setReason] = useState("");
  const [moderating, setModerating] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listEvents({
        status: activeStatus,
        search: debouncedSearch,
        page,
        limit: 20,
      });
      setEvents(res.data || []);
      if (res.counts) setCounts(res.counts);
      if (res.pagination) setPagination(res.pagination);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load platform events."));
    } finally {
      setLoading(false);
    }
  }, [activeStatus, debouncedSearch, page]);

  useEffect(() => {
    fetchEvents();
  }, [fetchEvents]);

  const openModerateModal = (event, status) => {
    setModerateModal({ event, status });
    setReason("");
  };

  const closeModerateModal = () => {
    setModerateModal(null);
    setReason("");
  };

  const handleConfirmModerate = async (e) => {
    e.preventDefault();
    if (!moderateModal) return;

    setModerating(true);
    try {
      await adminApi.moderateEvent(moderateModal.event._id, {
        status: moderateModal.status,
        reason: reason.trim(),
      });
      toast.success(
        `"${moderateModal.event.title}" moved to ${
          moderateModal.status === "draft" ? "draft (unpublished)" : "cancelled"
        }.`
      );
      closeModerateModal();
      await fetchEvents();
    } catch (err) {
      toast.error(extractApiError(err, "Failed to moderate event."));
    } finally {
      setModerating(false);
    }
  };

  const adminNavItems = [
    { to: "/admin", label: "Platform Overview", icon: BarChart3, end: true },
    { to: "/admin/organizers", label: "Organizers", icon: UserCheck },
    {
      to: "/admin/events",
      label: "Event Moderation",
      icon: Calendar,
      badge: counts.published > 0 ? counts.published : null,
    },
  ];

  return (
    <DashboardLayout
      badge="Admin Panel"
      title="Moderation Console"
      subtitle="Review organizers and keep events safe"
      navItems={adminNavItems}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Event Moderation</h1>
          <p className="mt-1 text-sm text-slate-500">
            Inspect all platform listings across organizers and unpublish or cancel policy-violating
            events.
          </p>
        </div>

        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_TABS.map((tab) => {
              const isActive = activeStatus === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setActiveStatus(tab.key);
                    setPage(1);
                  }}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                    isActive
                      ? "bg-indigo-600 text-white shadow-xs"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                      isActive ? "bg-indigo-500 text-white" : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {counts[tab.key] ?? 0}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, city, organizer..."
              className="input-field py-2 pl-9"
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center gap-4">
                  <div className="h-16 w-28 rounded-xl bg-slate-200" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-60 rounded bg-slate-200" />
                    <div className="h-3 w-44 rounded bg-slate-100" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-sm">
            <Calendar className="mx-auto h-8 w-8 text-slate-300" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">No events found</h2>
            <p className="mt-1 text-sm text-slate-500">
              {debouncedSearch
                ? `No events matched "${debouncedSearch}".`
                : `There are no events in the ${activeStatus} view.`}
            </p>
          </div>
        ) : (
          <>
            <div className="space-y-3">
              {events.map((event) => (
                <article
                  key={event._id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
                >
                  <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-4">
                      <div className="h-16 w-28 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                        {event.bannerUrl ? (
                          <img
                            src={event.bannerUrl}
                            alt={event.title}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="flex h-full w-full items-center justify-center bg-indigo-50 text-indigo-300">
                            <Calendar className="h-5 w-5" />
                          </div>
                        )}
                      </div>

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-bold text-slate-900">{event.title}</h2>
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${
                              STATUS_BADGE[event.status] || STATUS_BADGE.draft
                            }`}
                          >
                            {event.status}
                          </span>
                        </div>

                        <p className="mt-1 text-xs text-slate-500">
                          Host:{" "}
                          <span className="font-semibold text-slate-700">
                            {event.organizer?.orgName || "Unknown"}
                          </span>{" "}
                          {event.organizer?.email ? `(${event.organizer.email})` : ""} ·{" "}
                          {event.category} · {new Date(event.startDate).toLocaleDateString()}
                        </p>

                        <p className="mt-1 text-xs text-slate-500">
                          {event.minPrice === 0 ? "Free" : `From ₹${event.minPrice}`} ·{" "}
                          {event.totalSold || 0}/{event.totalCapacity || 0} tickets sold
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Link
                        to={`/events/${event.slug || event._id}`}
                        className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                        Inspect
                      </Link>

                      {event.status === "published" && (
                        <button
                          type="button"
                          onClick={() => openModerateModal(event, "draft")}
                          className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                        >
                          <EyeOff className="h-3.5 w-3.5" />
                          Unpublish
                        </button>
                      )}

                      {event.status !== "cancelled" && (
                        <button
                          type="button"
                          onClick={() => openModerateModal(event, "cancelled")}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>

            {pagination.totalPages > 1 && (
              <div className="flex items-center justify-center gap-3 pt-2">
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

      {moderateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  {moderateModal.status === "draft" ? "Unpublish Event" : "Cancel Event"}
                </h2>
                <p className="mt-1 text-xs text-slate-500">
                  Event:{" "}
                  <span className="font-semibold text-slate-700">{moderateModal.event.title}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={closeModerateModal}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmModerate} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="mod-reason"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Moderation note for organizer{" "}
                  <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <textarea
                  id="mod-reason"
                  rows={4}
                  maxLength={500}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Explain why this event is being unpublished or cancelled..."
                  className="input-field resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button type="button" onClick={closeModerateModal} className="btn-secondary">
                  Keep as Is
                </button>
                <button
                  type="submit"
                  disabled={moderating}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white shadow-sm disabled:opacity-60 ${
                    moderateModal.status === "cancelled"
                      ? "bg-rose-600 hover:bg-rose-700"
                      : "bg-amber-600 hover:bg-amber-700"
                  }`}
                >
                  {moderating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Applying...
                    </>
                  ) : moderateModal.status === "draft" ? (
                    "Confirm Unpublish"
                  ) : (
                    "Confirm Cancellation"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
