"use client";
import PasswordInput from "@/components/forms/PasswordInput";
import { passwordError, PASSWORD_HINT } from "@/lib/domain/password.mjs";
import Button from "@/components/ui/Button";
import { useGym } from "@/features/app/GymProvider";
import { sb } from "@/lib/api/browser-client";
import { useState } from "react";
/** PASSWORD SETUP UI: accepts Supabase recovery sessions from password recovery emails. */
export default function PasswordResetPage() {
  const { open, notify } = useGym();
  const [values, setValues] = useState({ password: "", confirmation: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  function validate() {
    const e: Record<string, string> = {};
    const policyError = passwordError(values.password);
    if (policyError) e.password = policyError;
    if (!e.password && values.password !== values.confirmation)
      e.confirmation = "Passwords do not match.";
    return e;
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    const check = validate();
    setErrors(check);
    if (Object.keys(check).length || busy) return;
    setBusy(true);
    try {
      if (!sb)
        throw Error("Password setup requires a connected Supabase project.");
      const { error } = await sb.auth.updateUser({ password: values.password });
      if (error) throw error;
      setValues({ password: "", confirmation: "" });
      await sb.auth.signOut();
      open("login");
      notify("Password updated successfully.");
    } catch (e) {
      setErrors({ form: e instanceof Error ? e.message : "Unable to set password." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="recovery-page auth-form-panel login-fields"
      onSubmit={save}
      noValidate
    >
      <div className="eyebrow">ACCOUNT RECOVERY</div>
      <h2>Create a new password</h2>
      <p>{PASSWORD_HINT}</p>

      {(["password", "confirmation"] as const).map((key) => {
        const label =
          key === "password" ? "Create new password" : "Confirm new password";
        return (
          <label className="stacked-field" key={key} htmlFor={"reset-" + key}>
            <span>
              {label}{" "}
              <span className="required-mark" aria-hidden="true">
                *
              </span>
            </span>
            <PasswordInput
              id={"reset-" + key}
              autoComplete="new-password"
              required
              minLength={6}
              value={values[key]}
              aria-invalid={!!errors[key]}
              aria-describedby={errors[key] ? "reset-" + key + "-error" : undefined}
              disabled={busy}
              onChange={(e) => setValues({ ...values, [key]: e.target.value })}
            />
            {errors[key] && (
              <small id={"reset-" + key + "-error"} className="error" role="alert">
                {errors[key]}
              </small>
            )}
          </label>
        );
      })}

      {errors.form && (
        <div className="error" role="alert">
          {errors.form}
        </div>
      )}
      <div className="modal-actions">
        <Button variant="primary" type="submit" disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </Button>
      </div>
    </form>
  );
}
