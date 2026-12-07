import { useId, type InputHTMLAttributes } from "react";
/** PAYMENT FIELD UI: shared label, required mark, helper text and inline error. */
export default function PaymentInput({
  label,
  error,
  hint,
  ...input
}: InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
}) {
  const id = useId();
  return (
    <label className="payment-field" htmlFor={id}>
      <span>
        {label}{" "}
        <span className="required-mark" aria-hidden="true">
          *
        </span>
      </span>
      <input
        {...input}
        id={id}
        required
        aria-invalid={Boolean(error)}
        aria-describedby={
          error ? id + "-error" : hint ? id + "-hint" : undefined
        }
      />
      {hint && <small id={id + "-hint"}>{hint}</small>}
      {error && (
        <span id={id + "-error"} className="field-error" role="alert">
          {error}
        </span>
      )}
    </label>
  );
}
