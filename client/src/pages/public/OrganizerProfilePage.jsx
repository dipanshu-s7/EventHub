import { useCallback, useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  BadgeCheck,
  Calendar,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  UserCheck,
  UserPlus,
  Users,
  Video,
} from "lucide-react";
import { organizersApi } from "../../api/organizers.api";
import { extractApiError } from "../../api/auth.api";
import { useAuth } from "../../context/AuthContext";

const formatEventDate = (iso) => {
  if (!iso) return "";
  return new Date(iso).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
};

export default function OrganizerProfilePage() {
  const { slugOrId } = useParams();
  const { user, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [activeTab, setActiveTab] = useState("upcoming"); // "upcoming" | "past"
  const [followPending, setFollowPending] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setNotFound(false);
    try {
      const res = await organizersApi.getPublicProfile(slugOrId);
      setData(res.data);
    } catch (err) {
      if (err?.response?.status === 404) {
        setNotFound(true);
      } else {
        toast.error(extractApiError(err, "Failed to load organizer profile."));
      }
    } finally {
      setLoading(false);
    }
  }, [slugOrId]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const handleToggleFollow = async () => {
    if (!isAuthenticated) {
      toast("Sign in to follow organizers.");
      navigate("/login", { state: { from: location } });
      return;
    }

    if (!data?.organizer?._id || followPending) return;

    setFollowPending(true);
    try {
      const res = await organizersApi.toggleFollow(data.organizer._id);
      const { isFollowing, followerCount } = res.data || {};
      setData((prev) =>
        prev
          ? {
              ...prev,
              isFollowing,
              followerCount,
            }
          : prev
      );
      toast.success(isFollowing ? "Now following this organizer!" : "Unfollowed organizer.");
    } catch (err) {
      toast.error(extractApiError(err, "Could not update follow status."));
    } finally {
      setFollowPending(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="animate-pulse space-y-6">
          <div className="rounded-3xl border border-slate-200 bg-white p-8">
            <div className="flex items-start gap-5">
              <div className="h-20 w-20 rounded-2xl bg-slate-200" />
              <div className="flex-1 space-y-3">
                <div className="h-6 w-56 rounded bg-slate-200" />
                <div className="h-4 w-full max-w-xl rounded bg-slate-100" />
                <div className="h-4 w-40 rounded bg-slate-100" />
              </div>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[1, 2].map((i) => (
              <div key={i} className="h-44 rounded-2xl border border-slate-200 bg-white p-6" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (notFound || !data) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-slate-200 bg-white p-10 shadow-sm">
          <h1 className="text-2xl font-bold text-slate-900">Organizer not found</h1>
          <p className="mt-2 text-sm text-slate-600">
            This organizer profile does not exist or has not been approved yet.
          </p>
          <div className="mt-6">
            <Link to="/" className="btn-secondary">
              <ArrowLeft className="h-4 w-4" />
              Back to Explore
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const { organizer, followerCount, isFollowing, upcomingEvents = [], pastEvents = [] } = data;
  const profile = organizer.organizerProfile || {};
  const isOwnProfile = user && String(user._id) === String(organizer._id);
  const displayedEvents = activeTab === "upcoming" ? upcomingEvents : pastEvents;

  const socialLinks = [
    { label: "Website", url: profile.website },
    { label: "Twitter / X", url: profile.socials?.twitter },
    { label: "Instagram", url: profile.socials?.instagram },
    { label: "LinkedIn", url: profile.socials?.linkedin },
  ].filter((item) => Boolean(item.url));

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            {profile.logoUrl ? (
              <img
                src={profile.logoUrl}
                alt={profile.orgName}
                className="h-20 w-20 shrink-0 rounded-2xl border border-slate-200 object-cover shadow-xs"
              />
            ) : (
              <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl bg-indigo-600 text-2xl font-bold text-white shadow-sm">
                {(profile.orgName || organizer.name || "O").slice(0, 2).toUpperCase()}
              </div>
            )}

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
                  {profile.orgName || organizer.name}
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  Verified Organizer
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-4 text-sm text-slate-600">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
                  <Users className="h-4 w-4 text-indigo-500" />
                  {followerCount} {followerCount === 1 ? "Follower" : "Followers"}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-4 w-4 text-slate-400" />
                  {upcomingEvents.length} Upcoming{" "}
                  {upcomingEvents.length === 1 ? "Event" : "Events"}
                </span>
              </div>

              {profile.bio && (
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-slate-600">
                  {profile.bio}
                </p>
              )}

              {socialLinks.length > 0 && (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {socialLinks.map((item) => (
                    <a
                      key={item.label}
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-700"
                    >
                      <Globe className="h-3.5 w-3.5" />
                      {item.label}
                      <ExternalLink className="h-3 w-3 opacity-60" />
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {isOwnProfile ? (
              <Link to="/organizer/settings" className="btn-secondary">
                Edit Profile
              </Link>
            ) : (
              <button
                type="button"
                disabled={followPending}
                onClick={handleToggleFollow}
                className={
                  isFollowing
                    ? "btn-secondary border-indigo-200 bg-indigo-50 text-indigo-700 hover:bg-indigo-100"
                    : "btn-primary"
                }
              >
                {followPending ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : isFollowing ? (
                  <UserCheck className="h-4 w-4" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                {isFollowing ? "Following" : "Follow"}
              </button>
            )}
          </div>
        </div>
      </div>

      <section className="mt-8">
        <div className="flex items-center justify-between border-b border-slate-200 pb-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("upcoming")}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === "upcoming"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              Upcoming Events ({upcomingEvents.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("past")}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition ${
                activeTab === "past"
                  ? "bg-indigo-600 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              Past Events ({pastEvents.length})
            </button>
          </div>
        </div>

        {displayedEvents.length === 0 ? (
          <div className="mt-6 rounded-2xl border border-slate-200 bg-white p-12 text-center shadow-sm">
            <Calendar className="mx-auto h-8 w-8 text-slate-300" />
            <h2 className="mt-3 text-base font-semibold text-slate-900">
              No {activeTab} events yet
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {activeTab === "upcoming"
                ? "Follow this organizer to stay tuned when they announce new events."
                : "This organizer has no completed events on record yet."}
            </p>
          </div>
        ) : (
          <div className="mt-6 grid gap-5 sm:grid-cols-2">
            {displayedEvents.map((event) => {
              const priceLabel = event.minPrice === 0 ? "Free" : `From ₹${event.minPrice}`;
              return (
                <article
                  key={event._id}
                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-indigo-200 hover:shadow-md"
                >
                  <div>
                    {event.bannerUrl ? (
                      <Link
                        to={`/events/${event.slug || event._id}`}
                        className="block aspect-[16/9] w-full overflow-hidden bg-slate-100"
                      >
                        <img
                          src={event.bannerUrl}
                          alt={event.title}
                          className="h-full w-full object-cover transition duration-300 hover:scale-[1.02]"
                        />
                      </Link>
                    ) : (
                      <Link
                        to={`/events/${event.slug || event._id}`}
                        className="flex aspect-[16/9] w-full items-center justify-center bg-gradient-to-br from-indigo-50 via-slate-50 to-slate-100 text-indigo-300"
                      >
                        <Calendar className="h-10 w-10" />
                      </Link>
                    )}

                    <div className="p-6 pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                          {event.category}
                        </span>
                        <span className="text-sm font-bold text-slate-900">{priceLabel}</span>
                      </div>

                      <Link to={`/events/${event.slug || event._id}`}>
                        <h3 className="mt-3 text-lg font-bold text-slate-900 transition hover:text-indigo-600">
                          {event.title}
                        </h3>
                      </Link>
                      <p className="mt-1.5 line-clamp-2 text-sm text-slate-600">
                        {event.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-5 space-y-1.5 border-t border-slate-100 px-6 py-4 text-xs text-slate-500">
                    <p className="flex items-center gap-1.5 font-medium text-slate-700">
                      <Calendar className="h-3.5 w-3.5 text-indigo-500" />
                      {formatEventDate(event.startDate)}
                    </p>
                    <p className="flex items-center gap-1.5">
                      {event.venueType === "online" ? (
                        <>
                          <Video className="h-3.5 w-3.5 text-slate-400" />
                          Online Event
                        </>
                      ) : (
                        <>
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {[event.location?.venueName, event.location?.city]
                            .filter(Boolean)
                            .join(", ") || "In-Person Venue"}
                        </>
                      )}
                    </p>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
