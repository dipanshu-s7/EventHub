import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Html5Qrcode } from "html5-qrcode";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Calendar,
  Camera,
  CameraOff,
  CheckCircle2,
  ExternalLink,
  IndianRupee,
  Loader2,
  Pencil,
  QrCode,
  Search,
  Settings,
  Ticket,
  UserCheck,
  Users,
} from "lucide-react";
import DashboardLayout from "../../components/layout/DashboardLayout";
import SalesTrendChart from "../../components/charts/SalesTrendChart";
import TierBreakdownChart from "../../components/charts/TierBreakdownChart";
import CheckInGauge from "../../components/charts/CheckInGauge";
import { useAuth } from "../../context/AuthContext";
import { ticketsApi } from "../../api/tickets.api";
import { analyticsApi } from "../../api/analytics.api";
import { extractApiError } from "../../api/auth.api";

const SCANNER_ELEMENT_ID = "eventhub-qr-scanner";

const STATUS_STYLES = {
  valid: "bg-amber-50 text-amber-800 ring-amber-600/20",
  checked_in: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  cancelled: "bg-rose-50 text-rose-700 ring-rose-600/20",
};

export default function EventManagePage() {
  const { id: eventId } = useParams();
  const { user } = useAuth();
  const profile = user?.organizerProfile || {};

  const [activeTab, setActiveTab] = useState("checkin"); // "checkin" | "analytics"
  const [event, setEvent] = useState(null);
  const [summary, setSummary] = useState({
    total: 0,
    valid: 0,
    checkedIn: 0,
    cancelled: 0,
    checkInRate: 0,
  });
  const [attendees, setAttendees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [analyticsData, setAnalyticsData] = useState(null);
  const [analyticsLoading, setAnalyticsLoading] = useState(false);

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [tierFilter, setTierFilter] = useState("");

  const [manualCode, setManualCode] = useState("");
  const [checkingIn, setCheckingIn] = useState(false);
  const [rowCheckingId, setRowCheckingId] = useState(null);
  const [lastResult, setLastResult] = useState(null); // { type: "success"|"conflict"|"error", message, attendee? }

  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerError, setScannerError] = useState("");
  const scannerRef = useRef(null);
  const lastScanRef = useRef({ value: "", at: 0 });

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search.trim()), 250);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchAttendees = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      try {
        const res = await ticketsApi.getEventAttendees(eventId, {
          search: debouncedSearch,
          status: statusFilter,
          tierId: tierFilter,
        });
        setEvent(res.data?.event || null);
        setSummary(
          res.data?.summary || {
            total: 0,
            valid: 0,
            checkedIn: 0,
            cancelled: 0,
            checkInRate: 0,
          }
        );
        setAttendees(res.data?.attendees || []);
      } catch (err) {
        toast.error(extractApiError(err, "Failed to load event attendees."));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [eventId, debouncedSearch, statusFilter, tierFilter]
  );

  useEffect(() => {
    fetchAttendees();
  }, [fetchAttendees]);

  const fetchEventAnalytics = useCallback(async () => {
    setAnalyticsLoading(true);
    try {
      const res = await analyticsApi.getOrganizerEventAnalytics(eventId);
      setAnalyticsData(res.data || null);
    } catch (err) {
      toast.error(extractApiError(err, "Failed to load event analytics."));
    } finally {
      setAnalyticsLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    if (activeTab === "analytics") {
      fetchEventAnalytics();
    }
  }, [activeTab, fetchEventAnalytics]);

  const performCheckIn = useCallback(
    async ({ ticketCode, qrToken, rowId = null }) => {
      if (rowId) {
        setRowCheckingId(rowId);
      } else {
        setCheckingIn(true);
      }

      try {
        const res = await ticketsApi.checkIn({
          eventId,
          ticketCode,
          qrToken,
        });
        const attendee = res.data?.attendee;
        const msg =
          res.message || `Checked in ${attendee?.name || "attendee"} (${attendee?.tierName || ""})!`;
        setLastResult({
          type: "success",
          message: msg,
          attendee,
        });
        toast.success(msg);
        setManualCode("");
        await fetchAttendees({ silent: true });
      } catch (err) {
        const httpStatus = err?.response?.status;
        const errMessage = extractApiError(err, "Check-in failed.");
        setLastResult({
          type: httpStatus === 409 ? "conflict" : "error",
          message: errMessage,
        });
        toast.error(errMessage);
      } finally {
        setCheckingIn(false);
        setRowCheckingId(null);
      }
    },
    [eventId, fetchAttendees]
  );

  const stopCameraScanner = useCallback(async () => {
    const instance = scannerRef.current;
    scannerRef.current = null;
    if (instance) {
      try {
        if (instance.isScanning) {
          await instance.stop();
        }
        await instance.clear();
      } catch {
        // ignore teardown errors
      }
    }
  }, []);

  useEffect(() => {
    if (!scannerOpen) {
      stopCameraScanner();
      return undefined;
    }

    let cancelled = false;
    setScannerError("");

    const startScanner = async () => {
      try {
        const html5QrCode = new Html5Qrcode(SCANNER_ELEMENT_ID);
        scannerRef.current = html5QrCode;

        await html5QrCode.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          async (decodedText) => {
            const now = Date.now();
            if (
              lastScanRef.current.value === decodedText &&
              now - lastScanRef.current.at < 3500
            ) {
              return;
            }
            lastScanRef.current = { value: decodedText, at: now };

            if (decodedText.includes(".")) {
              await performCheckIn({ qrToken: decodedText });
            } else {
              await performCheckIn({ ticketCode: decodedText });
            }
          },
          () => {
            // ignore continuous frame scan misses
          }
        );

        if (cancelled) {
          await stopCameraScanner();
        }
      } catch (err) {
        if (!cancelled) {
          setScannerError(
            err?.message ||
              "Camera unavailable or permission denied. You can still check in attendees manually below."
          );
          setScannerOpen(false);
        }
      }
    };

    startScanner();

    return () => {
      cancelled = true;
      stopCameraScanner();
    };
  }, [scannerOpen, performCheckIn, stopCameraScanner]);

  const handleManualSubmit = async (e) => {
    e.preventDefault();
    const trimmed = manualCode.trim();
    if (!trimmed) {
      toast.error("Enter a ticket code (e.g., EH-9A4F2C1B) or paste a QR token.");
      return;
    }
    if (trimmed.includes(".")) {
      await performCheckIn({ qrToken: trimmed });
    } else {
      await performCheckIn({ ticketCode: trimmed });
    }
  };

  const organizerNavItems = [
    { to: "/organizer", label: "Overview", icon: BarChart3, end: true },
    { to: "/organizer/events", label: "My Events", icon: Calendar },
    { to: "/organizer/settings", label: "Profile Settings", icon: Settings },
  ];

  const activeTicketsTotal = summary.valid + summary.checkedIn;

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
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link
              to="/organizer/events"
              className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to My Events
            </Link>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {event?.title || "Manage Event"}
            </h1>
            {event?.startDate && (
              <p className="mt-1 text-sm text-slate-500">
                {new Date(event.startDate).toLocaleString(undefined, {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                  hour: "numeric",
                  minute: "2-digit",
                })}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {event?.slug && (
              <Link to={`/events/${event.slug}`} className="btn-secondary py-2 text-xs">
                <ExternalLink className="h-3.5 w-3.5" />
                Public Page
              </Link>
            )}
            <Link to={`/organizer/events/${eventId}/edit`} className="btn-secondary py-2 text-xs">
              <Pencil className="h-3.5 w-3.5" />
              Edit Event
            </Link>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
          <button
            type="button"
            onClick={() => setActiveTab("checkin")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "checkin"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <UserCheck className="h-4 w-4" />
            Attendees &amp; Check-In
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("analytics")}
            className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "analytics"
                ? "bg-indigo-600 text-white shadow-xs"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            Analytics
          </button>
        </div>

        {activeTab === "analytics" ? (
          <div className="space-y-6">
            {analyticsLoading || !analyticsData ? (
              <div className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  {[1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className="h-24 animate-pulse rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                    />
                  ))}
                </div>
                <div className="h-72 animate-pulse rounded-3xl border border-slate-200 bg-white p-6 shadow-sm" />
              </div>
            ) : (
              <>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Event Revenue
                      </span>
                      <IndianRupee className="h-4 w-4 text-indigo-600" />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-slate-900">
                      ₹{Number(analyticsData.kpis.totalRevenue).toLocaleString("en-IN")}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {analyticsData.kpis.totalOrders} confirmed order(s)
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Tickets Sold
                      </span>
                      <Ticket className="h-4 w-4 text-emerald-600" />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-slate-900">
                      {analyticsData.kpis.ticketsSold}{" "}
                      <span className="text-sm font-medium text-slate-400">
                        / {analyticsData.kpis.totalCapacity}
                      </span>
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {analyticsData.kpis.capacityUtilization}% capacity filled
                    </p>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                        Check-In Progress
                      </span>
                      <CheckCircle2 className="h-4 w-4 text-indigo-600" />
                    </div>
                    <p className="mt-2 text-2xl font-extrabold text-emerald-700">
                      {analyticsData.kpis.checkInRate}%
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {analyticsData.kpis.checkedIn} checked in · {analyticsData.kpis.valid}{" "}
                      remaining
                    </p>
                  </div>
                </div>

                <div className="grid gap-6 lg:grid-cols-2">
                  <TierBreakdownChart tiers={analyticsData.tierBreakdown} />
                  <CheckInGauge
                    checkedIn={analyticsData.kpis.checkedIn}
                    totalIssued={analyticsData.kpis.checkedIn + analyticsData.kpis.valid}
                    checkInRate={analyticsData.kpis.checkInRate}
                    capacityUtilization={analyticsData.kpis.capacityUtilization}
                    ticketsSold={analyticsData.kpis.ticketsSold}
                    totalCapacity={analyticsData.kpis.totalCapacity}
                  />
                </div>

                <SalesTrendChart
                  data={analyticsData.dailySales}
                  title="Event Sales Trend (Last 30 Days)"
                  subtitle="Daily revenue and ticket sales for this event"
                />
              </>
            )}
          </div>
        ) : (
          <div className="space-y-6">
            {/* Live Check-In Progress Cards */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Checked In
                </p>
                <p className="mt-2 text-2xl font-extrabold text-emerald-700">
                  {summary.checkedIn}{" "}
                  <span className="text-sm font-medium text-slate-400">/ {activeTicketsTotal}</span>
                </p>
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-emerald-500 transition-all"
                    style={{ width: `${summary.checkInRate}%` }}
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Remaining (Valid)
                </p>
                <p className="mt-2 text-2xl font-extrabold text-slate-900">{summary.valid}</p>
                <p className="mt-1 text-xs text-slate-500">Ready to scan at entry</p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Check-In Rate
                </p>
                <p className="mt-2 text-2xl font-extrabold text-indigo-600">
                  {summary.checkInRate}%
                </p>
                <p className="mt-1 text-xs text-slate-500">Live attendance percentage</p>
              </div>
            </div>

            {/* Check-In Scanner + Manual Lookup Card */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
                    <QrCode className="h-5 w-5 text-indigo-600" />
                    Check-In Desk
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Enter an attendee&apos;s ticket code (e.g., <code className="font-mono">EH-9A4F2C1B</code>) or scan their QR pass with your camera.
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setScannerOpen((prev) => !prev)}
                  className={scannerOpen ? "btn-secondary py-2 text-xs" : "btn-primary py-2 text-xs"}
                >
                  {scannerOpen ? (
                    <>
                      <CameraOff className="h-4 w-4" />
                      Stop Camera
                    </>
                  ) : (
                    <>
                      <Camera className="h-4 w-4" />
                      Scan QR Camera
                    </>
                  )}
                </button>
              </div>

              <form onSubmit={handleManualSubmit} className="mt-4 flex flex-col gap-3 sm:flex-row">
                <div className="relative flex-1">
                  <Ticket className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    placeholder="Enter ticket code (EH-XXXXXXXX) or QR token..."
                    className="input-field pl-10 font-mono"
                    aria-label="Ticket code or QR token"
                  />
                </div>
                <button type="submit" disabled={checkingIn} className="btn-primary px-6">
                  {checkingIn ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    <>
                      <UserCheck className="h-4 w-4" />
                      Check In
                    </>
                  )}
                </button>
              </form>

              {scannerError && (
                <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                  {scannerError}
                </div>
              )}

              {scannerOpen && (
                <div className="mt-4 overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 p-3">
                  <div id={SCANNER_ELEMENT_ID} className="mx-auto max-w-sm overflow-hidden rounded-xl" />
                  <p className="mt-2 text-center text-xs text-slate-300">
                    Point your camera at an attendee&apos;s EventHub QR pass.
                  </p>
                </div>
              )}

              {lastResult && (
                <div
                  className={`mt-4 flex items-start gap-3 rounded-2xl border p-4 text-sm ${
                    lastResult.type === "success"
                      ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                      : lastResult.type === "conflict"
                      ? "border-amber-200 bg-amber-50 text-amber-950"
                      : "border-rose-200 bg-rose-50 text-rose-950"
                  }`}
                >
                  {lastResult.type === "success" ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <AlertTriangle
                      className={`mt-0.5 h-5 w-5 shrink-0 ${
                        lastResult.type === "conflict" ? "text-amber-600" : "text-rose-600"
                      }`}
                    />
                  )}
                  <div>
                    <p className="font-semibold">{lastResult.message}</p>
                    {lastResult.attendee && (
                      <p className="mt-0.5 text-xs opacity-80">
                        {lastResult.attendee.email} · Code:{" "}
                        <span className="font-mono font-bold">{lastResult.attendee.ticketCode}</span>
                      </p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Searchable Attendee List */}
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <h2 className="text-base font-bold text-slate-900">
                  Attendee List ({attendees.length})
                </h2>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative flex-1 sm:w-56">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={search}
                      onChange={(e) => setSearch(e.target.value)}
                      placeholder="Name, email, or code..."
                      className="input-field py-2 pl-9"
                    />
                  </div>

                  <select
                    value={statusFilter}
                    onChange={(e) => setStatusFilter(e.target.value)}
                    className="input-field w-auto py-2"
                    aria-label="Filter attendees by status"
                  >
                    <option value="all">All Statuses</option>
                    <option value="valid">Valid (Not Checked In)</option>
                    <option value="checked_in">Checked In</option>
                  </select>

                  {event?.ticketTiers?.length > 1 && (
                    <select
                      value={tierFilter}
                      onChange={(e) => setTierFilter(e.target.value)}
                      className="input-field w-auto py-2"
                      aria-label="Filter attendees by tier"
                    >
                      <option value="">All Tiers</option>
                      {event.ticketTiers.map((tier) => (
                        <option key={tier._id} value={tier._id}>
                          {tier.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              </div>

              {loading ? (
                <div className="mt-5 space-y-3">
                  {[1, 2, 3].map((idx) => (
                    <div
                      key={idx}
                      className="h-14 animate-pulse rounded-xl bg-slate-100"
                    />
                  ))}
                </div>
              ) : attendees.length === 0 ? (
                <div className="mt-6 rounded-2xl border border-dashed border-slate-200 p-10 text-center">
                  <Users className="mx-auto h-8 w-8 text-slate-300" />
                  <p className="mt-3 text-sm font-semibold text-slate-900">No attendees found</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {debouncedSearch || statusFilter !== "all" || tierFilter
                      ? "Try clearing your search or status filter."
                      : "Confirmed ticket holders for this event will appear here automatically."}
                  </p>
                </div>
              ) : (
                <div className="mt-5 overflow-x-auto">
                  <table className="w-full min-w-[640px] text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-400">
                        <th className="pb-3 pr-4">Attendee</th>
                        <th className="pb-3 pr-4">Ticket Code</th>
                        <th className="pb-3 pr-4">Tier</th>
                        <th className="pb-3 pr-4">Status</th>
                        <th className="pb-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {attendees.map((att) => (
                        <tr key={att._id} className="hover:bg-slate-50/70">
                          <td className="py-3.5 pr-4">
                            <p className="font-semibold text-slate-900">{att.attendeeName}</p>
                            <p className="text-xs text-slate-500">{att.attendeeEmail}</p>
                          </td>
                          <td className="py-3.5 pr-4 font-mono text-xs font-bold text-indigo-700">
                            {att.ticketCode}
                          </td>
                          <td className="py-3.5 pr-4 text-xs font-medium text-slate-700">
                            {att.tierName}
                          </td>
                          <td className="py-3.5 pr-4">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${
                                STATUS_STYLES[att.status] || STATUS_STYLES.valid
                              }`}
                            >
                              {att.status === "checked_in" && <CheckCircle2 className="h-3 w-3" />}
                              {att.status === "checked_in"
                                ? "Checked In"
                                : att.status === "valid"
                                ? "Valid"
                                : "Cancelled"}
                            </span>
                            {att.status === "checked_in" && att.checkedInAt && (
                              <p className="mt-0.5 text-[11px] text-slate-400">
                                {new Date(att.checkedInAt).toLocaleTimeString([], {
                                  hour: "numeric",
                                  minute: "2-digit",
                                })}
                              </p>
                            )}
                          </td>
                          <td className="py-3.5 text-right">
                            {att.status === "valid" ? (
                              <button
                                type="button"
                                disabled={rowCheckingId === att._id}
                                onClick={() =>
                                  performCheckIn({
                                    ticketCode: att.ticketCode,
                                    rowId: att._id,
                                  })
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
                              >
                                {rowCheckingId === att._id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <UserCheck className="h-3.5 w-3.5" />
                                )}
                                Check In
                              </button>
                            ) : (
                              <span className="text-xs font-medium text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
