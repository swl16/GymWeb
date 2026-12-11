import { isGymAdmin } from "@/lib/admin/access.mjs";
import { DUPLICATE_PLAN_NAME, validateMembershipPlan } from "@/lib/domain/membership-plan-validation.mjs";
import { validateWeeklyTarget } from "@/lib/domain/fitness.mjs";
import { validateMeasurements } from "@/lib/validation.mjs";
import {
  validateFitness,
  validateSchedule,
} from "@/lib/domain/form-validation.mjs";
import { authenticated, client, failure } from "@/lib/server";
import { stripeClient } from "@/lib/stripe-server";
import { validateTrainer } from "@/lib/domain/trainer-validation.mjs";
import { validateStaffUpdate } from "@/lib/admin/staff-validation.mjs";
export async function GET(request: Request) {
  try {
    const { db, user } = await authenticated(request);
    const refreshed = await db.rpc("refresh_membership_dictionary");
    if (refreshed.error) throw refreshed.error;
    const tables = [
      "profiles",
      "class_types",
      "membership_plans",
      "user_subscriptions",
      "class_schedules",
      "class_bookings",
      "gym_attendance",
      "trainer_attendance",
      "payments",
      "fitness_logs",
      "saved_cards",
      "trainers",
      "staff",
      "deleted_member_accounts",
    ];
    const results = await Promise.all(
      tables.map((t) => db.from(t).select("*")),
    );
    const out: any = {};
    results.forEach((r, i) => {
      if (r.error) throw r.error;
      out[tables[i]] = r.data;
    });
    const popularity = await db.rpc("membership_plan_popularity");
    if (popularity.error) throw popularity.error;
    const buyers = new Map<string, number>(
      (popularity.data || []).map((row: { plan_id: string; buyer_count: number }) =>
        [row.plan_id, Number(row.buyer_count)] as [string, number],
      ),
    );
    out.membership_plans = out.membership_plans.map((plan: any) => ({
      ...plan,
      buyer_count: buyers.get(plan.id) || 0,
    }));
    const availability = await db.rpc("class_availability");
    if (availability.error) throw availability.error;
    out.class_availability = availability.data;
    const roster = await db.rpc("class_roster");
    if (roster.error) throw roster.error;
    out.class_roster = roster.data;
    out.is_admin = isGymAdmin(
      user,
      out.profiles.find((p: any) => p.id === user.id),
    );
    return Response.json(out);
  } catch (e) {
    return failure(e);
  }
}
export async function POST(request: Request) {
  try {
    const { db, user, profile } = await authenticated(request);
    const { action, payload } = await request.json();
    if (action === "save_plan") {
      if (profile.role !== "staff")
        return Response.json({ error: "Staff access required." }, { status: 403 });
      const plans = await db.from("membership_plans").select("id,name");
      if (plans.error) throw plans.error;
      const errors = validateMembershipPlan(payload || {}, plans.data || []);
      if (Object.keys(errors).length)
        return Response.json({ error: "Check the plan name.", errors }, { status: 400 });
    }
    if (action === "trainer_attendance") {
      if (profile.role !== "trainer")
        return Response.json(
          { error: "Trainer access required." },
          { status: 403 },
        );
      if (
        !payload ||
        !["in", "out"].includes(payload.direction) ||
        typeof payload.schedule_id !== "string" ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          payload.schedule_id,
        )
      )
        throw Error("Select your class and a valid check-in/check-out action.");
      const { data, error } = await db.rpc("record_trainer_attendance", {
        schedule: payload.schedule_id,
        direction: payload.direction,
      });
      if (error) throw error;
      return Response.json({ data, message: "Trainer attendance recorded." });
    }
    if (action === "update_profile" && profile.role !== "member") {
      const contact = {
        ...profile,
        ...payload,
        username: profile.username,
        gender: profile.gender,
      };
      const errors =
        profile.role === "staff"
          ? validateStaffUpdate(contact)
          : validateTrainer(contact);
      if (Object.keys(errors).length)
        return Response.json(
          { error: "Check your profile details.", errors },
          { status: 400 },
        );
      const { error } = await client(undefined, true).auth.admin.updateUserById(
        user.id,
        {
          email: contact.email.trim(),
          email_confirm: true,
          user_metadata: {
            ...user.user_metadata,
            username: profile.username,
            name: contact.name.trim(),
            gender: profile.gender,
            phone: contact.phone,
          },
        },
      );
      if (error) throw error;
      return Response.json({ message: "Profile updated." });
    }
    if (action === "delete_account") {
      const { data: profile } = await db
        .from("profiles")
        .select("role")
        .eq("id", user.id)
        .single();
      if (profile?.role !== "member" || payload?.confirm !== true)
        throw new Error("Member confirmation required.");
      const admin = client(undefined, true);
      const { data: mapping, error: lookupError } = await admin
        .from("payment_customers")
        .select("provider_customer_id")
        .eq("user_id", user.id)
        .maybeSingle();
      if (lookupError) throw lookupError;
      if (mapping) {
        try {
          await stripeClient().customers.del(mapping.provider_customer_id);
        } catch (e: any) {
          if (e.code !== "resource_missing") throw e;
        }
      }
      const { error } = await admin.auth.admin.deleteUser(user.id);
      if (error) throw error;
      return Response.json({ message: "Account deleted." });
    }
    if (action === "set_measurements" || action === "set_weekly_target") {
      const errors =
        action === "set_weekly_target"
          ? validateWeeklyTarget(payload || {})
          : validateMeasurements(payload || {});
      if (action === "set_measurements") {
        if (!payload?.weight) errors.weight = "Enter your current weight.";
        if (!payload?.height) errors.height = "Enter your current height.";
      }
      if (Object.keys(errors).length)
        return Response.json(
          { error: "Please correct the highlighted fields.", errors },
          { status: 400 },
        );
    }
    if (action === "save_class" || action === "save_fitness") {
      let errors;
      if (action === "save_class") {
        const permission = await db.rpc("is_staff");
        if (!permission.data) throw Error("Staff access required.");
        const names = [
          "class_types",
          "trainers",
          "class_schedules",
          "class_bookings",
        ];
        const rows = await Promise.all(
          names.map((name) => db.from(name).select("*")),
        );
        const snapshot: Record<string, any> = {};
        rows.forEach((r, i) => {
          if (r.error) throw r.error;
          snapshot[names[i]] = r.data;
        });
        errors = validateSchedule(payload, snapshot);
      } else errors = validateFitness(payload);
      if (Object.keys(errors).length)
        return Response.json(
          { error: "Please correct the highlighted fields.", errors },
          { status: 400 },
        );
    }
    const { data, error } = await db.rpc("gym_action", {
      action,
      payload: payload || {},
    });
    if (error) {
      if (action === "save_plan" && error.code === "23505")
        return Response.json(
          { error: DUPLICATE_PLAN_NAME, errors: { name: DUPLICATE_PLAN_NAME } },
          { status: 409 },
        );
      throw error;
    }
    return Response.json({ data, message: "Saved successfully." });
  } catch (e) {
    return failure(e);
  }
}
