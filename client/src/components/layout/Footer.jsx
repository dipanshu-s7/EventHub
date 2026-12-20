import { Calendar } from "lucide-react";

export default function Footer() {
  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:px-6 lg:px-8">
        <div className="flex items-center gap-2 font-semibold text-slate-700">
          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-indigo-600 text-white">
            <Calendar className="h-3.5 w-3.5" />
          </span>
          EventHub v2
        </div>
        <p className="text-xs text-slate-500">
          Multi-organizer event discovery, ticketing &amp; check-in platform.
        </p>
      </div>
    </footer>
  );
}
