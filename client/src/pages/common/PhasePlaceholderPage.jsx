import { Link } from "react-router-dom";
import { ArrowLeft, Layers } from "lucide-react";

export default function PhasePlaceholderPage({ title, phase, description }) {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6 lg:px-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
          <Layers className="h-6 w-6" />
        </div>
        <span className="mt-4 inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
          Scheduled for {phase}
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
        <p className="mx-auto mt-2 max-w-lg text-sm text-slate-600">{description}</p>
        <div className="mt-6">
          <Link to="/" className="btn-secondary">
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}
