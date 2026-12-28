import { Link } from "react-router-dom";
import { Calendar, MapPin, Video } from "lucide-react";

const formatShortDate = (iso) => {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
};

export default function EventCard({ event }) {
  const organizer = event.organizer || {};
  const isSoldOut =
    typeof event.totalAvailableSeats === "number" && event.totalAvailableSeats <= 0;
  const priceLabel = event.minPrice === 0 ? "Free" : `From ₹${event.minPrice}`;

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-md">
      <Link to={`/events/${event.slug || event._id}`} className="relative block aspect-[16/9] overflow-hidden bg-slate-100">
        {event.bannerUrl ? (
          <img
            src={event.bannerUrl}
            alt={event.title}
            loading="lazy"
            className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-indigo-50 via-slate-50 to-slate-100 text-indigo-300">
            <Calendar className="h-10 w-10" />
          </div>
        )}

        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <span className="rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700 shadow-xs backdrop-blur-xs">
            {event.category}
          </span>
          {isSoldOut && (
            <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-semibold text-white shadow-xs">
              Sold Out
            </span>
          )}
        </div>

        <span className="absolute bottom-3 right-3 rounded-lg bg-slate-900/85 px-2.5 py-1 text-xs font-bold text-white backdrop-blur-xs">
          {priceLabel}
        </span>
      </Link>

      <div className="flex flex-1 flex-col justify-between p-5">
        <div>
          <p className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600">
            <Calendar className="h-3.5 w-3.5 shrink-0" />
            {formatShortDate(event.startDate)}
          </p>

          <Link to={`/events/${event.slug || event._id}`}>
            <h3 className="mt-2 line-clamp-2 text-base font-bold leading-snug text-slate-900 transition group-hover:text-indigo-600">
              {event.title}
            </h3>
          </Link>

          <p className="mt-2 flex items-center gap-1.5 text-xs text-slate-500">
            {event.venueType === "online" ? (
              <>
                <Video className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span>Online Event</span>
              </>
            ) : (
              <>
                <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="truncate">
                  {[event.location?.venueName, event.location?.city].filter(Boolean).join(", ") ||
                    "In-Person"}
                </span>
              </>
            )}
          </p>
        </div>

        {organizer.orgName && (
          <div className="mt-4 border-t border-slate-100 pt-3">
            <Link
              to={organizer.slug ? `/organizers/${organizer.slug}` : `/organizers/${organizer._id}`}
              className="inline-flex max-w-full items-center gap-2 rounded-lg py-0.5 text-xs font-medium text-slate-600 transition hover:text-indigo-600"
            >
              {organizer.logoUrl ? (
                <img
                  src={organizer.logoUrl}
                  alt={organizer.orgName}
                  className="h-5 w-5 shrink-0 rounded-md border border-slate-200 object-cover"
                />
              ) : (
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-indigo-100 text-[10px] font-bold text-indigo-700">
                  {organizer.orgName.slice(0, 2).toUpperCase()}
                </span>
              )}
              <span className="truncate">{organizer.orgName}</span>
            </Link>
          </div>
        )}
      </div>
    </article>
  );
}
