import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  BadgeCheck,
  Calendar,
  Clock,
  ExternalLink,
  MapPin,
  Tag,
  Users,
  Video,
} from "lucide-react";
import { eventsApi } from "../../api/events.api";
import { ordersApi } from "../../api/orders.api";
import { extractApiError } from "../../api/auth.api";
import { loadRazorpayScript } from "../../utils/razorpay";
import { useAuth } from "../../context/AuthContext";
import TierSelector from "../../components/events/TierSelector";

const formatFullDate = (iso) => {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
};

const formatTime = (iso) => {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString(undefined, {
    hour: "numeric",
    minute: "2-digit",
  });
};

export default function EventDetailPage() {
  const { slugOrId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [checkoutLoading, setCheckoutLoading] = useState(false);

  const loadEvent = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setLoading(true);
    setNotFound(false);
    try {
      const res = await eventsApi.getBySlugOrId(slugOrId);
      setEvent(res.data?.event || null);
    } catch (err) {
      if (err?.response?.status === 404) {
        setNotFound(true);
      } else {
        toast.error(extractApiError(err, "Failed to load event details."));
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }, [slugOrId]);

  useEffect(() => {
    loadEvent();
  }, [loadEvent]);

  const handleCheckout = async ({ tier, quantity }) => {
    if (!event?._id || !tier?._id || checkoutLoading) return;

    setCheckoutLoading(true);
    try {
      const createRes = await ordersApi.createOrder({
        eventId: event._id,
        tierId: tier._id,
        quantity,
      });

      const { order, razorpay } = createRes.data || {};

      // Free tier: confirmed immediately on backend
      if (order?.paymentProvider === "free") {
        toast.success("Tickets confirmed! Your digital QR passes are ready.");
        navigate("/my-tickets");
        return;
      }

      // Paid tier: open Razorpay Test Mode Checkout modal
      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        await ordersApi.cancelHold(order._id).catch(() => {});
        await loadEvent({ silent: true });
        toast.error("Unable to load Razorpay Checkout. Held seats have been released.");
        return;
      }

      let paymentSubmitted = false;

      const options = {
        key: razorpay.keyId,
        amount: razorpay.amount,
        currency: razorpay.currency,
        order_id: razorpay.orderId,
        name: "EventHub",
        description: `${event.title} — ${tier.name} (×${quantity})`,
        prefill: {
          name: user?.name || "",
          email: user?.email || "",
        },
        theme: {
          color: "#4f46e5",
        },
        handler: async (response) => {
          paymentSubmitted = true;
          const verifyingToast = toast.loading("Verifying payment & issuing tickets...");
          try {
            await ordersApi.verifyPayment({
              orderId: order._id,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature,
            });
            toast.success("Payment verified! Tickets confirmed.", { id: verifyingToast });
            navigate("/my-tickets");
          } catch (verifyErr) {
            toast.error(extractApiError(verifyErr, "Payment verification failed."), {
              id: verifyingToast,
            });
            await loadEvent({ silent: true });
          } finally {
            setCheckoutLoading(false);
          }
        },
        modal: {
          ondismiss: async () => {
            if (paymentSubmitted) return;
            try {
              await ordersApi.cancelHold(order._id);
              toast("Checkout closed — held seats released immediately.");
            } catch {
              // Hold will still expire automatically if already handled
            } finally {
              await loadEvent({ silent: true });
              setCheckoutLoading(false);
            }
          },
        },
      };

      const rzp = new window.Razorpay(options);
      rzp.on("payment.failed", async (failResponse) => {
        paymentSubmitted = true;
        const desc = failResponse?.error?.description || "Payment failed. Please try again.";
        toast.error(desc);
        await ordersApi.cancelHold(order._id).catch(() => {});
        await loadEvent({ silent: true });
        setCheckoutLoading(false);
      });

      rzp.open();
    } catch (err) {
      const status = err?.response?.status;
      toast.error(extractApiError(err, "Could not start checkout."));
      if (status === 409) {
        await loadEvent({ silent: true });
      }
      setCheckoutLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="animate-pulse space-y-6">
          <div className="h-4 w-32 rounded bg-slate-200" />
          <div className="aspect-[21/9] rounded-3xl bg-slate-200" />
          <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
            <div className="space-y-4">
              <div className="h-8 w-3/4 rounded bg-slate-200" />
              <div className="h-24 rounded-2xl bg-slate-100" />
              <div className="h-40 rounded-2xl bg-slate-100" />
            </div>
            <div className="h-96 rounded-2xl bg-slate-200" />
          </div>
        </div>
      </div>
    );
  }

  if (notFound || !event) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-10 shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900">Event not found</h1>
          <p className="mt-2 text-sm text-slate-600">
            This event may have been unpublished, removed, or the link is incorrect.
          </p>
          <div className="mt-6">
            <Link to="/" className="btn-secondary">
              <ArrowLeft className="h-4 w-4" />
              Explore Upcoming Events
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const organizer = event.organizer || {};
  const organizerLink = organizer.slug
    ? `/organizers/${organizer.slug}`
    : organizer._id
    ? `/organizers/${organizer._id}`
    : null;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        to="/"
        className="mb-5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 transition hover:text-slate-900"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Explore
      </Link>

      <div className="overflow-hidden rounded-3xl border border-slate-200 bg-slate-900 shadow-sm">
        {event.bannerUrl ? (
          <img
            src={event.bannerUrl}
            alt={event.title}
            className="aspect-[21/9] w-full object-cover"
          />
        ) : (
          <div className="flex aspect-[21/9] w-full items-center justify-center bg-gradient-to-br from-indigo-900 via-slate-900 to-slate-800 text-indigo-300/60">
            <Calendar className="h-16 w-16" />
          </div>
        )}
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px] lg:items-start">
        <div className="space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
                {event.category}
              </span>
              <span className="inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
                {event.venueType === "online" ? "Online Event" : "In-Person"}
              </span>
              {event.status !== "published" && (
                <span className="inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold uppercase text-amber-800">
                  {event.status}
                </span>
              )}
            </div>

            <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              {event.title}
            </h1>
          </div>

          <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-2">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Calendar className="h-5 w-5" />
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Date &amp; Time
                </p>
                <p className="mt-0.5 text-sm font-semibold text-slate-900">
                  {formatFullDate(event.startDate)}
                </p>
                <p className="flex items-center gap-1 text-xs text-slate-500">
                  <Clock className="h-3.5 w-3.5" />
                  {formatTime(event.startDate)} – {formatTime(event.endDate)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                {event.venueType === "online" ? (
                  <Video className="h-5 w-5" />
                ) : (
                  <MapPin className="h-5 w-5" />
                )}
              </span>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  {event.venueType === "online" ? "Format" : "Location"}
                </p>
                {event.venueType === "online" ? (
                  <>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">Online Live Stream</p>
                    <p className="text-xs text-slate-500">
                      Meeting link is unlocked in My Tickets after booking
                    </p>
                  </>
                ) : (
                  <>
                    <p className="mt-0.5 text-sm font-semibold text-slate-900">
                      {event.location?.venueName || "Venue TBA"}
                    </p>
                    <p className="text-xs text-slate-500">
                      {[event.location?.address, event.location?.city].filter(Boolean).join(", ")}
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>

          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <h2 className="text-lg font-bold text-slate-900">About This Event</h2>
            <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-600">
              {event.description}
            </p>

            {Array.isArray(event.tags) && event.tags.length > 0 && (
              <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
                <Tag className="h-3.5 w-3.5 text-slate-400" />
                {event.tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600"
                  >
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            <div className="mt-4 flex items-center gap-4 text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Users className="h-4 w-4 text-slate-400" />
                Total capacity: <strong className="text-slate-700">{event.totalCapacity}</strong>
              </span>
              <span>
                Available:{" "}
                <strong className="text-emerald-700">{event.totalAvailableSeats}</strong>
              </span>
            </div>
          </section>

          {organizer.orgName && (
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Hosted By
              </p>
              <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-start gap-3.5">
                  {organizer.logoUrl ? (
                    <img
                      src={organizer.logoUrl}
                      alt={organizer.orgName}
                      className="h-12 w-12 shrink-0 rounded-xl border border-slate-200 object-cover"
                    />
                  ) : (
                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-sm font-bold text-white">
                      {organizer.orgName.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-base font-bold text-slate-900">{organizer.orgName}</h3>
                      <BadgeCheck className="h-4 w-4 text-indigo-600" />
                    </div>
                    {organizer.bio && (
                      <p className="mt-1 line-clamp-2 text-xs text-slate-600">{organizer.bio}</p>
                    )}
                  </div>
                </div>

                {organizerLink && (
                  <Link to={organizerLink} className="btn-secondary shrink-0 text-xs">
                    View Organizer
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            </section>
          )}
        </div>

        <aside className="lg:sticky lg:top-24">
          <TierSelector
            event={event}
            onCheckout={handleCheckout}
            checkoutLoading={checkoutLoading}
          />
        </aside>
      </div>
    </div>
  );
}
