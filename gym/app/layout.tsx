import "./globals.css";
import { Suspense } from "react";
import { GymProvider } from "@/features/app/GymProvider";
export const metadata = {
  title: "PULSE | Your next chapter starts here",
  description:
    "A stronger routine. A healthier you. Gym memberships, classes and progress in one place.",
};
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <Suspense
          fallback={
            <main className="route-loading" role="status">
              Loading PULSE…
            </main>
          }
        >
          <GymProvider>{children}</GymProvider>
        </Suspense>
      </body>
    </html>
  );
}
