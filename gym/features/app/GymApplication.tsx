"use client";
import AppShell from "@/components/layout/AppShell";
import PaymentLayout from "@/components/layout/PaymentLayout";
import AuthLayout from "@/components/layout/AuthLayout";
import Button from "@/components/ui/Button";
import Toast from "@/components/ui/Toast";
import { allowedFor } from "@/lib/navigation/routes.mjs";
import AppModals from "./AppModals";
import FeaturePage from "./FeaturePage";
import { useGym } from "./GymProvider";
import ScreenRouter from "./ScreenRouter";
/** ORIGINAL WORKSPACE SHELL: every route retains the sidebar/header; forms occupy the content page. */
export default function GymApplication() {
  const { toast, setToast, user, pageRoute, authReady, open } = useGym();
  let screen;
  if (pageRoute.protected && !authReady)
    screen = <p role="status">Checking your session…</p>;
  else if (pageRoute.protected && !user)
    screen = (
      <section className="panel access-message">
        <h1>Sign in required</h1>
        <p>Sign in to access your gym workspace.</p>
        <Button
          variant="primary"
          onClick={() =>
            open("login", {
              next: window.location.pathname + window.location.search,
            })
          }
        >
          Go to login
        </Button>
      </section>
    );
  else if (pageRoute.protected && !allowedFor(pageRoute.type, user?.role))
    screen = (
      <section className="panel access-message">
        <h1>Access unavailable</h1>
        <p>Your account does not have permission to use this page.</p>
      </section>
    );
  else screen = pageRoute.form ? <FeaturePage /> : <ScreenRouter />;
  return (
    <>
      {[
        "login",
        "register",
        "staff-login",
        "admin-login",
        "forgot-password",
        "password-reset",
        "staff-admin",
        "staff-create",
        "staff-edit",
      ].includes(pageRoute.type) ? (
        <AuthLayout>{screen}</AuthLayout>
      ) : ["checkout", "add-card"].includes(pageRoute.type) ? (
        <PaymentLayout>{screen}</PaymentLayout>
      ) : (
        <AppShell>{screen}</AppShell>
      )}
      <AppModals />
      <Toast message={toast} onDismiss={() => setToast("")} />
    </>
  );
}
