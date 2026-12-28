import { RotateCcw, Search, SlidersHorizontal } from "lucide-react";
import { EVENT_CATEGORIES } from "../../api/events.api";

export default function EventFilters({
  searchInput,
  onSearchChange,
  filters,
  onFilterChange,
  onReset,
}) {
  const hasActiveFilters = Boolean(
    searchInput.trim() ||
      filters.category ||
      filters.venueType ||
      filters.price ||
      filters.dateFrom ||
      filters.dateTo ||
      filters.sort !== "date"
  );

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search events, cities, venues, or tags..."
            className="input-field pl-10"
            aria-label="Search events"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:flex sm:flex-wrap sm:items-center">
          <select
            value={filters.venueType}
            onChange={(e) => onFilterChange("venueType", e.target.value)}
            className="input-field w-full sm:w-auto"
            aria-label="Filter by format"
          >
            <option value="">All Formats</option>
            <option value="in_person">In-Person</option>
            <option value="online">Online</option>
          </select>

          <select
            value={filters.price}
            onChange={(e) => onFilterChange("price", e.target.value)}
            className="input-field w-full sm:w-auto"
            aria-label="Filter by price"
          >
            <option value="">All Prices</option>
            <option value="free">Free</option>
            <option value="paid">Paid</option>
          </select>

          <select
            value={filters.sort}
            onChange={(e) => onFilterChange("sort", e.target.value)}
            className="input-field col-span-2 w-full sm:w-auto"
            aria-label="Sort events"
          >
            <option value="date">Sort: Upcoming Date</option>
            <option value="price_asc">Sort: Price Low to High</option>
            <option value="price_desc">Sort: Price High to Low</option>
          </select>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={onReset}
              className="btn-secondary col-span-2 py-2 text-xs sm:col-span-1"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
        <span className="inline-flex items-center gap-1 pr-1 text-xs font-semibold text-slate-500">
          <SlidersHorizontal className="h-3.5 w-3.5" />
          Category:
        </span>
        <button
          type="button"
          onClick={() => onFilterChange("category", "")}
          className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
            !filters.category
              ? "bg-indigo-600 text-white shadow-xs"
              : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
          }`}
        >
          All
        </button>
        {EVENT_CATEGORIES.map((category) => {
          const isActive = filters.category === category;
          return (
            <button
              key={category}
              type="button"
              onClick={() => onFilterChange("category", isActive ? "" : category)}
              className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
                isActive
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900"
              }`}
            >
              {category}
            </button>
          );
        })}
      </div>
    </div>
  );
}
