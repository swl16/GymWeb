"use client";
import PasswordInput from "@/components/forms/PasswordInput";
import { recoveryIdentifier } from "@/lib/auth/recovery-identifier.mjs";
import { passwordError, PASSWORD_HINT } from "@/lib/domain/password.mjs";
import Button from "@/components/ui/Button";
import { useGym } from "@/features/app/GymProvider";
import { useState } from "react";
/** FORGOT PASSWORD UI: step 1 verifies username, step 2 sets the new password directly. */
export default function ForgotPasswordPage() {
  const { open, notify } = useGym();

  // Step 1 state
  const [identifier, setIdentifier] = useState("");
  const [identifierError, setIdentifierError] = useState("");

  // Step 2 state — only shown after a valid identifier is confirmed
  const [step, setStep] = useState<"identifier" | "password">("identifier");
  const [passwords, setPasswords] = useState({ password: "", confirmation: "" });
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});

  const [busy, setBusy] = useState(false);

  async function checkIdentifier(event: React.FormEvent) {
    event.preventDefault();
    setIdentifierError("");
    if (!recoveryIdentifier(identifier)) {
      setIdentifierError("Enter your username or a valid email address.");
      return;
    }
    setBusy(true);
    try {
      const response = await fetch("/api/auth/password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify_identifier", identifier }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error || "Unable to verify account.");
      setStep("password");
    } catch (e) {
      setIdentifierError(
        e instanceof Error ? e.message : "Unable to verify account.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function savePassword(event: React.FormEvent) {
    event.preventDefault();
    const errors: Record<string, string> = {};
    const policyError = passwordError(passwords.password);
    if (policyError) errors.password = policyError;
    if (!errors.password && passwords.password !== passwords.confirmation)
      errors.confirmation = "Passwords do not match.";
    setPasswordErrors(errors);
    if (Object.keys(errors).length || busy) return;
    setBusy(true);
    try {
      const response = await fetch("/api/auth/password-reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reset_direct",
          identifier,
          password: passwords.password,
        }),
      });
      const result = await response.json();
      if (!response.ok)
        throw new Error(result.error || "Unable to update password.");
      open("login");
      notify("Password updated successfully. Please sign in with your new password.");
    } catch (e) {
      setPasswordErrors({
        form: e instanceof Error ? e.message : "Unable to update password.",
      });
    } finally {
      setBusy(false);
    }
  }

  if (step === "password") {
    return (
      <form
        className="recovery-page auth-form-panel login-fields"
        onSubmit={savePassword}
        noValidate
      >
        <div className="eyebrow">PULSE FITNESS / ACCOUNT RECOVERY</div>
        <h2>Create a new password</h2>
        <p>{PASSWORD_HINT}</p>

        {(["password", "confirmation"] as const).map((key) => {
          const label =
            key === "password" ? "Create new password" : "Confirm new password";
          return (
            <label className="stacked-field" key={key} htmlFor={"forgot-" + key}>
              <span>
                {label}{" "}
                <span className="required-mark" aria-hidden="true">*</span>
              </span>
              <PasswordInput
                id={"forgot-" + key}
                autoComplete="new-password"
                required
                minLength={6}
                value={passwords[key]}
                aria-invalid={!!passwordErrors[key]}
                aria-describedby={
                  passwordErrors[key] ? "forgot-" + key + "-error" : undefined
                }
                disabled={busy}
                onChange={(e) =>
                  setPasswords({ ...passwords, [key]: e.target.value })
                }
              />
              {passwordErrors[key] && (
                <small
                  id={"forgot-" + key + "-error"}
                  className="error"
                  role="alert"
                >
                  {passwordErrors[key]}
                </small>
              )}
            </label>
          );
        })}

        {passwordErrors.form && (
          <div className="error" role="alert">
            {passwordErrors.form}
          </div>
        )}
        <div className="modal-actions">
          <Button
            variant="secondary"
            disabled={busy}
            onClick={() => setStep("identifier")}
          >
            Back
          </Button>
          <Button variant="primary" type="submit" disabled={busy}>
            {busy ? "Saving…" : "Save password"}
          </Button>
        </div>
      </form>
    );
  }

  return (
    <form
      className="recovery-page auth-form-panel login-fields"
      onSubmit={checkIdentifier}
    >
      <div className="eyebrow">PULSE FITNESS / ACCOUNT RECOVERY</div>
      <h2>Forgot your password?</h2>
      <p>Enter your username or registered email address to continue.</p>
      <label className="stacked-field">
        Username or email address
        <input
          type="text"
          autoComplete="username"
          required
          maxLength={254}
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          disabled={busy}
        />
      </label>
      {identifierError && (
        <div className="error" role="alert">
          {identifierError}
        </div>
      )}
      <div className="modal-actions">
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => open("login")}
        >
          Back to sign in
        </Button>
        <Button variant="primary" type="submit" disabled={busy}>
          {busy ? "Continuing…" : "Continue"}
        </Button>
      </div>
    </form>
  );
}
