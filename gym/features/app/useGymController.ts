"use client";
import { createSubmitHandler } from "@/features/forms/create-submit-handler";
import { useAppearance } from "@/features/settings/useAppearance";
import { selectWorkspace } from "./workspace-selectors";
/** Application state and orchestration only. UI belongs in feature components. */
import { roomNumber } from "@/lib/domain/schedule-room.mjs";
import { sb } from "@/lib/api/browser-client";
import { requestJson } from "@/lib/api/request";
import { localInput } from "@/lib/domain/format";
import {
  emptyData,
  type GymData,
  type Profile,
  type AttendancePassDetails,
} from "@/lib/domain/models";
import { klNow } from "@/lib/validation.mjs";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  allowedFor,
  formUrl,
  popupTypes,
  resolveRoute,
  routeValues,
  safeNext,
  screens,
} from "@/lib/navigation/routes.mjs";
export default function useGymController() {
  const router = useRouter(),
    pathname = usePathname(),
    query = useSearchParams();
  const pageRoute = resolveRoute(pathname);
  const routeKey = pathname + "?" + query.toString();
  const view = pageRoute.parent || "overview";
  const [authReady, setAuthReady] = useState(false);
  const [preparedRoute, setPreparedRoute] = useState("");
  const [missingRecord, setMissingRecord] = useState(false);
  const pendingPage = useRef<{ url: string; values: any } | null>(null);
  const previousRoute = useRef(routeKey);
  const preparedKey = useRef("");
  const liveSession = useRef<any>(null);
  const savedForm = useRef(false);
  const [data, setData] = useState<GymData>(emptyData()),
    [user, setUser] = useState<Profile | null>(null),
    [session, setSession] = useState<any>(null),
    [mobile, setMobile] = useState(false),
    [modal, setDialog] = useState<any>(null),
    [values, setValues] = useState<any>({}),
    [errors, setErrors] = useState<any>({}),
    [toast, setToast] = useState(""),
    [busy, setBusy] = useState(false),
    [dirtyForm, setDirtyForm] = useState(false),
    [formRevision, setFormRevision] = useState(0),
    [search, setSearch] = useState(""),
    [month, setMonth] = useState(klNow().slice(0, 7)),
    [filter, setFilter] = useState("All classes");
  const { theme, setTheme, accent, setAccent, collapsed, toggleSidebar } =
    useAppearance();
  useEffect(() => {
    let active = true;
    sb.auth
      .getSession()
      .then(async ({ data: { session: current } }) => {
        if (!active) return;
        liveSession.current = current;
        setSession(current);
        if (current) await load(current);
        if (active) setAuthReady(true);
      })
      .catch(() => {
        if (active) setAuthReady(true);
      });
    const {
      data: { subscription },
    } = sb.auth.onAuthStateChange((event, current) => {
      liveSession.current = current;
      setSession(current);
      if (event === "PASSWORD_RECOVERY") router.replace("/reset-password");
      if (!current) {
        setUser(null);
        setData(emptyData());
        setValues({});
        setErrors({});
        setDialog(null);
        pendingPage.current = null;
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  // Restore page state after refresh, and never overwrite a dirty form on data reload.
  useEffect(() => {
    if (previousRoute.current !== routeKey) {
      setDialog(null);
      setErrors({});
      setMobile(false);
      setSearch("");
      previousRoute.current = routeKey;
      preparedKey.current = "";
    }
    if (pageRoute.protected && (!authReady || !user)) return;
    const key = routeKey + ":" + (user?.id || "guest");
    if (preparedKey.current === key) return;
    preparedKey.current = key;
    const restored = routeValues(pageRoute.type, query, data, user);
    const pending = pendingPage.current;
    const nextValues =
      pending?.url === pathname + (query.size ? "?" + query.toString() : "")
        ? { ...restored.values, ...pending.values }
        : restored.values;
    pendingPage.current = null;
    setValues(prepareValues(pageRoute.type, nextValues));
    setMissingRecord(restored.missing);
    setErrors({});
    setPreparedRoute(key);
  }, [routeKey, user, data, authReady]);
  useEffect(() => {
    if (authReady && pageRoute.protected && !user)
      requireSignIn(pathname + (query.size ? "?" + query.toString() : ""));
  }, [routeKey, authReady, user]);
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(""), 6000);
      return () => clearTimeout(t);
    }
  }, [toast]);
  async function load(s: any) {
    const r = await fetch("/api/gym", {
        headers: { Authorization: "Bearer " + s.access_token },
      }),
      d = await r.json();
    if (liveSession.current?.user?.id !== s.user.id) return;
    if (!r.ok) {
      setToast(d.error);
      setUser(null);
      setData(emptyData());
      setValues({});
      return;
    }
    setData(d);
    setUser(d.profiles.find((p: any) => p.id === s.user.id));
    if (new URLSearchParams(window.location.search).has("checkout")) {
      router.replace(screens.payments);
      notify(
        "Returned from secure checkout. Payment status is confirmed by the provider.",
      );
    }
  }
  function notify(s: string) {
    setToast(s);
  }
  function completeFormSave() {
    savedForm.current = true;
    setFormRevision((revision) => revision + 1);
    setDirtyForm(false);
  }
  function prepareValues(type: string, p: any = {}) {
    return type === "class"
      ? {
          status: "Active",
          fee: 0,
          capacity: 16,
          ...p,
          room: roomNumber(p.room_id ?? p.room)?.toString() ?? "",
          ...(p.starts_at
            ? {
                starts_at: localInput(p.starts_at),
                ends_at: localInput(p.ends_at),
              }
            : {}),
        }
      : type === "fitness"
        ? { duration: 0, ...p }
        : p;
  }
  function requireSignIn(next = screens.overview) {
    setErrors({});
    setDialog({ type: "sign-in-required", next: safeNext(next) });
  }
  function open(type: string, p: any = {}) {
    const url = formUrl(type, p);
    const target = url ? resolveRoute(url.split("?")[0]) : null;
    if (
      !user &&
      (target?.protected ||
        (popupTypes.has(type) && type !== "sign-in-required"))
    ) {
      requireSignIn(
        url || screens[view as keyof typeof screens] || screens.overview,
      );
      return;
    }
    if (user && !allowedFor(type, user.role)) {
      notify("You do not have access to this page.");
      return;
    }
    setErrors({});
    if (url) {
      setDialog(null);
      pendingPage.current = { url, values: p };
      const next = p.next || query.get("next");
      const destination =
        ["login", "staff-login", "register"].includes(type) && next
          ? url + "?next=" + encodeURIComponent(safeNext(next))
          : url;
      router.push(destination);
      return;
    }
    if (popupTypes.has(type)) {
      setValues(prepareValues(type, p));
      setDialog({ type });
    }
  }
  // Existing forms share this close handler; pages return to their owning module.
  function setModal(next: any) {
    if (next) {
      if (next.type === "receipt") {
        open("receipt", { id: next.payment.id });
        return;
      }
      setDialog(next);
      return;
    }
    if (savedForm.current) {
      savedForm.current = false;
      setDialog(null);
      setDirtyForm(false);
      if (pageRoute.form)
        router.push(
          pageRoute.parent
            ? screens[pageRoute.parent as keyof typeof screens]
            : "/",
        );
      return;
    }
    if (modal) {
      if (modal.type === "discard-changes") {
        setDialog(null);
        return;
      }
      setDialog(null);
      return;
    }
    if (pageRoute.form && dirtyForm) {
      setDialog({
        type: "discard-changes",
        onDiscard: () =>
          router.push(
            pageRoute.parent
              ? screens[pageRoute.parent as keyof typeof screens]
              : "/",
          ),
      });
      return;
    }
    if (pageRoute.form)
      router.push(
        pageRoute.parent
          ? screens[pageRoute.parent as keyof typeof screens]
          : "/",
      );
  }
  function completeRegistration() {
    setValues({});
    setErrors({});
    setDialog(null);
    const next = query.get("next");
    router.replace(
      next ? "/login?next=" + encodeURIComponent(safeNext(next)) : "/login",
    );
  }
  function completeSignIn() {
    setValues({});
    setErrors({});
    setDialog(null);
    router.replace(safeNext(query.get("next")));
  }
  async function act(
    action: string,
    payload: any,
    message = "Saved successfully.",
  ) {
    if (!user) {
      requireSignIn();
      return false;
    }
    setBusy(true);
    let savedId: any;
    try {
      {
        const {
          data: { session: s },
        } = await sb!.auth.getSession();
        if (!s) throw Error("Please sign in.");
        const endpoint =
          action === "remove_card"
            ? "/api/cards"
            : action === "add_staff"
              ? "/api/admin/staff"
              : action === "add_trainer"
                ? "/api/trainers"
                : "/api/gym";
        const r = await fetch(endpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer " + s.access_token,
          },
          body: JSON.stringify(
            ["remove_card", "add_trainer", "add_staff"].includes(action)
              ? payload
              : { action, payload },
          ),
        });
        const d = await r.json();
        if (!r.ok) throw Object.assign(Error(d.error), { fields: d.errors });
        savedId = d.data?.id;
        if (action === "delete_account") {
          await sb!.auth.signOut();
        } else await load(s);
      }
      notify(message);
      completeFormSave();
      setModal(null);
      return { id: savedId };
    } catch (e: any) {
      setErrors(e.fields || { form: e.message });
      notify(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  async function purchase(action: string, payload: any) {
    if (!user) {
      requireSignIn(screens.classes);
      return;
    }
    open("purchase-review", { action, payload });
  }
  async function hostedCheckout(p: any) {
    if (p.method === "Cash") {
      const result = await act(
        "pay",
        {
          payment_type: p.payment_type,
          target_id: p.target_id,
          method: "Cash",
        },
        "Cash payment submitted. Pay at the front desk for verification.",
      );
      if (!result) throw Error("Unable to submit cash payment.");
      return;
    }
    const {
      data: { session: s },
    } = await sb!.auth.getSession();
    if (!s) throw Error("Please sign in.");
    const assignment = p.mode === "assignment";
    const r = await fetch(assignment ? "/api/payments" : "/api/checkout", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: "Bearer " + s.access_token,
      },
      body: JSON.stringify(p),
    });
    const result = await r.json();
    if (!r.ok)
      throw Object.assign(Error(result.error), { fields: result.errors });
    if (assignment) {
      await load(s);
      notify(result.message);
      setValues({});
      setDialog(null);
      router.push(screens.payments);
      return;
    }
    const url = new URL(result.url);
    if (url.protocol !== "https:" || url.hostname !== "checkout.stripe.com")
      throw Error("Invalid payment provider URL.");
    window.location.assign(result.url);
  }
  const submit = createSubmitHandler({
    modal: pageRoute.form ? { type: pageRoute.type } : modal,
    values,
    user,
    data,
    setErrors,
    setValues,
    setBusy,
    setDirtyForm,
    setSession,
    setModal,
    completeSignIn,
    completeRegistration,
    notify,
    load,
    act,
  });
  function confirm(action: string, p: any, title: string, detail: string) {
    if (!user) {
      requireSignIn();
      return;
    }
    setDialog({ type: "confirm", action, p, title, detail });
    setErrors({});
  }
  const {
    staff,
    trainer,
    ops,
    own,
    nameOf,
    subscriptions,
    bookings,
    logs,
    visits,
    payments,
    activeSub,
    plan,
    upcoming,
    latest,
    checked,
    trainerClasses,
    trainerBookings,
    nav,
    title,
  } = selectWorkspace(data, user);
  function navigate(v: string) {
    const path = screens[v as keyof typeof screens];
    if (!path) return;
    if (v === "overview" && !user) {
      setDialog(null);
      router.push("/");
      return;
    }
    if (!user) {
      requireSignIn(path);
      return;
    }
    if (!allowedFor(v, user.role)) {
      notify("You do not have access to this page.");
      return;
    }
    setDialog(null);
    router.push(path);
  }
  async function exportReport() {
    try {
      if (user?.role !== "staff") throw new Error("Staff access required.");
      const { downloadReportPdf } =
        await import("@/lib/reports/pdf-export.mjs");
      await downloadReportPdf(data, month);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Unable to export PDF.");
    }
  }
  async function getBookingPass(bookingId: string) {
    if (!user) throw Error("Please sign in.");
    return requestJson<{ token: string; redeemed_at: string | null }>(
      "/api/attendance",
      {
        action: "issue",
        booking_id: bookingId,
      },
    );
  }
  async function lookupPass(token: string) {
    return requestJson<AttendancePassDetails>("/api/attendance", {
      action: "lookup",
      token,
    });
  }
  async function refreshAttendance(result: AttendancePassDetails) {
    const session = await sb!.auth.getSession();
    if (session.data.session) await load(session.data.session);
    return result;
  }
  async function redeemPass(token: string, direction = "in") {
    const result = await requestJson<AttendancePassDetails>("/api/attendance", {
      action: "redeem",
      token,
      direction,
    });
    return refreshAttendance(result);
  }
  async function checkoutBooking(bookingId: string) {
    const result = await requestJson<AttendancePassDetails>("/api/attendance", {
      action: "checkout",
      booking_id: bookingId,
    });
    await refreshAttendance(result);
    notify(result.message || "Class check-out recorded.");
    return result;
  }
  return {
    exportReport,
    getBookingPass,
    redeemPass,
    lookupPass,
    checkoutBooking,
    data,
    setData,
    user,
    setUser,
    session,
    view,
    setView: navigate,
    pageRoute,
    authReady,
    routeReady: preparedRoute === routeKey + ":" + (user?.id || "guest"),
    missingRecord,
    requireSignIn,
    theme,
    setTheme,
    accent,
    setAccent,
    mobile,
    setMobile,
    collapsed,
    modal,
    setModal,
    values,
    setValues,
    errors,
    setErrors,
    toast,
    setToast,
    busy,
    setBusy,
    dirtyForm,
    setDirtyForm,
    formRevision,
    completeFormSave,
    search,
    setSearch,
    month,
    setMonth,
    filter,
    setFilter,
    toggleSidebar,
    load,
    notify,
    open,
    act,
    purchase,
    hostedCheckout,
    submit,
    confirm,
    staff,
    trainer,
    ops,
    own,
    nameOf,
    subscriptions,
    bookings,
    logs,
    visits,
    payments,
    activeSub,
    plan,
    upcoming,
    latest,
    checked,
    trainerClasses,
    trainerBookings,
    nav,
    title,
    navigate,
  };
}
