import { Wallet } from "lucide-react";
import PaymentInput from "./PaymentInput";
export type WalletEntry = { phone: string; pin: string };
/** ASSIGNMENT WALLET UI: this PIN is fictional and is never sent to the server. */
export default function WalletDetailsForm({
  assignment,
  value,
  onChange,
  errors,
}: {
  assignment: boolean;
  value: WalletEntry;
  onChange: (key: keyof WalletEntry, value: string) => void;
  errors: Record<string, string>;
}) {
  return assignment ? (
    <div className="payment-fields">
      <PaymentInput
        label="Phone number"
        type="tel"
        inputMode="tel"
        autoComplete="off"
        placeholder="01xxxxxxxx"
        value={value.phone}
        maxLength={11}
        onChange={(e) => onChange("phone", e.target.value)}
        error={errors.phone}
      />
      <PaymentInput
        label="6-digit PIN"
        type="password"
        inputMode="numeric"
        autoComplete="off"
        value={value.pin}
        maxLength={6}
        onChange={(e) => onChange("pin", e.target.value)}
        error={errors.pin}
      />
    </div>
  ) : (
    <div className="secure-provider">
      <Wallet size={28} />
      <h3>Approve with GrabPay</h3>
      <p>
        Approve payment on your wallet provider’s screen. PULSE does not collect
        a real wallet PIN.
      </p>
    </div>
  );
}
