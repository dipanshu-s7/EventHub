import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import toast from "react-hot-toast";
import {
  Calendar,
  CheckCircle2,
  ExternalLink,
  MapPin,
  QrCode,
  Ticket,
  Video,
} from "lucide-react";
import { ticketsApi } from "../../api/tickets.api";
import { extractApiError } from "../../api/auth.api";
import TicketQRModal from "../../components/tickets/TicketQRModal";

const STATUS_BADGE = {
  valid: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  checked_in: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  cancelled: "bg-rose-50 text-rose-700 ring-rose-600/20",
};

const STATUS_LABEL = {
  valid: "Valid",
  checked_in: "Checked In",
  cancelled: "Cancelled",
};

export default function MyTicketsPage() {
  const [activeTab, setActiveTab] = useState("upcoming"); // "upcoming" | "past"
  const [tickets, setTickets] = useState([]);
  const [counts, setCounts] = useState({ all: 0, upcoming: 0, past: 0 });
  const [loading, setLoading] = useState(true);
  const [selectedTicket, setSelectedTicket] = useState(null);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    try {
      const res = await ticketsApi.getMyTickets(activeTab === "upcoming");
      setTickets(res.data || []);
      if (res.counts) setCounts(res.counts);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load your tickets."));
    } finally {
      setLoading(false);
    }
  }, [activeTab]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            My Tickets
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Tap any pass to open your scannable QR code, download it, or join online events.
          </p>
        </div>
        <Link to="/my-orders" className="btn-secondary">
          View Order History
        </Link>
      </div>

      <div className="mt-6 flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <button
          type="button"
          onClick={() => setActiveTab("upcoming")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === "upcoming"
              ? "bg-indigo-600 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          }`}
        >
          <span>Upcoming</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs ${
              activeTab === "upcoming" ? "bg-indigo-500 text-white" : "bg-slate-100 text-slate-600"
            }`}
          >
            {counts.upcoming}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab("past")}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
            activeTab === "past"
              ? "bg-indigo-600 text-white shadow-xs"
              : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
          }`}
        >
          <span>Past</span>
          <span
            className={`rounded-full px-2 py-0.5 text-xs ${
              activeTab === "past" ? "bg-indigo-500 text-white" : "bg-slate-100 text-slate-600"
            }`}
          >
            {counts.past}
          </span>
        </button>
      </div>

      {loading ? (
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          {[1, 2, 3, 4].map((idx) => (
            <div
              key={idx}
              className="animate-pulse overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
            >
              <div className="h-32 bg-slate-200" />
              <div className="space-y-3 p-5">
                <div className="h-4 w-3/4 rounded bg-slate-200" />
                <div className="h-3 w-1/2 rounded bg-slate-100" />
                <div className="h-9 w-full rounded-xl bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : tickets.length === 0 ? (
        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-14 text-center shadow-sm">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
            <Ticket className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-bold text-slate-900">
            No {activeTab} tickets
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {activeTab === "upcoming"
              ? "Book a ticket to any upcoming event and your digital QR pass will appear right here."
              : "Your attended past events will appear here after they conclude."}
          </p>
          <div className="mt-6">
            <Link to="/" className="btn-primary">
              Explore Events
            </Link>
          </div>
        </div>
      ) : (
        <div className="mt-6 grid gap-5 sm:grid-cols-2">
          {tickets.map((ticket) => {
            const ev = ticket.event || {};
            return (
              <article
                key={ticket._id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-indigo-200 hover:shadow-md"
              >
                <div>
                  <div className="relative h-36 overflow-hidden bg-slate-900">
                    {ev.bannerUrl ? (
                      <img
                        src={ev.bannerUrl}
                        alt={ev.title}
                        className="h-full w-full object-cover opacity-90"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-indigo-900 to-slate-900 text-indigo-300/60">
                        <Ticket className="h-10 w-10" />
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-900/80 via-slate-900/20 to-transparent" />

                    <div className="absolute left-3 top-3 flex items-center gap-2">
                      <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                        {ticket.tierName}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ${
                          STATUS_BADGE[ticket.status] || STATUS_BADGE.valid
                        }`}
                      >
                        {ticket.status === "checked_in" && <CheckCircle2 className="h-3 w-3" />}
                        {STATUS_LABEL[ticket.status] || ticket.status}
                      </span>
                    </div>

                    <div className="absolute bottom-3 left-4 right-4 text-white">
                      <Link
                        to={ev.slug ? `/events/${ev.slug}` : `/events/${ticket.eventId}`}
                        className="line-clamp-1 text-base font-bold hover:underline"
                      >
                        {ev.title || "Event Pass"}
                      </Link>
                    </div>
                  </div>

                  <div className="space-y-2 p-5 pb-4 text-xs text-slate-600">
                    {ev.startDate && (
                      <p className="flex items-center gap-1.5 font-medium text-slate-800">
                        <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                        {new Date(ev.startDate).toLocaleString(undefined, {
                          weekday: "short",
                          month: "short",
                          day: "numeric",
                          year: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        })}
                      </p>
                    )}

                    <p className="flex items-center gap-1.5">
                      {ev.venueType === "online" ? (
                        <>
                          <Video className="h-3.5 w-3.5 text-slate-400" />
                          <span>Online Event</span>
                        </>
                      ) : (
                        <>
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          <span className="truncate">
                            {[ev.location?.venueName, ev.location?.city].filter(Boolean).join(", ")}
                          </span>
                        </>
                      )}
                    </p>

                    {ev.venueType === "online" && ev.meetingLink && (
                      <a
                        href={ev.meetingLink}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"
                      >
                        Join Online Stream
                        <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>

                {/* Perforated footer */}
                <div className="flex items-center justify-between gap-3 border-t border-dashed border-slate-200 bg-slate-50/70 px-5 py-3.5">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                      Ticket Code
                    </p>
                    <p className="font-mono text-sm font-extrabold text-indigo-700">
                      {ticket.ticketCode}
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedTicket(ticket)}
                    className="btn-primary py-2 text-xs"
                  >
                    <QrCode className="h-4 w-4" />
                    Show QR Pass
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {selectedTicket && (
        <TicketQRModal ticket={selectedTicket} onClose={() => setSelectedTicket(null)} />
      )}
    </div>
  );
}
