import Link from "next/link";
import { Activity } from "lucide-react";
import type { ReactNode } from "react";
/** AUTHENTICATION PAGE: full browser width, branding and a home link; no workspace sidebar. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="auth-page">
      <header className="auth-page-header">
        <Link href="/" className="auth-page-brand" aria-label="PULSE home">
          <Activity size={28} aria-hidden="true" />
          <span>
            PULSE<small>GYM & FITNESS</small>
          </span>
        </Link>
        <Link href="/" className="auth-page-home">
          Back to home
        </Link>
      </header>
      <div className="auth-page-content">{children}</div>
    </main>
  );
}
