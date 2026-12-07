"use client";
import { useState } from "react";
import Button from "@/components/ui/Button";
import { money } from "@/lib/validation.mjs";
import { LockKeyhole, Receipt } from "lucide-react";
import CardDetailsForm, { type CardEntry } from "./CardDetailsForm";
import WalletDetailsForm, { type WalletEntry } from "./WalletDetailsForm";
import InvoiceSummary from "./InvoiceSummary";
import PaymentMethodPicker, {
  type PaymentAvailability,
} from "./PaymentMethodPicker";
import {
  validateCard,
  validateWallet,
  cardMetadata,
} from "@/lib/domain/payment-validation.mjs";
const emptyCard = (): CardEntry => ({
  holder: "",
  number: "",
  expiry: "",
  cvv: "",
});
const emptyWallet = (): WalletEntry => ({ phone: "", pin: "" });
/** CHECKOUT UI: assignment details are transient; invoices stay server-authoritative. */
export default function CheckoutForm({
  user,
  item,
  onClose,
  onHosted,
  availability,
}: {
  user: any;
  item?: any;
  onClose: () => void;
  onHosted: (payload: any) => Promise<any>;
  availability: PaymentAvailability;
}) {
  const adding = item === undefined,
    assignment = availability.mode === "assignment";
  const [method, setMethod] = useState(adding ? "Card" : "Cash");
  const [step, setStep] = useState(1),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [save, setSave] = useState(adding);
  const [card, setCard] = useState<CardEntry>(emptyCard),
    [wallet, setWallet] = useState<WalletEntry>(emptyWallet),
    [errors, setErrors] = useState<Record<string, string>>({});
  function changeMethod(next: string) {
    setMethod(next);
    setErrors({});
    setError("");
    setCard(emptyCard());
    setWallet(emptyWallet());
  }
  async function finish(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    const issues = assignment
      ? method === "Card"
        ? validateCard(card)
        : method === "E-wallet"
          ? validateWallet(wallet)
          : {}
      : {};
    setErrors(issues);
    if (Object.keys(issues).length) return;
    setBusy(true);
    try {
      await onHosted({
        action: adding ? "add_card" : "pay",
        method,
        payment_type: item?.type,
        target_id: item?.id,
        save_card: save,
        mode: assignment ? "assignment" : "provider",
        ...(assignment && method === "Card"
          ? { card: cardMetadata(card) }
          : {}),
        ...(assignment && method === "E-wallet"
          ? { wallet_phone: wallet.phone }
          : {}),
      });
      setCard(emptyCard());
      setWallet(emptyWallet());
    } catch (e) {
      const problem = e as Error & { fields?: Record<string, string> };
      setError(problem.message || "Unable to submit payment.");
      if (problem.fields) setErrors(problem.fields);
    } finally {
      setBusy(false);
    }
  }
  if (item === null)
    return (
      <>
        <h2>Invoice unavailable</h2>
        <p>Refresh your payments to see the latest status.</p>
        <Button onClick={onClose}>Back to Payments</Button>
      </>
    );
  return (
    <div className="checkout">
      <div className="checkout-title">
        <div>
          <div className="eyebrow">
            PULSE FITNESS / {adding ? "PAYMENT METHODS" : "CHECKOUT"}
          </div>
          <h1>
            {adding
              ? "Add credit/debit card"
              : step === 1
                ? "Your invoice"
                : "Complete your payment"}
          </h1>
          <p>
            {adding
              ? "Keep your saved card details in one place."
              : "Review your invoice, then choose how to pay."}
          </p>
        </div>
        <div className="checkout-stage">
          {adding ? "Saved cards" : `Step ${step} of 2`}
        </div>
      </div>
      <div className={"checkout-grid" + (adding ? " checkout-grid--card" : "")}>
        {!adding && (
          <aside className="checkout-summary" aria-label="Invoice summary">
            <InvoiceSummary item={item} memberName={user.name} />
            <p className="invoice-footnote">
              Your total is calculated by the server, including applicable
              membership discounts.
            </p>
          </aside>
        )}
        <section className="checkout-controls" aria-label="Payment details">
          {!adding && step === 1 ? (
            <>
              <PaymentMethodPicker
                value={method}
                onChange={changeMethod}
                availability={availability}
              />
              <div className="modal-actions">
                <Button variant="secondary" onClick={onClose}>
                  Close
                </Button>
                <Button variant="primary" onClick={() => setStep(2)}>
                  Continue
                </Button>
              </div>
            </>
          ) : (
            <form onSubmit={finish} noValidate>
              <h2>
                {adding
                  ? "Card details"
                  : method === "Card"
                    ? "Credit / Debit card"
                    : method === "E-wallet"
                      ? "E-wallet"
                      : "Cash at front desk"}
              </h2>
              {error && (
                <div className="error" role="alert">
                  {error}
                </div>
              )}
              {method === "Card" ? (
                <CardDetailsForm
                  adding={adding}
                  save={save}
                  setSave={setSave}
                  assignment={assignment}
                  value={card}
                  onChange={(key, value) => {
                    setCard((old) => ({ ...old, [key]: value }));
                    setErrors((old) => ({ ...old, [key]: "" }));
                  }}
                  errors={errors}
                />
              ) : method === "E-wallet" ? (
                <WalletDetailsForm
                  assignment={assignment}
                  value={wallet}
                  onChange={(key, value) => {
                    setWallet((old) => ({ ...old, [key]: value }));
                    setErrors((old) => ({ ...old, [key]: "" }));
                  }}
                  errors={errors}
                />
              ) : (
                <div className="secure-provider">
                  <Receipt size={28} />
                  <h3>Pay at the front desk</h3>
                  <p>
                    Submit this invoice, then pay {money(item?.amount)} in cash.
                    Staff must verify receipt before your membership or booking
                    activates.
                  </p>
                </div>
              )}
              <div className="checkout-security">
                <LockKeyhole size={14} />
                {assignment
                  ? "Only masked card details are stored."
                  : "Online payment details stay with the provider."}
              </div>
              <div className="modal-actions">
                <Button
                  variant="secondary"
                  disabled={busy}
                  onClick={
                    adding
                      ? onClose
                      : () => {
                          setStep(1);
                          setCard(emptyCard());
                          setWallet(emptyWallet());
                          setErrors({});
                        }
                  }
                >
                  {" "}
                  {adding ? "Cancel" : "Back"}
                </Button>
                <Button
                  variant="primary"
                  type="submit"
                  disabled={
                    busy ||
                    (method === "Card" && !availability.card) ||
                    (method === "E-wallet" && !availability.wallet)
                  }
                >
                  {busy
                    ? "Processing…"
                    : method === "Cash"
                      ? "Submit cash payment"
                      : assignment
                        ? adding
                          ? "Save card"
                          : "Confirm payment"
                        : "Continue securely"}
                </Button>
              </div>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
