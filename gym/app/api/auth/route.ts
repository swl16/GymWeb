import { accountServicesConfigured, appOrigin } from "@/lib/server-config";
import { client, failure } from "@/lib/server";
import { ageFromDob, validateRegistration } from "@/lib/validation.mjs";
/** Username conflicts are field errors; account records stay in their ERD tables. */
async function registrationUsernameTaken(username: string) {
  const { data, error } = await client(undefined, true)
    .from("profiles")
    .select("id")
    .eq("username", username.toLowerCase())
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
}
function usernameConflict() {
  const message =
    "This username has already been used. Please choose another one.";
  return Response.json(
    { error: message, errors: { username: message } },
    { status: 409 },
  );
}
export async function POST(request: Request) {
  try {
    if (!accountServicesConfigured())
      return Response.json(
        {
          error:
            "Account services are not connected yet. Please contact the gym administrator.",
        },
        { status: 503 },
      );
    const { action, ...p } = await request.json();
    if (action === "register") {
      p.age = ageFromDob(p.date_of_birth);
      const errors = validateRegistration(p);
      if (Object.keys(errors).length)
        return Response.json(
          { error: "Check your registration fields.", errors },
          { status: 400 },
        );
      // Check all account types before signup, so a trigger failure is not the first feedback.
      if (await registrationUsernameTaken(p.username))
        return usernameConflict();
      const { password, ...profile } = p;
      profile.username = p.username.toLowerCase();
      const { data, error } = await client().auth.signUp({
        email: p.email,
        password,
        options: { data: profile, emailRedirectTo: appOrigin() + "/login" },
      });
      if (error) {
        // A concurrent registration may claim the name after the initial check.
        // Recheck the name instead of mislabelling every database failure as a duplicate.
        if (await registrationUsernameTaken(p.username))
          return usernameConflict();
        throw error;
      }
      return Response.json({
        session: null,
        message: data.session
          ? "Account created. Please sign in with your username and password."
          : "Account created. Check your email to confirm your account, then sign in with your username and password.",
      });
    }
    if (action !== "login") throw new Error("Unknown action.");
    if (!/^[A-Za-z0-9]{3,11}$/.test(p.username || ""))
      throw new Error("Invalid username or password.");
    const { data: profile } = await client(undefined, true)
      .from("profiles")
      .select("id,account_status,role")
      .eq("username", p.username.toLowerCase())
      .maybeSingle();
    // Always perform a password authentication attempt; do not disclose username existence.
    const authRecord = profile
      ? await client(undefined, true).auth.admin.getUserById(profile.id)
      : null;
    const { data, error } = await client().auth.signInWithPassword({
      email: authRecord?.data?.user?.email || "unknown@invalid.example",
      password: p.password || "",
    });
    if (
      error ||
      !profile ||
      profile.account_status !== "Active" ||
      (p.portal === "staff" && profile.role !== "staff")
    )
      throw new Error("Invalid username or password.");
    return Response.json({ session: data.session });
  } catch (e) {
    return failure(e);
  }
}
