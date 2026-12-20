import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { Check, Loader2, Minus, Plus, ShieldCheck, Ticket } from "lucide-react";
import { useAuth } from "../../context/AuthContext";

export default function TierSelector({ event, onCheckout, checkoutLoading = false }) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const tiers = useMemo(() => event?.ticketTiers || [], [event]);

  const firstAvailableTier = useMemo(
    () => tiers.find((t) => t.availableSeats > 0) || tiers[0] || null,
    [tiers]
  );

  const [selectedTierId, setSelectedTierId] = useState(firstAvailableTier?._id || "");
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    if (firstAvailableTier && !tiers.some((t) => t._id === selectedTierId)) {
      setSelectedTierId(firstAvailableTier._id);
      setQuantity(1);
    }
  }, [firstAvailableTier, selectedTierId, tiers]);

  const selectedTier = tiers.find((t) => t._id === selectedTierId) || null;
  const maxQty = selectedTier
    ? Math.max(0, Math.min(selectedTier.maxPerOrder || 5, selectedTier.availableSeats || 0, 5))
    : 0;

  const isEventEnded = event?.startDate && new Date(event.startDate) < new Date();
  const isEventUnavailable = event?.status !== "published" || isEventEnded;
  const totalAmount = selectedTier ? selectedTier.price * quantity : 0;

  const handleSelectTier = (tier) => {
    if (tier.availableSeats <= 0) return;
    setSelectedTierId(tier._id);
    setQuantity(1);
  };

  const handleBookClick = () => {
    if (!selectedTier || selectedTier.availableSeats <= 0) {
      toast.error("Selected ticket tier is sold out.");
      return;
    }

    if (!isAuthenticated) {
      toast("Sign in to book tickets.");
      navigate("/login", { state: { from: location } });
      return;
    }

    if (typeof onCheckout === "function") {
      onCheckout({ tier: selectedTier, quantity });
      return;
    }

    toast.error("Checkout is currently unavailable for this event.");
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-2">
          <Ticket className="h-5 w-5 text-indigo-600" />
          <h2 className="text-lg font-bold text-slate-900">Select Tickets</h2>
        </div>
        <span className="text-xs font-medium text-slate-500">{tiers.length} tier(s)</span>
      </div>

      <div className="mt-4 space-y-3">
        {tiers.map((tier) => {
          const isSelected = selectedTier?._id === tier._id;
          const soldOut = tier.availableSeats <= 0;

          return (
            <button
              key={tier._id}
              type="button"
              disabled={soldOut}
              onClick={() => handleSelectTier(tier)}
              className={`w-full rounded-xl border p-4 text-left transition ${
                soldOut
                  ? "cursor-not-allowed border-slate-100 bg-slate-50 opacity-60"
                  : isSelected
                  ? "border-indigo-600 bg-indigo-50/40 ring-2 ring-indigo-600/15"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        isSelected && !soldOut
                          ? "border-indigo-600 bg-indigo-600 text-white"
                          : "border-slate-300 bg-white"
                      }`}
                    >
                      {isSelected && !soldOut && <Check className="h-2.5 w-2.5" />}
                    </span>
                    <span className="font-semibold text-slate-900">{tier.name}</span>
                  </div>
                  {tier.description && (
                    <p className="mt-1 pl-6 text-xs leading-relaxed text-slate-500">
                      {tier.description}
                    </p>
                  )}
                </div>

                <div className="shrink-0 text-right">
                  <p className="text-base font-bold text-slate-900">
                    {tier.price === 0 ? "Free" : `₹${tier.price}`}
                  </p>
                  <p
                    className={`text-[11px] font-semibold ${
                      soldOut
                        ? "text-rose-600"
                        : tier.availableSeats <= 10
                        ? "text-amber-600"
                        : "text-emerald-600"
                    }`}
                  >
                    {soldOut ? "Sold Out" : `${tier.availableSeats} left`}
                  </p>
                </div>
              </div>
            </button>
          );
        })}
      </div>

      {selectedTier && maxQty > 0 && !isEventUnavailable && (
        <div className="mt-5 rounded-xl bg-slate-50 p-4">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Quantity
              </p>
              <p className="text-xs text-slate-500">Max {maxQty} per order</p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={quantity <= 1}
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                aria-label="Decrease ticket quantity"
              >
                <Minus className="h-3.5 w-3.5" />
              </button>
              <span className="w-7 text-center text-sm font-bold text-slate-900">{quantity}</span>
              <button
                type="button"
                disabled={quantity >= maxQty}
                onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                aria-label="Increase ticket quantity"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-200 pt-3">
            <span className="text-sm font-medium text-slate-600">Order Total</span>
            <span className="text-lg font-extrabold text-slate-900">
              {totalAmount === 0 ? "Free" : `₹${totalAmount.toLocaleString("en-IN")}`}
            </span>
          </div>
        </div>
      )}

      <button
        type="button"
        disabled={checkoutLoading || isEventUnavailable || !selectedTier || maxQty === 0}
        onClick={handleBookClick}
        className="btn-primary mt-5 w-full py-3 text-sm"
      >
        {checkoutLoading ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" />
            Processing reservation...
          </>
        ) : event?.status === "cancelled" ? (
          "Event Cancelled"
        ) : event?.status === "draft" ? (
          "Draft Preview (Not Published)"
        ) : isEventEnded ? (
          "Event Has Started"
        ) : maxQty === 0 ? (
          "Sold Out"
        ) : totalAmount === 0 ? (
          `Get ${quantity} Free Ticket${quantity > 1 ? "s" : ""}`
        ) : (
          `Book Now · ₹${totalAmount.toLocaleString("en-IN")}`
        )}
      </button>

      <p className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-500">
        <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
        Instant digital QR tickets &amp; atomic seat reservation
      </p>
    </div>
  );
}
