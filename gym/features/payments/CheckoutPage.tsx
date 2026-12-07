"use client";
import { useEffect, useState } from "react";
import { useGym } from "@/features/app/GymProvider";
import { requestJson } from "@/lib/api/request";
import { invoiceItem } from "@/lib/domain/invoice.mjs";
import CheckoutForm from "./CheckoutForm";
import Button from "@/components/ui/Button";
export default function CheckoutPage({ adding = false }: { adding?: boolean }) {
  const { data, user, values, setModal, hostedCheckout } = useGym();
  const [quote, setQuote] = useState<any>(null),
    [error, setError] = useState(""),
    [availability, setAvailability] = useState<{
      card: boolean;
      wallet: boolean;
      mode?: "assignment" | "provider";
    }>({ card: false, wallet: false });
  const [methodsLoaded, setMethodsLoaded] = useState(false);
  const id = values.target_id,
    type = values.payment_type;
  useEffect(() => {
    let active = true;
    fetch("/api/payment-methods")
      .then(async (response) => {
        if (!response.ok) throw Error("Payment methods unavailable");
        return response.json();
      })
      .then((methods) => {
        if (active)
          setAvailability({
            card: methods.card === true,
            wallet: methods.wallet === true,
            mode: methods.mode === "assignment" ? "assignment" : "provider",
          });
      })
      .catch(() => {
        if (active) setAvailability({ card: false, wallet: false });
      })
      .finally(() => {
        if (active) setMethodsLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    if (adding) return;
    const abort = new AbortController();
    setQuote(null);
    setError("");
    requestJson(
      "/api/invoices",
      { payment_type: type, target_id: id },
      abort.signal,
    )
      .then(setQuote)
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      });
    return () => abort.abort();
  }, [id, type, adding]);
  if (adding && !methodsLoaded)
    return (
      <>
        <h2>Add credit/debit card</h2>
        <p role="status">Checking secure card saving…</p>
      </>
    );
  if (adding && !availability.card)
    return (
      <>
        <h2>Add credit/debit card</h2>
        <p className="notice" role="status">
          Secure card saving is not available yet. Please contact the gym or try
          again later.
        </p>
        <Button variant="secondary" onClick={() => setModal(null)}>
          Back to Payments
        </Button>
      </>
    );
  if (!adding && !quote)
    return (
      <>
        <h2>Your invoice</h2>
        <p>{error || "Loading your invoice…"}</p>
      </>
    );
  const item = adding ? undefined : invoiceItem(data, type, id);
  return (
    <CheckoutForm
      user={user}
      item={item && quote ? { ...item, ...quote, amount: quote.total } : item}
      onClose={() => setModal(null)}
      onHosted={hostedCheckout}
      availability={availability}
    />
  );
}
