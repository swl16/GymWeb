/** ROUTE POLICY: URLs contain record IDs only; never passwords or personal records. */
export const screens = {
  overview: "/workspace/overview",
  memberships: "/workspace/memberships",
  plans: "/workspace/plans",
  classes: "/workspace/classes",
  bookings: "/workspace/bookings",
  attendance: "/workspace/attendance",
  payments: "/workspace/payments",
  progress: "/workspace/fitness",
  reports: "/workspace/reports",
  trainers: "/workspace/trainers",
  members: "/workspace/members",
  profile: "/workspace/profile",
  settings: "/workspace/settings",
};
export const formRoutes = {
  login: ["/login", "Sign in", null],
  register: ["/signup", "Create account", null],
  "staff-login": ["/staff/login", "Staff sign in", null],
  "admin-login": ["/admin/login", "Administrator sign in", null],
  "staff-admin": ["/admin/staff", "Staff administration", null],
  "staff-create": ["/admin/staff/new", "Create staff profile", null],
  "staff-edit": ["/admin/staff/edit", "Edit staff profile", null],
  "forgot-password": ["/forgot-password", "Forgot password", null],
  "password-reset": ["/reset-password", "Reset password", null],
  "change-password": [
    "/workspace/profile/password",
    "Change password",
    "profile",
  ],
  profile: ["/workspace/profile/edit", "Edit profile", "profile"],
  plan: ["/workspace/plans/edit", "Membership plan", "plans"],
  "class-type": ["/workspace/classes/type", "Class type", "classes"],
  "class-type-details": [
    "/workspace/classes/types/details",
    "Class type details",
    "classes",
  ],
  "class-type-catalog": [
    "/workspace/classes/types",
    "All class types",
    "classes",
  ],
  class: ["/workspace/classes/edit", "Class schedule", "classes"],
  "class-details": [
    "/workspace/classes/details",
    "Class details",
    "classes",
  ],
  trainer: ["/workspace/trainers/new", "Add trainer", "trainers"],
  checkout: ["/workspace/payments/checkout", "Invoice and payment", "payments"],
  "add-card": [
    "/workspace/payments/cards/add",
    "Add credit/debit card",
    "payments",
  ],
  receipt: ["/workspace/payments/receipt", "Payment receipt", "payments"],
  booking: ["/workspace/bookings/details", "Booking details", "bookings"],
  scanner: ["/workspace/attendance/scan", "Scan attendance QR", "attendance"],
};
export const popupTypes = new Set([
  "confirm",
  "purchase-review",
  "fitness",
  "measurements",
  "weekly-target",
  "sign-in-required",
  "discard-changes",
]);
const staffOnly = new Set([
  "plan",
  "class-type",
  "class",
  "trainer",
  "plans",
  "reports",
  "trainers",
  "members",
]);
const memberOnly = new Set([
  "checkout",
  "add-card",
  "memberships",
  "progress",
  "fitness",
  "measurements",
  "weekly-target",
  "purchase-review",
]);
export function allowedFor(type, role) {
  if (type === "scanner") return role === "staff";
  if ((type === "bookings" || type === "booking") && role === "trainer") return false;
  if (staffOnly.has(type)) return role === "staff";
  if (memberOnly.has(type)) return role === "member";
  if (type === "payments") return role === "staff" || role === "member";
  return true;
}
export function resolveRoute(pathname) {
  for (const [type, [path, title, parent]] of Object.entries(formRoutes)) {
    if (path === pathname)
      return { type, title, parent, form: true, protected: parent !== null };
  }
  for (const [screen, path] of Object.entries(screens)) {
    if (path === pathname)
      return {
        type: screen,
        title: screen,
        parent: screen,
        form: false,
        protected: screen !== "overview",
      };
  }
  return {
    type: "home",
    title: "PULSE",
    parent: null,
    form: false,
    protected: false,
  };
}
export function formUrl(type, values = {}) {
  const entry = formRoutes[type];
  if (!entry) return null;
  const query = new URLSearchParams();
  if (values.id) query.set("id", String(values.id));
  if (type === "checkout") {
    if (values.target_id) query.set("target", String(values.target_id));
    if (["Class", "Membership"].includes(values.payment_type))
      query.set("kind", values.payment_type);
  }
  const suffix = query.toString();
  return entry[0] + (suffix ? "?" + suffix : "");
}
/** Redirect only to a known protected page on this application. */
export function safeNext(value) {
  if (
    typeof value !== "string" ||
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.includes("\\")
  )
    return screens.overview;
  try {
    const url = new URL(value, "https://pulse.invalid");
    if (
      url.origin !== "https://pulse.invalid" ||
      !resolveRoute(url.pathname).protected
    )
      return screens.overview;
    return url.pathname + url.search;
  } catch {
    return screens.overview;
  }
}
/** Reload edit/detail pages from authorised server data instead of browser-only state. */
export function routeValues(type, query, data, user) {
  const id = query.get("id");
  if (type === "staff-edit") return { values: { id }, missing: !id };
  const collections = {
    plan: "membership_plans",
    class: "class_schedules",
    "class-details": "class_schedules",
    "class-type": "class_types",
    "class-type-details": "class_types",
    "class-type-catalog": "class_types",
    booking: "class_bookings",
    receipt: "payments",
  };
  if (type === "profile") return { values: user || {}, missing: !user };
  if (type === "checkout")
    return {
      values: {
        target_id: query.get("target"),
        payment_type: query.get("kind"),
      },
      missing:
        !query.get("target") ||
        !["Class", "Membership"].includes(query.get("kind")),
    };
  const collection = collections[type];
  if (collection && id) {
    const row = data[collection]?.find((record) => record.id === id);
    if (type === "class-details")
      return { values: row || {}, missing: false };
    return { values: row || {}, missing: !row };
  }
  if (type === "booking" || type === "receipt")
    return { values: {}, missing: true };
  return { values: {}, missing: false };
}
