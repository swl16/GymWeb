import { paymentMode } from "@/lib/payments/mode";
/** Availability exposes mode only; never provider secrets. */
export function GET() {
  const mode = paymentMode();
  const card =
    mode === "assignment" ||
    Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET);
  return Response.json({
    mode,
    card,
    wallet:
      mode === "assignment" ||
      (card && process.env.STRIPE_ENABLE_GRABPAY === "true"),
  });
}
