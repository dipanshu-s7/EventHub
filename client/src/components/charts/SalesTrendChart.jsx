import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const formatShortDateLabel = (dateStr) => {
  if (!dateStr) return "";
  const date = new Date(`${dateStr}T00:00:00Z`);
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", timeZone: "UTC" });
};

function CustomTooltip({ active, payload, label, metric }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload || {};

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-lg">
      <p className="font-semibold text-slate-900">{formatShortDateLabel(label)}</p>
      <div className="mt-1.5 space-y-0.5 text-slate-600">
        <p>
          Revenue:{" "}
          <strong className="text-indigo-700">
            ₹{Number(row.revenue || 0).toLocaleString("en-IN")}
          </strong>
        </p>
        <p>
          Tickets Sold: <strong className="text-slate-900">{row.tickets || 0}</strong>
        </p>
        <p>
          Orders: <strong className="text-slate-900">{row.orders || 0}</strong>
        </p>
      </div>
      {metric && <span className="sr-only">{metric}</span>}
    </div>
  );
}

export default function SalesTrendChart({
  data = [],
  title = "Sales & Revenue Trend",
  subtitle = "Daily confirmed ticket volume",
  revenueLabel = "Revenue (₹)",
}) {
  const [metric, setMetric] = useState("revenue"); // "revenue" | "tickets"

  const hasActivity = data.some((d) => (d.revenue || 0) > 0 || (d.tickets || 0) > 0);

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setMetric("revenue")}
            className={`rounded-lg px-3 py-1 transition ${
              metric === "revenue"
                ? "bg-white text-indigo-700 shadow-xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            {revenueLabel}
          </button>
          <button
            type="button"
            onClick={() => setMetric("tickets")}
            className={`rounded-lg px-3 py-1 transition ${
              metric === "tickets"
                ? "bg-white text-indigo-700 shadow-xs"
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            Tickets
          </button>
        </div>
      </div>

      {!hasActivity ? (
        <div className="mt-6 flex h-64 items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-slate-50/50 text-center">
          <div>
            <p className="text-sm font-semibold text-slate-700">No confirmed sales in this range</p>
            <p className="mt-1 text-xs text-slate-500">
              Daily revenue and ticket volume will plot here automatically as bookings come in.
            </p>
          </div>
        </div>
      ) : (
        <div className="mt-6 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="eventhubAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
              <XAxis
                dataKey="date"
                tickFormatter={formatShortDateLabel}
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                minTickGap={24}
              />
              <YAxis
                tick={{ fontSize: 11, fill: "#64748b" }}
                axisLine={false}
                tickLine={false}
                width={54}
                tickFormatter={(val) =>
                  metric === "revenue" ? `₹${Number(val).toLocaleString("en-IN")}` : String(val)
                }
              />
              <Tooltip content={<CustomTooltip metric={metric} />} />
              <Area
                type="monotone"
                dataKey={metric}
                stroke="#4f46e5"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#eventhubAreaGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
