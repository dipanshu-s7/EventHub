import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  BarChart3,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Globe,
  Loader2,
  Search,
  UserCheck,
  Users,
  X,
  XCircle,
} from "lucide-react";
import DashboardLayout from "../../components/layout/DashboardLayout";
import { adminApi } from "../../api/admin.api";
import { extractApiError } from "../../api/auth.api";

const STATUS_TABS = [
  { key: "pending", label: "Pending" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

const STATUS_BADGE = {
  pending: "bg-amber-50 text-amber-800 ring-amber-600/20",
  approved: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  rejected: "bg-rose-50 text-rose-700 ring-rose-600/20",
};

export default function AdminOrganizersPage() {
  const [activeStatus, setActiveStatus] = useState("pending");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [applications, setApplications] = useState([]);
  const [counts, setCounts] = useState({ pending: 0, approved: 0, rejected: 0 });
  const [loading, setLoading] = useState(true);
  const [actionUserId, setActionUserId] = useState(null);

  const [rejectModalTarget, setRejectModalTarget] = useState(null);
  const [rejectionReason, setRejectionReason] = useState("");

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApi.listOrganizers({
        status: activeStatus,
        search: debouncedSearch,
      });
      setApplications(res.data || []);
      if (res.counts) {
        setCounts(res.counts);
      }
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load organizer applications."));
    } finally {
      setLoading(false);
    }
  }, [activeStatus, debouncedSearch]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const handleApprove = async (applicant) => {
    setActionUserId(applicant._id);
    try {
      await adminApi.reviewOrganizer(applicant._id, { decision: "approved" });
      toast.success(`${applicant.organizerProfile?.orgName || applicant.name} approved!`);
      await fetchApplications();
    } catch (err) {
      toast.error(extractApiError(err, "Could not approve application."));
    } finally {
      setActionUserId(null);
    }
  };

  const openRejectModal = (applicant) => {
    setRejectModalTarget(applicant);
    setRejectionReason(applicant.organizerProfile?.rejectionReason || "");
  };

  const closeRejectModal = () => {
    setRejectModalTarget(null);
    setRejectionReason("");
  };

  const handleConfirmReject = async (e) => {
    e.preventDefault();
    if (!rejectModalTarget) return;

    setActionUserId(rejectModalTarget._id);
    try {
      await adminApi.reviewOrganizer(rejectModalTarget._id, {
        decision: "rejected",
        rejectionReason: rejectionReason.trim(),
      });
      toast.success(
        `${rejectModalTarget.organizerProfile?.orgName || rejectModalTarget.name} rejected.`
      );
      closeRejectModal();
      await fetchApplications();
    } catch (err) {
      toast.error(extractApiError(err, "Could not reject application."));
    } finally {
      setActionUserId(null);
    }
  };

  const adminNavItems = [
    { to: "/admin", label: "Platform Overview", icon: BarChart3, end: true },
    {
      to: "/admin/organizers",
      label: "Organizers",
      icon: UserCheck,
      badge: counts.pending > 0 ? counts.pending : null,
    },
    { to: "/admin/events", label: "Event Moderation", icon: Calendar },
  ];

  return (
    <DashboardLayout
      badge="Admin Panel"
      title="Moderation Console"
      subtitle="Review organizers and keep events safe"
      navItems={adminNavItems}
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Organizer Applications
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Approve trusted hosts or provide feedback on rejected applications.
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_TABS.map((tab) => {
              const isActive = activeStatus === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveStatus(tab.key)}
                  className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition ${
                    isActive
                      ? "bg-indigo-600 text-white shadow-sm"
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
              placeholder="Search org or applicant..."
              className="input-field py-2 pl-9"
            />
          </div>
        </div>

        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="animate-pulse rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
              >
                <div className="flex items-start gap-4">
                  <div className="h-12 w-12 rounded-xl bg-slate-200" />
                  <div className="flex-1 space-y-2.5">
                    <div className="h-4 w-48 rounded bg-slate-200" />
                    <div className="h-3 w-72 rounded bg-slate-100" />
                    <div className="h-3 w-full max-w-lg rounded bg-slate-100" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : applications.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <Users className="h-6 w-6" />
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-900">
              No {activeStatus} organizer applications
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {debouncedSearch
                ? `No matches found for "${debouncedSearch}".`
                : `There are currently no organizer profiles in the ${activeStatus} queue.`}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {applications.map((applicant) => {
              const profile = applicant.organizerProfile || {};
              const isBusy = actionUserId === applicant._id;

              return (
                <article
                  key={applicant._id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-slate-300"
                >
                  <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-4">
                      {profile.logoUrl ? (
                        <img
                          src={profile.logoUrl}
                          alt={profile.orgName}
                          className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 object-cover"
                        />
                      ) : (
                        <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-base font-bold text-indigo-700">
                          {(profile.orgName || applicant.name || "O").slice(0, 2).toUpperCase()}
                        </div>
                      )}

                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-lg font-bold text-slate-900">
                            {profile.orgName || "Untitled Organization"}
                          </h2>
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${
                              STATUS_BADGE[applicant.organizerStatus] || STATUS_BADGE.pending
                            }`}
                          >
                            {applicant.organizerStatus}
                          </span>
                        </div>

                        <p className="mt-0.5 text-xs text-slate-500">
                          Applicant: <span className="font-medium text-slate-700">{applicant.name}</span>{" "}
                          ({applicant.email})
                          {profile.appliedAt && (
                            <> · Applied {new Date(profile.appliedAt).toLocaleDateString()}</>
                          )}
                        </p>

                        {profile.bio && (
                          <p className="mt-3 text-sm leading-relaxed text-slate-600">{profile.bio}</p>
                        )}

                        <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                          {profile.website && (
                            <a
                              href={profile.website}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline"
                            >
                              <Globe className="h-3.5 w-3.5" />
                              Website
                            </a>
                          )}
                          {applicant.organizerStatus === "approved" && profile.slug && (
                            <Link
                              to={`/organizers/${profile.slug}`}
                              className="inline-flex items-center gap-1 font-medium text-emerald-700 hover:underline"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                              View Public Profile
                            </Link>
                          )}
                        </div>

                        {applicant.organizerStatus === "rejected" && profile.rejectionReason && (
                          <div className="mt-3 rounded-xl border border-rose-100 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                            <span className="font-semibold">Rejection reason:</span>{" "}
                            {profile.rejectionReason}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {applicant.organizerStatus !== "approved" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleApprove(applicant)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          )}
                          Approve
                        </button>
                      )}

                      {applicant.organizerStatus !== "rejected" && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => openRejectModal(applicant)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-60"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Reject
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {rejectModalTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Reject Organizer Application</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Applicant:{" "}
                  <span className="font-semibold text-slate-700">
                    {rejectModalTarget.organizerProfile?.orgName || rejectModalTarget.name}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={closeRejectModal}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Close modal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmReject} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="reject-reason"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Reason for rejection <span className="font-normal text-slate-400">(optional)</span>
                </label>
                <textarea
                  id="reject-reason"
                  rows={4}
                  maxLength={500}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder="Share helpful guidance so the applicant knows what to improve before reapplying..."
                  className="input-field resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2">
                <button type="button" onClick={closeRejectModal} className="btn-secondary">
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionUserId === rejectModalTarget._id}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-60"
                >
                  {actionUserId === rejectModalTarget._id ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Rejecting...
                    </>
                  ) : (
                    "Confirm Rejection"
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
