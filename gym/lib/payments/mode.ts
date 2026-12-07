/** Assignment mode never contacts a payment provider or charges money. */
export function paymentMode(): "assignment" | "provider" {
  return process.env.PAYMENT_MODE === "provider" ? "provider" : "assignment";
}
