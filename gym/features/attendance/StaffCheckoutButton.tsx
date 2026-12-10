"use client";
import { useEffect, useState } from "react";
import Button from "@/components/ui/Button";
import { useGym } from "@/features/app/GymProvider";
/** Staff can close an open member class visit after its scheduled end, without rescanning. */
export default function StaffCheckoutButton({
  bookingId,
  endsAt,
}: {
  bookingId: string;
  endsAt: string;
}) {
  const { checkoutBooking } = useGym();
  const [now, setNow] = useState(Date.now()),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);
  const finished = now >= Date.parse(endsAt);
  return (
    <div>
      <Button
        variant="secondary"
        disabled={busy || !finished}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            await checkoutBooking(bookingId);
          } catch (e) {
            setError(e instanceof Error ? e.message : "Unable to check out.");
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Saving…" : "Check out"}
      </Button>
      {!finished && <small>Available after class</small>}
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
    </div>
  );
}
