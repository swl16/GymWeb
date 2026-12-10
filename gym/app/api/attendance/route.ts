import { authenticated, failure } from "@/lib/server";
import { parsePass } from "@/lib/domain/attendance.mjs";
/** Owners issue QR passes. Staff inspect real booking details and explicitly record attendance. */
export async function POST(request: Request) {
  try {
    const { db, profile } = await authenticated(request);
    const p = await request.json();
    if (p.action === "issue") {
      const { data, error } = await db.rpc("issue_booking_pass", {
        booking: p.booking_id,
      });
      if (error) throw error;
      return Response.json(data);
    }
    if (profile.role !== "staff")
      return Response.json(
        { error: "Staff access required to scan or assist attendance." },
        { status: 403 },
      );
    if (!["lookup", "redeem", "checkout"].includes(p.action))
      throw Error("Unknown attendance action.");
    let booking = p.booking_id;
    if (p.action !== "checkout") {
      const token = parsePass(String(p.token || ""));
      const { data, error } = await db.rpc("inspect_booking_pass", {
        pass_token: token,
      });
      if (error) throw error;
      if (p.action === "lookup") return Response.json(data);
      booking = data.booking_id;
    }
    if (
      typeof booking !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
        booking,
      )
    )
      throw Error("Select a valid class booking.");
    const direction = p.action === "checkout" ? "out" : p.direction || "in";
    if (!["in", "out"].includes(direction))
      throw Error("Choose check in or check out.");
    const { data, error } = await db.rpc("staff_booking_attendance", {
      booking,
      direction,
    });
    if (error) throw error;
    return Response.json(data);
  } catch (error) {
    return failure(error);
  }
}
