import { redirect } from "next/navigation";
/** Compatibility entry for existing bookmarks. */
export default function Page() {
  redirect("/admin/login");
}
