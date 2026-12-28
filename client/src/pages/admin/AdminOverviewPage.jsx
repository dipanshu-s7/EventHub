import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  BarChart3,
  Calendar,
  Clock,
  IndianRupee,
  Ticket,
  UserCheck,
  Users,
} from "lucide-react";
import DashboardLayout from "../../components/layout/DashboardLayout";
import SalesTrendChart from "../../components/charts/SalesTrendChart";
import { analyticsApi } from "../../api/analytics.api";
import { extractApiError } from "../../api/auth.api";

const RANGE_OPTIONS = [7, 14, 30, 90];

export default function AdminOverviewPage() {
  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await analyticsApi.getAdminOverview(days);
      setData(res.data || null);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load platform analytics."));
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const kpis = data?.kpis || {
    totalUsers: 0,
    approvedOrganizers: 0,
    pendingOrganizers: 0,
    totalEvents: 0,
    publishedEvents: 0,
    grossTicketVolume: 0,
    confirmedOrders: 0,
    ticketsSold: 0,
    totalCheckIns: 0,
  };

  const adminNavItems = [
    { to: "/admin", label: "Platform Overview", icon: BarChart3, end: true },
    {
      to: "/admin/organizers",
      label: "Organizers",
      icon: UserCheck,
      badge: kpis.pendingOrganizers > 0 ? kpis.pendingOrganizers : null,
    },
    { to: "/admin/events", label: "Event Moderation", icon: Calendar },
  ];

  return (
    <DashboardLayout
      badge="Admin Panel"
      title="Moderation Console"
      subtitle="Platform health, GTV & approvals"
      navItems={adminNavItems}
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Platform Overview
            </h1>
            <p className="mt-1 text-sm text-slate-500">
              Live gross ticket volume, organizer approvals, and active event supply.
            </p>
          </div>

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
        </div>

        {/* Pending organizer callout */}
        {!loading && kpis.pendingOrganizers > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3.5 text-sm text-amber-950">
            <div className="flex items-center gap-2.5">
              <Clock className="h-4 w-4 text-amber-600" />
              <span>
                <strong>{kpis.pendingOrganizers}</strong> organizer application
                {kpis.pendingOrganizers === 1 ? " is" : "s are"} waiting for review.
              </span>
            </div>
            <Link
              to="/admin/organizers"
              className="inline-flex items-center gap-1 text-xs font-bold text-amber-900 underline hover:text-amber-700"
            >
              Review Queue
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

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
                  Gross Ticket Volume
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <IndianRupee className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-slate-900">
                ₹{Number(kpis.grossTicketVolume).toLocaleString("en-IN")}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {kpis.confirmedOrders} orders · {kpis.ticketsSold} tickets
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Total Users
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                  <Users className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-slate-900">{kpis.totalUsers}</p>
              <p className="mt-1 text-xs text-slate-500">Registered platform accounts</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Organizers
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <UserCheck className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-slate-900">
                {kpis.approvedOrganizers}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {kpis.pendingOrganizers} pending review
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Published Events
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Ticket className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-3 text-2xl font-extrabold text-slate-900">
                {kpis.publishedEvents}{" "}
                <span className="text-sm font-medium text-slate-400">/ {kpis.totalEvents}</span>
              </p>
              <p className="mt-1 text-xs text-slate-500">{kpis.totalCheckIns} total check-ins</p>
            </div>
          </div>
        )}

        {/* Daily GTV / Orders Trend */}
        {loading ? (
          <div className="h-80 animate-pulse rounded-3xl border border-slate-200 bg-white p-6 shadow-sm" />
        ) : (
          <SalesTrendChart
            data={data?.dailyTrend || []}
            title={`Platform GTV & Ticket Volume (Last ${days} Days)`}
            subtitle="Daily confirmed transactions across all organizers"
            revenueLabel="GTV (₹)"
          />
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Category Breakdown */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">Published Events by Category</h2>
            <p className="text-xs text-slate-500">Active supply across event categories</p>

            {loading ? (
              <div className="mt-5 h-56 animate-pulse rounded-2xl bg-slate-100" />
            ) : !data?.categoryBreakdown || data.categoryBreakdown.length === 0 ? (
              <div className="mt-5 flex h-56 items-center justify-center rounded-2xl border border-dashed border-slate-200 text-xs text-slate-500">
                No published events yet.
              </div>
            ) : (
              <div className="mt-5 h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={data.categoryBreakdown}
                    margin={{ top: 8, right: 12, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                    <XAxis
                      dataKey="category"
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 11, fill: "#64748b" }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      contentStyle={{
                        borderRadius: "12px",
                        borderColor: "#e2e8f0",
                        fontSize: "12px",
                      }}
                    />
                    <Bar dataKey="events" fill="#4f46e5" radius={[8, 8, 0, 0]} maxBarSize={44} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Recent Confirmed Orders */}
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-900">Recent Confirmed Orders</h2>
                <p className="text-xs text-slate-500">Latest bookings across the platform</p>
              </div>
              <Link
                to="/admin/events"
                className="text-xs font-semibold text-indigo-600 hover:text-indigo-800"
              >
                Moderate Events
              </Link>
            </div>

            {loading ? (
              <div className="mt-4 space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-12 animate-pulse rounded-xl bg-slate-100" />
                ))}
              </div>
            ) : !data?.recentOrders || data.recentOrders.length === 0 ? (
              <div className="mt-5 flex h-52 items-center justify-center rounded-2xl border border-dashed border-slate-200 text-xs text-slate-500">
                No confirmed orders yet.
              </div>
            ) : (
              <div className="mt-4 divide-y divide-slate-100">
                {data.recentOrders.map((order) => (
                  <div
                    key={order._id}
                    className="flex items-center justify-between gap-3 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{order.eventTitle}</p>
                      <p className="truncate text-slate-500">
                        {order.buyerName} · {order.tierName} × {order.quantity}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-bold text-slate-900">
                        {order.totalAmount === 0
                          ? "Free"
                          : `₹${Number(order.totalAmount).toLocaleString("en-IN")}`}
                      </p>
                      <p className="text-[11px] uppercase text-slate-400">
                        {order.paymentProvider}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
