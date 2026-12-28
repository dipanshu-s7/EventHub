import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  BarChart3,
  Calendar,
  ExternalLink,
  EyeOff,
  Globe,
  Loader2,
  MapPin,
  Pencil,
  Plus,
  QrCode,
  Settings,
  Trash2,
  Video,
  X,
  XCircle,
} from "lucide-react";
import DashboardLayout from "../../components/layout/DashboardLayout";
import { useAuth } from "../../context/AuthContext";
import { eventsApi } from "../../api/events.api";
import { extractApiError } from "../../api/auth.api";

const STATUS_TABS = [
  { key: "all", label: "All" },
  { key: "published", label: "Published" },
  { key: "draft", label: "Draft" },
  { key: "cancelled", label: "Cancelled" },
];

const STATUS_STYLES = {
  published: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  draft: "bg-amber-50 text-amber-800 ring-amber-600/20",
  cancelled: "bg-rose-50 text-rose-700 ring-rose-600/20",
};

export default function OrganizerEventsPage() {
  const { user } = useAuth();
  const profile = user?.organizerProfile || {};

  const [statusFilter, setStatusFilter] = useState("all");
  const [events, setEvents] = useState([]);
  const [counts, setCounts] = useState({ all: 0, published: 0, draft: 0, cancelled: 0 });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchMyEvents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await eventsApi.listMyEvents(statusFilter);
      setEvents(res.data || []);
      if (res.counts) setCounts(res.counts);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load your events."));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchMyEvents();
  }, [fetchMyEvents]);

  const handleStatusChange = async (event, nextStatus) => {
    setBusyId(event._id);
    try {
      await eventsApi.updateStatus(event._id, nextStatus);
      toast.success(`"${event.title}" is now ${nextStatus}.`);
      await fetchMyEvents();
    } catch (err) {
      toast.error(extractApiError(err, "Could not update event status."));
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget._id);
    try {
      await eventsApi.remove(deleteTarget._id);
      toast.success(`Deleted "${deleteTarget.title}".`);
      setDeleteTarget(null);
      await fetchMyEvents();
    } catch (err) {
      toast.error(extractApiError(err, "Could not delete event."));
    } finally {
      setBusyId(null);
    }
  };

  const organizerNavItems = [
    { to: "/organizer", label: "Overview", icon: BarChart3, end: true },
    {
      to: "/organizer/events",
      label: "My Events",
      icon: Calendar,
      badge: counts.all > 0 ? counts.all : null,
    },
    { to: "/organizer/settings", label: "Profile Settings", icon: Settings },
  ];

  return (
    <DashboardLayout
      badge="Organizer Studio"
      title={profile.orgName || "Your Organization"}
      subtitle={profile.slug ? `/organizers/${profile.slug}` : "Manage your events"}
      navItems={organizerNavItems}
      footerLink={
        profile.slug
          ? { to: `/organizers/${profile.slug}`, label: "View Public Profile" }
          : null
      }
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">My Events</h1>
            <p className="mt-1 text-sm text-slate-500">
              Create multi-tier listings, publish drafts, and manage your upcoming schedule.
            </p>
          </div>
          <Link to="/organizer/events/new" className="btn-primary">
            <Plus className="h-4 w-4" />
            Create Event
          </Link>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
          {STATUS_TABS.map((tab) => {
            const isActive = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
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

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center gap-4">
                  <div className="h-20 w-32 rounded-xl bg-slate-200" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-56 rounded bg-slate-200" />
                    <div className="h-3 w-40 rounded bg-slate-100" />
                    <div className="h-3 w-64 rounded bg-slate-100" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : events.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 bg-white p-12 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
              <Calendar className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-bold text-slate-900">
              {statusFilter === "all"
                ? "You haven't created any events yet"
                : `No ${statusFilter} events`}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Launch your first event with custom ticket tiers and a Cloudinary cover banner.
            </p>
            <div className="mt-6">
              <Link to="/organizer/events/new" className="btn-primary">
                <Plus className="h-4 w-4" />
                Create Your First Event
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            {events.map((event) => {
              const isBusy = busyId === event._id;
              const priceLabel = event.minPrice === 0 ? "Free" : `From ₹${event.minPrice}`;

              return (
                <article
                  key={event._id}
                  className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
                >
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                    <Link
                      to={`/events/${event.slug || event._id}`}
                      className="block h-28 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:w-44"
                    >
                      {event.bannerUrl ? (
                        <img
                          src={event.bannerUrl}
                          alt={event.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center bg-indigo-50 text-indigo-300">
                          <Calendar className="h-8 w-8" />
                        </div>
                      )}
                    </Link>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${
                            STATUS_STYLES[event.status] || STATUS_STYLES.draft
                          }`}
                        >
                          {event.status}
                        </span>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                          {event.category}
                        </span>
                        <span className="text-xs font-semibold text-slate-700">{priceLabel}</span>
                      </div>

                      <h2 className="mt-2 text-lg font-bold text-slate-900">{event.title}</h2>

                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                          {new Date(event.startDate).toLocaleString(undefined, {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          {event.venueType === "online" ? (
                            <>
                              <Video className="h-3.5 w-3.5" /> Online
                            </>
                          ) : (
                            <>
                              <MapPin className="h-3.5 w-3.5" />
                              {[event.location?.venueName, event.location?.city]
                                .filter(Boolean)
                                .join(", ")}
                            </>
                          )}
                        </span>
                        <span>
                          Tickets:{" "}
                          <strong className="text-slate-700">
                            {event.totalSold || 0}/{event.totalCapacity || 0}
                          </strong>{" "}
                          sold · {event.ticketTiers?.length || 0} tier(s)
                        </span>
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                        <Link
                          to={`/organizer/events/${event._id}/manage`}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-indigo-700"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          Manage &amp; Check-In
                        </Link>

                        <Link
                          to={`/events/${event.slug || event._id}`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                          View
                        </Link>

                        <Link
                          to={`/organizer/events/${event._id}/edit`}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Link>

                        {event.status !== "published" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusChange(event, "published")}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Globe className="h-3.5 w-3.5" />
                            )}
                            Publish
                          </button>
                        )}

                        {event.status === "published" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusChange(event, "draft")}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60"
                          >
                            <EyeOff className="h-3.5 w-3.5" />
                            Unpublish
                          </button>
                        )}

                        {event.status !== "cancelled" && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusChange(event, "cancelled")}
                            className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-60"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Cancel
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => setDeleteTarget(event)}
                          className="ml-auto inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-60"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Delete Event?</h2>
                <p className="mt-1 text-sm text-slate-600">
                  Are you sure you want to permanently delete{" "}
                  <span className="font-semibold text-slate-900">{deleteTarget.title}</span>?
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-500">
              Note: Events with confirmed orders cannot be deleted and must be cancelled instead.
            </p>
            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="btn-secondary"
              >
                Keep Event
              </button>
              <button
                type="button"
                disabled={busyId === deleteTarget._id}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {busyId === deleteTarget._id ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Deleting...
                  </>
                ) : (
                  "Delete Permanently"
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </DashboardLayout>
  );
}
