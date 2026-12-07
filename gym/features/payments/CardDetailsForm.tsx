import { LockKeyhole } from "lucide-react";
import PaymentInput from "./PaymentInput";
export type CardEntry = {
  holder: string;
  number: string;
  expiry: string;
  cvv: string;
};
/** ASSIGNMENT CARD UI: full card number and CVV stay transient. */
export default function CardDetailsForm({
  adding,
  save,
  setSave,
  assignment,
  value,
  onChange,
  errors,
}: {
  adding: boolean;
  save: boolean;
  setSave: (v: boolean) => void;
  assignment: boolean;
  value: CardEntry;
  onChange: (key: keyof CardEntry, value: string) => void;
  errors: Record<string, string>;
}) {
  return (
    <>
      {assignment ? (
        <div className="payment-fields card-form">
          <PaymentInput
            label="Cardholder name"
            autoComplete="off"
            value={value.holder}
            maxLength={100}
            onChange={(e) => onChange("holder", e.target.value)}
            error={errors.holder}
          />
          <PaymentInput
            label="Card number"
            inputMode="numeric"
            autoComplete="off"
            value={value.number}
            maxLength={23}
            placeholder="16-digit card number"
            onChange={(e) => onChange("number", e.target.value)}
            error={errors.number}
          />
          <div className="payment-fields-row">
            <PaymentInput
              label="Expiry date"
              autoComplete="off"
              value={value.expiry}
              maxLength={5}
              placeholder="MM/YY"
              onChange={(e) => onChange("expiry", e.target.value)}
              error={errors.expiry}
            />
            <PaymentInput
              label="CVV"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              value={value.cvv}
              maxLength={3}
              onChange={(e) => onChange("cvv", e.target.value)}
              error={errors.cvv}
            />
          </div>
        </div>
      ) : (
        <div className="secure-provider">
          <LockKeyhole size={28} />
          <h3>Secure card details</h3>
          <p>
            Continue to the payment provider to enter your cardholder name, card
            number, expiry date and CVV.
          </p>
        </div>
      )}
      {!adding && (
        <label className="save-card-check">
          <input
            type="checkbox"
            checked={save}
            onChange={(e) => setSave(e.target.checked)}
          />
          Save this card for future payments
        </label>
      )}
    </>
  );
}
