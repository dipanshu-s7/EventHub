import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowRight,
  BarChart3,
  Calendar,
  CheckCircle2,
  IndianRupee,
  Plus,
  Settings,
  Ticket,
  Users,
} from "lucide-react";
import DashboardLayout from "../../components/layout/DashboardLayout";
import SalesTrendChart from "../../components/charts/SalesTrendChart";
import { useAuth } from "../../context/AuthContext";
import { analyticsApi } from "../../api/analytics.api";
import { extractApiError } from "../../api/auth.api";

const RANGE_OPTIONS = [7, 14, 30, 90];

export default function OrganizerOverviewPage() {
  const { user } = useAuth();
  const profile = user?.organizerProfile || {};

  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await analyticsApi.getOrganizerOverview(days);
      setData(res.data || null);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load organizer analytics."));
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const kpis = data?.kpis || {
    totalRevenue: 0,
    totalOrders: 0,
    ticketsSold: 0,
    totalCheckIns: 0,
    checkInRate: 0,
    followerCount: 0,
    totalEvents: 0,
    publishedEvents: 0,
  };

  const organizerNavItems = [
    { to: "/organizer", label: "Overview", icon: BarChart3, end: true },
    { to: "/organizer/events", label: "My Events", icon: Calendar },
    { to: "/organizer/settings", label: "Profile Settings", icon: Settings },
  ];

  return (
    <DashboardLayout
      badge="Organizer Studio"
      title={profile.orgName || "Your Organization"}
      subtitle={profile.slug ? `/organizers/${profile.slug}` : "Performance & Insights"}
      navItems={organizerNavItems}
      footerLink={
        profile.slug
          ? { to: `/organizers/${profile.slug}`, label: "View Public Profile" }
          : null
      }
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Organizer Overview
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Track revenue, ticket velocity, attendance check-ins, and follower growth.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 text-xs font-semibold shadow-xs">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setDays(opt)}
                  className={`rounded-lg px-2.5 py-1.5 transition ${
                    days === opt
                      ? "bg-indigo-600 text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  {opt}d
                </button>
              ))}
            </div>

            <Link to="/organizer/events/new" className="btn-primary py-2 text-xs">
              <Plus className="h-4 w-4" />
              Create Event
            </Link>
          </div>
        </div>

        {/* KPI Cards */}
        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {[1, 2, 3, 4].map((idx) => (
              <div
                key={idx}
                className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Total Revenue
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <IndianRupee className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-slate-900">
                ₹{Number(kpis.totalRevenue).toLocaleString("en-IN")}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Across {kpis.totalOrders} confirmed order{kpis.totalOrders === 1 ? "" : "s"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Tickets Sold
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <Ticket className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-slate-900">{kpis.ticketsSold}</p>
              <p className="mt-1 text-xs text-slate-500">
                {kpis.publishedEvents} published of {kpis.totalEvents} event
                {kpis.totalEvents === 1 ? "" : "s"}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Check-Ins
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <CheckCircle2 className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-slate-900">
                {kpis.totalCheckIns}{" "}
                <span className="text-sm font-semibold text-emerald-600">
                  ({kpis.checkInRate}%)
                </span>
              </p>
              <p className="mt-1 text-xs text-slate-500">Verified entry scans</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Followers
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                  <Users className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-slate-900">{kpis.followerCount}</p>
              <p className="mt-1 text-xs text-slate-500">Subscribed to your profile</p>
            </div>
          </div>
        )}

        {/* Sales Trend Chart */}
        {loading ? (
          <div className="h-80 animate-pulse rounded-3xl border border-slate-200 bg-white p-6 shadow-sm" />
        ) : (
          <SalesTrendChart
            data={data?.dailySales || []}
            title={`Sales Performance (Last ${days} Days)`}
            subtitle="Daily revenue and ticket volume across all of your events"
          />
        )}

        {/* Top Performing Events */}
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Top Events by Sales</h2>
              <p className="text-xs text-slate-500">
                Click any event to inspect tier analytics and manage attendee check-ins
              </p>
            </div>
            <Link
              to="/organizer/events"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
            >
              All Events
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="mt-4 space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : !data?.topEvents || data.topEvents.length === 0 ? (
            <div className="mt-5 rounded-2xl border border-dashed border-slate-200 p-8 text-center">
              <p className="text-sm font-semibold text-slate-700">No confirmed ticket sales yet</p>
              <p className="mt-1 text-xs text-slate-500">
                Publish an event and share your listing to start tracking performance here.
              </p>
            </div>
          ) : (
            <div className="mt-4 divide-y divide-slate-100">
              {data.topEvents.map((ev) => {
                const fillPct =
                  ev.totalCapacity > 0
                    ? Math.min(100, Math.round((ev.ticketsSold / ev.totalCapacity) * 100))
                    : 0;
                return (
                  <div
                    key={ev.eventId}
                    className="flex flex-wrap items-center justify-between gap-4 py-3.5"
                  >
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/organizer/events/${ev.eventId}/manage`}
                        className="truncate text-sm font-bold text-slate-900 hover:text-indigo-600"
                      >
                        {ev.title}
                      </Link>
                      <div className="mt-1 flex items-center gap-3 text-xs text-slate-500">
                        <span>
                          {ev.ticketsSold}/{ev.totalCapacity} sold ({fillPct}%)
                        </span>
                        <span>·</span>
                        <span>{ev.orders} order(s)</span>
                      </div>
                    </div>

                    <div className="flex items-center gap-4">
                      <span className="text-sm font-extrabold text-slate-900">
                        ₹{Number(ev.revenue).toLocaleString("en-IN")}
                      </span>
                      <Link
                        to={`/organizer/events/${ev.eventId}/manage`}
                        className="btn-secondary py-1.5 text-xs"
                      >
                        Manage
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </DashboardLayout>
  );
}
