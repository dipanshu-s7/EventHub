import { CheckCircle2, Ticket } from "lucide-react";

export default function CheckInGauge({
  checkedIn = 0,
  totalIssued = 0,
  checkInRate = 0,
  capacityUtilization = 0,
  ticketsSold = 0,
  totalCapacity = 0,
}) {
  const clampedCheckIn = Math.max(0, Math.min(100, checkInRate));
  const clampedCapacity = Math.max(0, Math.min(100, capacityUtilization));

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-base font-bold text-slate-900">Attendance &amp; Capacity</h2>
      <p className="text-xs text-slate-500">Live check-in progress and seat fill rate</p>

      <div className="mt-6 space-y-6">
        <div>
          <div className="flex items-center justify-between text-sm">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Check-In Rate
            </span>
            <span className="font-extrabold text-emerald-700">{clampedCheckIn}%</span>
          </div>
          <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-emerald-500 transition-all duration-500"
              style={{ width: `${clampedCheckIn}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            <strong className="text-slate-700">{checkedIn}</strong> of{" "}
            <strong className="text-slate-700">{totalIssued}</strong> active ticket holders checked
            in
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between text-sm">
            <span className="inline-flex items-center gap-1.5 font-semibold text-slate-700">
              <Ticket className="h-4 w-4 text-indigo-600" />
              Capacity Utilization
            </span>
            <span className="font-extrabold text-indigo-700">{clampedCapacity}%</span>
          </div>
          <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full bg-indigo-600 transition-all duration-500"
              style={{ width: `${clampedCapacity}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            <strong className="text-slate-700">{ticketsSold}</strong> of{" "}
            <strong className="text-slate-700">{totalCapacity}</strong> total seats booked across
            all tiers
          </p>
        </div>
      </div>
    </div>
  );
}
