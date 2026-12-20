import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import {
  ArrowLeft,
  BarChart3,
  Calendar,
  ImagePlus,
  Loader2,
  MapPin,
  Plus,
  Save,
  Send,
  Settings,
  Trash2,
  Video,
  X,
} from "lucide-react";
import DashboardLayout from "../../components/layout/DashboardLayout";
import { useAuth } from "../../context/AuthContext";
import { EVENT_CATEGORIES, eventsApi } from "../../api/events.api";
import { extractApiError } from "../../api/auth.api";

const MAX_BANNER_BYTES = 5 * 1024 * 1024;

const toLocalDatetimeInput = (isoOrDate) => {
  if (!isoOrDate) return "";
  const date = new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return "";
  const offset = date.getTimezoneOffset();
  const local = new Date(date.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
};

const createEmptyTier = () => ({
  name: "",
  description: "",
  price: 0,
  capacity: 50,
  maxPerOrder: 5,
  sold: 0,
});

export default function EventFormPage() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();
  const profile = user?.organizerProfile || {};

  const [loadingEvent, setLoadingEvent] = useState(isEditMode);
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Technology");
  const [tagsInput, setTagsInput] = useState("");
  const [venueType, setVenueType] = useState("in_person");
  const [venueName, setVenueName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [meetingLink, setMeetingLink] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [currentStatus, setCurrentStatus] = useState("draft");
  const [ticketTiers, setTicketTiers] = useState([
    { name: "General Admission", description: "", price: 0, capacity: 100, maxPerOrder: 5, sold: 0 },
  ]);

  const [bannerFile, setBannerFile] = useState(null);
  const [bannerPreview, setBannerPreview] = useState("");
  const [existingBannerUrl, setExistingBannerUrl] = useState("");

  useEffect(() => {
    if (!isEditMode) return;
    let active = true;

    const loadExisting = async () => {
      setLoadingEvent(true);
      try {
        const res = await eventsApi.getBySlugOrId(id);
        const ev = res.data?.event;
        if (!ev || !active) return;

        setTitle(ev.title || "");
        setDescription(ev.description || "");
        setCategory(ev.category || "Technology");
        setTagsInput(Array.isArray(ev.tags) ? ev.tags.join(", ") : "");
        setVenueType(ev.venueType || "in_person");
        setVenueName(ev.location?.venueName || "");
        setAddress(ev.location?.address || "");
        setCity(ev.location?.city || "");
        setMeetingLink(ev.meetingLink || "");
        setStartDate(toLocalDatetimeInput(ev.startDate));
        setEndDate(toLocalDatetimeInput(ev.endDate));
        setCurrentStatus(ev.status || "draft");
        setExistingBannerUrl(ev.bannerUrl || "");
        setBannerPreview(ev.bannerUrl || "");

        if (Array.isArray(ev.ticketTiers) && ev.ticketTiers.length > 0) {
          setTicketTiers(
            ev.ticketTiers.map((t) => ({
              _id: t._id,
              name: t.name,
              description: t.description || "",
              price: t.price,
              capacity: t.capacity,
              maxPerOrder: t.maxPerOrder || 5,
              sold: Math.max(0, (t.capacity || 0) - (t.availableSeats ?? t.capacity ?? 0)),
            }))
          );
        }
      } catch (err) {
        toast.error(extractApiError(err, "Could not load event for editing."));
        navigate("/organizer/events", { replace: true });
      } finally {
        if (active) setLoadingEvent(false);
      }
    };

    loadExisting();
    return () => {
      active = false;
    };
  }, [id, isEditMode, navigate]);

  useEffect(() => {
    return () => {
      if (bannerPreview && bannerPreview.startsWith("blob:")) {
        URL.revokeObjectURL(bannerPreview);
      }
    };
  }, [bannerPreview]);

  const handleBannerSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast.error("Please choose a valid image file (PNG, JPG, WEBP, or GIF).");
      return;
    }
    if (file.size > MAX_BANNER_BYTES) {
      toast.error("Banner image must be 5 MB or smaller.");
      return;
    }

    setBannerFile(file);
    setBannerPreview(URL.createObjectURL(file));
  };

  const clearSelectedBanner = () => {
    setBannerFile(null);
    setBannerPreview(existingBannerUrl);
  };

  const handleTierChange = (index, field, value) => {
    setTicketTiers((prev) =>
      prev.map((tier, idx) => (idx === index ? { ...tier, [field]: value } : tier))
    );
  };

  const handleAddTier = () => {
    if (ticketTiers.length >= 10) {
      toast.error("You can add up to 10 ticket tiers per event.");
      return;
    }
    setTicketTiers((prev) => [...prev, createEmptyTier()]);
  };

  const handleRemoveTier = (index) => {
    if (ticketTiers.length <= 1) {
      toast.error("An event must have at least one ticket tier.");
      return;
    }
    if (ticketTiers[index].sold > 0) {
      toast.error("Cannot remove a tier that already has sold tickets.");
      return;
    }
    setTicketTiers((prev) => prev.filter((_, idx) => idx !== index));
  };

  const submitWithStatus = async (targetStatus) => {
    if (title.trim().length < 3) {
      toast.error("Event title must be at least 3 characters.");
      return;
    }
    if (description.trim().length < 20) {
      toast.error("Description must be at least 20 characters.");
      return;
    }
    if (!startDate || !endDate) {
      toast.error("Please select both start and end date & time.");
      return;
    }
    if (new Date(endDate) <= new Date(startDate)) {
      toast.error("End date & time must be after start date & time.");
      return;
    }
    if (venueType === "in_person" && (!venueName.trim() || !city.trim())) {
      toast.error("Venue name and city are required for in-person events.");
      return;
    }

    for (let i = 0; i < ticketTiers.length; i += 1) {
      const tier = ticketTiers[i];
      if (!tier.name.trim()) {
        toast.error(`Please enter a name for Ticket Tier #${i + 1}.`);
        return;
      }
      if (Number(tier.price) < 0) {
        toast.error(`Price cannot be negative on "${tier.name}".`);
        return;
      }
      if (Number(tier.capacity) < Math.max(1, tier.sold || 0)) {
        toast.error(
          `Capacity for "${tier.name}" must be at least ${Math.max(1, tier.sold || 0)}.`
        );
        return;
      }
    }

    const tags = tagsInput
      .split(",")
      .map((t) => t.trim().toLowerCase())
      .filter(Boolean)
      .slice(0, 10);

    const payload = {
      title: title.trim(),
      description: description.trim(),
      category,
      tags,
      venueType,
      location:
        venueType === "in_person"
          ? {
              venueName: venueName.trim(),
              address: address.trim(),
              city: city.trim(),
            }
          : { venueName: "Online Event", address: "", city: "Online" },
      meetingLink: venueType === "online" ? meetingLink.trim() : "",
      startDate: new Date(startDate).toISOString(),
      endDate: new Date(endDate).toISOString(),
      ticketTiers: ticketTiers.map((tier) => ({
        ...(tier._id ? { _id: tier._id } : {}),
        name: tier.name.trim(),
        description: (tier.description || "").trim(),
        price: Number(tier.price),
        capacity: Number(tier.capacity),
        maxPerOrder: Number(tier.maxPerOrder || 5),
      })),
      ...(isEditMode ? {} : { status: targetStatus }),
    };

    setSubmitting(true);
    try {
      if (isEditMode) {
        await eventsApi.update(id, payload, bannerFile);
        toast.success("Event updated successfully!");
      } else {
        await eventsApi.create(payload, bannerFile);
        toast.success(
          targetStatus === "published" ? "Event published live!" : "Event saved as draft."
        );
      }
      navigate("/organizer/events");
    } catch (err) {
      toast.error(extractApiError(err, "Failed to save event."));
    } finally {
      setSubmitting(false);
    }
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
      subtitle={profile.slug ? `/organizers/${profile.slug}` : "Manage your events"}
      navItems={organizerNavItems}
      footerLink={
        profile.slug
          ? { to: `/organizers/${profile.slug}`, label: "View Public Profile" }
          : null
      }
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              to="/organizer/events"
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to My Events
            </Link>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {isEditMode ? "Edit Event" : "Create New Event"}
            </h1>
            <p className="mt-0.5 text-sm text-slate-500">
              {isEditMode
                ? `Editing listing (currently ${currentStatus}).`
                : "Upload a cover banner, set your schedule, and configure multi-tier tickets."}
            </p>
          </div>
        </div>

        {loadingEvent ? (
          <div className="flex min-h-[320px] items-center justify-center rounded-3xl border border-slate-200 bg-white">
            <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitWithStatus(isEditMode ? currentStatus : "published");
            }}
            className="space-y-6"
          >
            {/* Banner Upload Card */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">Event Banner</h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Recommended 16:9 widescreen image (JPEG, PNG, WEBP · Max 5 MB). Uploaded directly to
                Cloudinary.
              </p>

              <div className="mt-4">
                {bannerPreview ? (
                  <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-100">
                    <img
                      src={bannerPreview}
                      alt="Event banner preview"
                      className="aspect-[16/9] max-h-72 w-full object-cover"
                    />
                    <div className="absolute right-3 top-3 flex items-center gap-2">
                      <label className="cursor-pointer rounded-xl bg-white/95 px-3 py-1.5 text-xs font-semibold text-slate-800 shadow-sm hover:bg-white">
                        Change Banner
                        <input
                          type="file"
                          accept="image/png,image/jpeg,image/webp,image/gif"
                          onChange={handleBannerSelect}
                          className="hidden"
                        />
                      </label>
                      {bannerFile && (
                        <button
                          type="button"
                          onClick={clearSelectedBanner}
                          className="rounded-xl bg-slate-900/80 p-1.5 text-white hover:bg-slate-900"
                          aria-label="Remove selected banner"
                        >
                          <X className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 px-6 py-12 text-center transition hover:border-indigo-300 hover:bg-indigo-50/30">
                    <ImagePlus className="h-8 w-8 text-indigo-500" />
                    <span className="text-sm font-semibold text-slate-700">
                      Click to upload event banner
                    </span>
                    <span className="text-xs text-slate-400">PNG, JPG, WEBP up to 5 MB</span>
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/gif"
                      onChange={handleBannerSelect}
                      className="hidden"
                    />
                  </label>
                )}
              </div>
            </div>

            {/* Basic Details */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
              <h2 className="text-base font-bold text-slate-900">Event Details</h2>

              <div>
                <label htmlFor="ev-title" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Event Title <span className="text-rose-500">*</span>
                </label>
                <input
                  id="ev-title"
                  type="text"
                  required
                  maxLength={140}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Next-Gen Web & AI Engineering Summit"
                  className="input-field"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="ev-category"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Category <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="ev-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="input-field"
                  >
                    {EVENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="ev-tags" className="mb-1.5 block text-sm font-medium text-slate-700">
                    Tags <span className="font-normal text-slate-400">(comma-separated)</span>
                  </label>
                  <input
                    id="ev-tags"
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="react, ai, networking"
                    className="input-field"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="ev-desc" className="mb-1.5 block text-sm font-medium text-slate-700">
                  Description <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="ev-desc"
                  rows={5}
                  required
                  maxLength={5000}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the schedule, speakers, perks, and what attendees should expect..."
                  className="input-field resize-y"
                />
                <p className="mt-1 text-right text-xs text-slate-400">{description.length}/5000</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="ev-start"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Start Date &amp; Time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="ev-start"
                    type="datetime-local"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="input-field"
                  />
                </div>

                <div>
                  <label htmlFor="ev-end" className="mb-1.5 block text-sm font-medium text-slate-700">
                    End Date &amp; Time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="ev-end"
                    type="datetime-local"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="input-field"
                  />
                </div>
              </div>
            </div>

            {/* Venue / Format */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2 className="text-base font-bold text-slate-900">Venue &amp; Format</h2>
                <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                  <button
                    type="button"
                    onClick={() => setVenueType("in_person")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      venueType === "in_person"
                        ? "bg-white text-indigo-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    In-Person
                  </button>
                  <button
                    type="button"
                    onClick={() => setVenueType("online")}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      venueType === "online"
                        ? "bg-white text-indigo-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    <Video className="h-3.5 w-3.5" />
                    Online
                  </button>
                </div>
              </div>

              {venueType === "in_person" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="ev-venue-name"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Venue Name <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="ev-venue-name"
                      type="text"
                      required
                      value={venueName}
                      onChange={(e) => setVenueName(e.target.value)}
                      placeholder="e.g., Orion Convention Center"
                      className="input-field"
                    />
                  </div>

                  <div>
                    <label htmlFor="ev-city" className="mb-1.5 block text-sm font-medium text-slate-700">
                      City <span className="text-rose-500">*</span>
                    </label>
                    <input
                      id="ev-city"
                      type="text"
                      required
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      placeholder="e.g., Bengaluru"
                      className="input-field"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label
                      htmlFor="ev-address"
                      className="mb-1.5 block text-sm font-medium text-slate-700"
                    >
                      Street Address
                    </label>
                    <input
                      id="ev-address"
                      type="text"
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="100 Feet Road, Indiranagar"
                      className="input-field"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label
                    htmlFor="ev-meeting-link"
                    className="mb-1.5 block text-sm font-medium text-slate-700"
                  >
                    Meeting / Stream URL <span className="font-normal text-slate-400">(shown only to ticket holders)</span>
                  </label>
                  <input
                    id="ev-meeting-link"
                    type="url"
                    value={meetingLink}
                    onChange={(e) => setMeetingLink(e.target.value)}
                    placeholder="https://meet.google.com/xxx-xxxx-xxx"
                    className="input-field"
                  />
                </div>
              )}
            </div>

            {/* Dynamic Ticket Tiers Builder */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Ticket Tiers</h2>
                  <p className="text-xs text-slate-500">
                    Add free (₹0) or paid tiers. Capacity cannot be reduced below already-sold seats.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleAddTier}
                  className="btn-secondary py-2 text-xs"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Tier
                </button>
              </div>

              <div className="space-y-4">
                {ticketTiers.map((tier, index) => (
                  <div
                    key={tier._id || `new-${index}`}
                    className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4"
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold uppercase tracking-wide text-slate-500">
                          Tier #{index + 1}
                        </span>
                        {tier.sold > 0 && (
                          <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                            {tier.sold} sold
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={ticketTiers.length <= 1 || tier.sold > 0}
                        onClick={() => handleRemoveTier(index)}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-rose-600 hover:bg-rose-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="sm:col-span-2">
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                          Tier Name <span className="text-rose-500">*</span>
                        </label>
                        <input
                          type="text"
                          required
                          maxLength={60}
                          value={tier.name}
                          onChange={(e) => handleTierChange(index, "name", e.target.value)}
                          placeholder="e.g., Early Bird, VIP Pass"
                          className="input-field py-2"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                          Price (INR, 0 = Free)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="1"
                          required
                          value={tier.price}
                          onChange={(e) => handleTierChange(index, "price", e.target.value)}
                          className="input-field py-2"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                          Capacity
                        </label>
                        <input
                          type="number"
                          min={Math.max(1, tier.sold || 0)}
                          step="1"
                          required
                          value={tier.capacity}
                          onChange={(e) => handleTierChange(index, "capacity", e.target.value)}
                          className="input-field py-2"
                        />
                      </div>

                      <div className="sm:col-span-2 lg:col-span-3">
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                          Perks / Description <span className="text-slate-400">(optional)</span>
                        </label>
                        <input
                          type="text"
                          maxLength={250}
                          value={tier.description}
                          onChange={(e) => handleTierChange(index, "description", e.target.value)}
                          placeholder="Includes main stage access, lunch, and certificate"
                          className="input-field py-2"
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-medium text-slate-600">
                          Max / Order (1–10)
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={10}
                          required
                          value={tier.maxPerOrder}
                          onChange={(e) => handleTierChange(index, "maxPerOrder", e.target.value)}
                          className="input-field py-2"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Form Actions */}
            <div className="flex flex-wrap items-center justify-end gap-3">
              <Link to="/organizer/events" className="btn-secondary">
                Cancel
              </Link>

              {isEditMode ? (
                <button type="submit" disabled={submitting} className="btn-primary px-6">
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving changes...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      Save Changes
                    </>
                  )}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => submitWithStatus("draft")}
                    className="btn-secondary px-5"
                  >
                    <Save className="h-4 w-4" />
                    Save as Draft
                  </button>
                  <button type="submit" disabled={submitting} className="btn-primary px-6">
                    {submitting ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Publishing...
                      </>
                    ) : (
                      <>
                        <Send className="h-4 w-4" />
                        Create &amp; Publish
                      </>
                    )}
                  </button>
                </>
              )}
            </div>
          </form>
        )}
      </div>
    </DashboardLayout>
  );
}
