"use client";
import Link from "next/link";
import { Activity, LockKeyhole } from "lucide-react";
import Button from "@/components/ui/Button";
import { useGym } from "@/features/app/GymProvider";
import type { ReactNode } from "react";
/** PAYMENT PAGE LAYOUT: full browser page, no sidebar and no modal backdrop. */
export default function PaymentLayout({ children }: { children: ReactNode }) {
  const { navigate } = useGym();
  return (
    <main className="payment-page">
      <header className="payment-page-header">
        <Link href="/" className="payment-page-brand">
          <Activity aria-hidden="true" size={28} />
          PULSE
        </Link>
        <span>
          <LockKeyhole size={16} /> Invoice & payment
        </span>
        <Button variant="text" onClick={() => navigate("payments")}>
          Back to Payments
        </Button>
      </header>
      <div className="payment-page-content">{children}</div>
    </main>
  );
}
