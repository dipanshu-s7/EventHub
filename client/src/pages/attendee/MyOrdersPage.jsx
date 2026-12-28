import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  Loader2,
  Receipt,
  Ticket,
  XCircle,
} from "lucide-react";
import { ordersApi } from "../../api/orders.api";
import { extractApiError } from "../../api/auth.api";

const STATUS_TABS = [
  { key: "all", label: "All" },
  { key: "confirmed", label: "Confirmed" },
  { key: "pending", label: "Pending" },
  { key: "cancelled", label: "Cancelled" },
  { key: "expired", label: "Expired" },
  { key: "failed", label: "Failed" },
];

const STATUS_BADGES = {
  confirmed: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  pending: "bg-amber-50 text-amber-800 ring-amber-600/20",
  cancelled: "bg-slate-100 text-slate-700 ring-slate-500/20",
  expired: "bg-orange-50 text-orange-700 ring-orange-600/20",
  failed: "bg-rose-50 text-rose-700 ring-rose-600/20",
};

export default function MyOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [releasingId, setReleasingId] = useState(null);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const res = await ordersApi.getMyOrders();
      setOrders(res.data || []);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load your order history."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleCancelHold = async (orderId) => {
    setReleasingId(orderId);
    try {
      await ordersApi.cancelHold(orderId);
      toast.success("Seat hold cancelled and seats released.");
      await loadOrders();
    } catch (err) {
      toast.error(extractApiError(err, "Could not release seat hold."));
    } finally {
      setReleasingId(null);
    }
  };

  const filteredOrders =
    statusFilter === "all" ? orders : orders.filter((order) => order.status === statusFilter);

  const counts = orders.reduce(
    (acc, o) => {
      acc.all += 1;
      if (o.status in acc) acc[o.status] += 1;
      return acc;
    },
    { all: 0, confirmed: 0, pending: 0, cancelled: 0, expired: 0, failed: 0 }
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            My Orders
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Track your ticket bookings, payment receipts, and issued ticket codes.
          </p>
        </div>
        <Link to="/" className="btn-secondary">
          Explore More Events
        </Link>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        {STATUS_TABS.map((tab) => {
          const isActive = statusFilter === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                isActive
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`rounded-full px-1.5 py-0.5 text-[11px] ${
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
        <div className="mt-6 space-y-4">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="animate-pulse rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
            >
              <div className="flex items-start gap-4">
                <div className="h-20 w-32 rounded-xl bg-slate-200" />
                <div className="flex-1 space-y-2.5">
                  <div className="h-4 w-56 rounded bg-slate-200" />
                  <div className="h-3 w-40 rounded bg-slate-100" />
                  <div className="h-3 w-72 rounded bg-slate-100" />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-14 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Receipt className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-bold text-slate-900">
            {statusFilter === "all" ? "No orders yet" : `No ${statusFilter} orders`}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {statusFilter === "all"
              ? "Book a free or paid ticket on any event to see your order receipt here."
              : "Switch tabs to view your other bookings."}
          </p>
          <div className="mt-6">
            <Link to="/" className="btn-primary">
              Browse Upcoming Events
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 space-y-4">
          {filteredOrders.map((order) => {
            const ev = order.event || {};
            const amountLabel =
              order.totalAmount === 0
                ? "Free"
                : `₹${Number(order.totalAmount).toLocaleString("en-IN")}`;

            return (
              <article
                key={order._id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300"
              >
                <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
                  <Link
                    to={ev.slug ? `/events/${ev.slug}` : `/events/${order.eventId}`}
                    className="block h-24 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:w-40"
                  >
                    {ev.bannerUrl ? (
                      <img
                        src={ev.bannerUrl}
                        alt={ev.title || "Event"}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-indigo-50 text-indigo-300">
                        <Calendar className="h-7 w-7" />
                      </div>
                    )}
                  </Link>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ring-1 ring-inset ${
                              STATUS_BADGES[order.status] || STATUS_BADGES.pending
                            }`}
                          >
                            {order.status === "confirmed" && <CheckCircle2 className="h-3 w-3" />}
                            {order.status === "pending" && <Clock className="h-3 w-3" />}
                            {order.status === "failed" && <XCircle className="h-3 w-3" />}
                            {order.status}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold uppercase text-slate-600">
                            <CreditCard className="h-3 w-3" />
                            {order.paymentProvider}
                          </span>
                        </div>

                        <Link
                          to={ev.slug ? `/events/${ev.slug}` : `/events/${order.eventId}`}
                          className="mt-2 block text-lg font-bold text-slate-900 hover:text-indigo-600"
                        >
                          {ev.title || "Event"}
                        </Link>
                      </div>

                      <div className="text-right">
                        <p className="text-lg font-extrabold text-slate-900">{amountLabel}</p>
                        <p className="text-xs text-slate-500">
                          {order.tierName} × {order.quantity}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      {ev.startDate && (
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                          {new Date(ev.startDate).toLocaleString(undefined, {
                            month: "short",
                            day: "numeric",
                            year: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}
                        </span>
                      )}
                      <span>Ordered {new Date(order.createdAt).toLocaleString()}</span>
                      {order.razorpayPaymentId && (
                        <span className="font-mono text-[11px] text-slate-400">
                          Ref: {order.razorpayPaymentId}
                        </span>
                      )}
                    </div>

                    {order.status === "confirmed" && order.tickets?.length > 0 && (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-100 bg-indigo-50/50 px-3.5 py-2.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-900">
                            <Ticket className="h-3.5 w-3.5 text-indigo-600" />
                            Tickets:
                          </span>
                          {order.tickets.map((t) => (
                            <span
                              key={t._id || t.ticketCode}
                              className="rounded-lg bg-white px-2.5 py-1 font-mono text-xs font-bold text-indigo-700 ring-1 ring-indigo-200"
                            >
                              {t.ticketCode}
                            </span>
                          ))}
                        </div>
                        <Link
                          to="/my-tickets"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-800"
                        >
                          View Passes
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    )}

                    {order.status === "pending" && (
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                        <span>
                          Seat hold expires at{" "}
                          <strong>
                            {order.holdExpiresAt
                              ? new Date(order.holdExpiresAt).toLocaleTimeString()
                              : "soon"}
                          </strong>
                        </span>
                        <button
                          type="button"
                          disabled={releasingId === order._id}
                          onClick={() => handleCancelHold(order._id)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 font-semibold text-amber-900 ring-1 ring-amber-300 hover:bg-amber-100 disabled:opacity-60"
                        >
                          {releasingId === order._id && (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          )}
                          Release Hold
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
