import { useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";
import toast from "react-hot-toast";
import {
  Calendar,
  CheckCircle2,
  Copy,
  Download,
  ExternalLink,
  MapPin,
  Printer,
  Ticket,
  Video,
  X,
} from "lucide-react";

const STATUS_META = {
  valid: {
    label: "Valid Pass",
    cls: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  },
  checked_in: {
    label: "Checked In",
    cls: "bg-indigo-50 text-indigo-700 ring-indigo-600/20",
  },
  cancelled: {
    label: "Cancelled",
    cls: "bg-rose-50 text-rose-700 ring-rose-600/20",
  },
};

export default function TicketQRModal({ ticket, onClose }) {
  const qrWrapperRef = useRef(null);

  if (!ticket) return null;

  const ev = ticket.event || {};
  const statusInfo = STATUS_META[ticket.status] || STATUS_META.valid;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(ticket.ticketCode);
      toast.success(`Copied ${ticket.ticketCode}`);
    } catch {
      toast.error("Unable to copy ticket code.");
    }
  };

  const handleDownloadQr = () => {
    const canvas = qrWrapperRef.current?.querySelector("canvas");
    if (!canvas) {
      toast.error("QR image not ready yet.");
      return;
    }

    const url = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = url;
    link.download = `eventhub-ticket-${ticket.ticketCode}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success("Downloaded QR pass PNG.");
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs">
      <div className="relative max-h-[92vh] w-full max-w-md overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 bg-slate-900 px-6 py-5 text-white">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-300">
              <Ticket className="h-3.5 w-3.5" />
              EventHub Digital Pass
            </span>
            <h2 className="mt-1 truncate text-lg font-bold">{ev.title || "Event Pass"}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-white/10 p-1.5 text-slate-200 hover:bg-white/20"
            aria-label="Close ticket modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
              {ticket.tierName}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold ring-1 ring-inset ${statusInfo.cls}`}
            >
              {ticket.status === "checked_in" && <CheckCircle2 className="h-3.5 w-3.5" />}
              {statusInfo.label}
            </span>
          </div>

          {/* High-contrast QR container */}
          <div className="mt-5 flex flex-col items-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/70 p-6">
            <div
              ref={qrWrapperRef}
              className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-slate-200"
            >
              <QRCodeCanvas
                value={ticket.qrToken}
                size={210}
                level="H"
                includeMargin
                bgColor="#ffffff"
                fgColor="#0f172a"
              />
            </div>

            <div className="mt-4 flex items-center gap-2">
              <span className="font-mono text-lg font-extrabold tracking-wider text-indigo-700">
                {ticket.ticketCode}
              </span>
              <button
                type="button"
                onClick={handleCopyCode}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                title="Copy ticket code"
              >
                <Copy className="h-4 w-4" />
              </button>
            </div>

            {ticket.status === "checked_in" && ticket.checkedInAt && (
              <p className="mt-1 text-xs font-medium text-indigo-600">
                Checked in at {new Date(ticket.checkedInAt).toLocaleString()}
              </p>
            )}
          </div>

          {/* Event & Attendee Metadata */}
          <div className="mt-5 space-y-2.5 rounded-2xl border border-slate-100 bg-slate-50/60 p-4 text-xs text-slate-600">
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Attendee</span>
              <span className="font-semibold text-slate-900">{ticket.attendeeName}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Email</span>
              <span className="truncate font-medium text-slate-700">{ticket.attendeeEmail}</span>
            </div>
            {ev.startDate && (
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 text-slate-400">
                  <Calendar className="h-3.5 w-3.5" /> Date
                </span>
                <span className="font-medium text-slate-800">
                  {new Date(ev.startDate).toLocaleString(undefined, {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
              </div>
            )}
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-slate-400">
                {ev.venueType === "online" ? (
                  <Video className="h-3.5 w-3.5" />
                ) : (
                  <MapPin className="h-3.5 w-3.5" />
                )}
                Location
              </span>
              <span className="truncate font-medium text-slate-800">
                {ev.venueType === "online"
                  ? "Online Live Stream"
                  : [ev.location?.venueName, ev.location?.city].filter(Boolean).join(", ")}
              </span>
            </div>
          </div>

          {ev.venueType === "online" && ev.meetingLink && (
            <a
              href={ev.meetingLink}
              target="_blank"
              rel="noreferrer"
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
            >
              <Video className="h-4 w-4" />
              Join Online Event Stream
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}

          {/* Actions */}
          <div className="mt-5 grid grid-cols-2 gap-3">
            <button type="button" onClick={handleDownloadQr} className="btn-primary py-2.5 text-xs">
              <Download className="h-4 w-4" />
              Download QR
            </button>
            <button type="button" onClick={handlePrint} className="btn-secondary py-2.5 text-xs">
              <Printer className="h-4 w-4" />
              Print Pass
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
