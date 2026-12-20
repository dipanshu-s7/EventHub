import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

function TierTooltip({ active, payload }) {
  if (!active || !payload || payload.length === 0) return null;
  const row = payload[0]?.payload || {};

  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-lg">
      <p className="font-bold text-slate-900">{row.name}</p>
      <div className="mt-1 space-y-0.5 text-slate-600">
        <p>
          Sold:{" "}
          <strong className="text-slate-900">
            {row.sold} / {row.capacity}
          </strong>{" "}
          ({row.utilization}%)
        </p>
        <p>
          Revenue:{" "}
          <strong className="text-indigo-700">
            ₹{Number(row.revenue || 0).toLocaleString("en-IN")}
          </strong>
        </p>
      </div>
    </div>
  );
}

export default function TierBreakdownChart({ tiers = [] }) {
  if (!tiers || tiers.length === 0) {
    return (
      <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">Ticket Tier Breakdown</h2>
        <p className="mt-4 text-sm text-slate-500">No ticket tiers configured for this event.</p>
      </div>
    );
  }

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <h2 className="text-base font-bold text-slate-900">Ticket Tier Breakdown</h2>
        <p className="text-xs text-slate-500">Confirmed revenue and seat utilization per tier</p>
      </div>

      <div className="mt-5 h-60 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={tiers} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis
              dataKey="name"
              tick={{ fontSize: 11, fill: "#64748b" }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "#64748b" }}
              axisLine={false}
              tickLine={false}
              width={54}
              tickFormatter={(v) => `₹${Number(v).toLocaleString("en-IN")}`}
            />
            <Tooltip content={<TierTooltip />} />
            <Bar dataKey="revenue" fill="#4f46e5" radius={[8, 8, 0, 0]} maxBarSize={56} />
          </BarChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
        {tiers.map((tier) => (
          <div
            key={tier.tierId || tier.name}
            className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs"
          >
            <div>
              <p className="font-semibold text-slate-900">{tier.name}</p>
              <p className="text-slate-500">
                {tier.price === 0 ? "Free" : `₹${tier.price}`} · {tier.sold}/{tier.capacity} sold (
                {tier.utilization}%)
              </p>
            </div>
            <div className="text-right">
              <p className="font-bold text-slate-900">
                ₹{Number(tier.revenue || 0).toLocaleString("en-IN")}
              </p>
              <div className="mt-1 h-1.5 w-24 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-indigo-600"
                  style={{ width: `${tier.utilization}%` }}
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
