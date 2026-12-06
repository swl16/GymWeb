import GymApplication from "@/features/app/GymApplication";
export const metadata = { title: "PULSE | Create staff profile" };
/** Full-page route; administrator authorization is checked by the staff API. */
export default function Page() {
  return <GymApplication />;
}
