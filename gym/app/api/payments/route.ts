import { randomUUID } from "node:crypto";
import { authenticated, client, failure } from "@/lib/server";
import { paymentMode } from "@/lib/payments/mode";
import { validateCardMetadata } from "@/lib/domain/payment-validation.mjs";
export const runtime = "nodejs";
/** ASSIGNMENT ONLY: authenticated simulation, no provider, no secret payment fields. */
export async function POST(request: Request) {
  if (paymentMode() !== "assignment")
    return Response.json(
      { error: "Assignment payments are disabled." },
      { status: 403 },
    );
  try {
    const { db, user, profile } = await authenticated(request);
    if (profile.role !== "member")
      return Response.json(
        { error: "Member access required." },
        { status: 403 },
      );
    const p = await request.json();
    if (
      !p ||
      typeof p !== "object" ||
      !["add_card", "pay"].includes(p.action) ||
      !["Card", "E-wallet"].includes(p.method)
    )
      throw Error("Choose a supported assignment payment action and method.");
    if (
      ["cvv", "pin", "number", "card_number"].some(
        (key) => key in p || key in (p.card || {}),
      )
    )
      throw Error("Do not send full card numbers, CVV or wallet PIN.");
    if (p.action === "add_card" && p.method !== "Card")
      throw Error("Choose a card to save.");
    if (p.method === "Card" && !validateCardMetadata(p.card))
      return Response.json(
        {
          error: "Check the card details.",
          errors: {
            holder: "Enter a valid cardholder name and unexpired card details.",
          },
        },
        { status: 400 },
      );
    if (p.method === "E-wallet" && !/^01\d{8,9}$/.test(p.wallet_phone || ""))
      return Response.json(
        {
          error: "Check your wallet phone number.",
          errors: {
            phone:
              "Enter a Malaysian mobile number starting with 01 (10–11 digits).",
          },
        },
        { status: 400 },
      );
    const admin = client(undefined, true);
    async function saveCard() {
      const { holder, last4, exp_month, exp_year, brand } = p.card;
      const { error } = await admin.from("saved_cards").insert({
        user_id: user.id,
        holder,
        last4,
        exp_month,
        exp_year,
        brand,
        provider_method_id: "assignment_" + randomUUID(),
      });
      if (error) throw error;
    }
    if (p.action === "add_card") {
      await saveCard();
      return Response.json({
        message: "Card details saved. No real transaction was processed.",
      });
    }
    if (
      !["Membership", "Class"].includes(p.payment_type) ||
      typeof p.target_id !== "string" ||
      !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
        p.target_id,
      )
    )
      throw Error("Select your membership or class invoice.");
    const { data: payment, error: beginError } = await db.rpc(
      "begin_online_payment",
      { kind: p.payment_type, target_id: p.target_id },
    );
    if (beginError) throw beginError;
    const sessionId = "assignment_" + payment.id;
    if (
      payment.provider_session_id &&
      payment.provider_session_id !== sessionId
    )
      throw Error("This invoice is linked to another payment session.");
    if (!payment.provider_session_id) {
      const { error } = await admin
        .from("payments")
        .update({ provider_session_id: sessionId, method: p.method })
        .eq("id", payment.id)
        .eq("user_id", user.id)
        .is("provider_session_id", null);
      if (error) throw error;
    } else if (payment.method !== p.method)
      throw Error(
        "Resume this assignment invoice with its original payment method.",
      );
    // Read back the claimed method after the conditional update, including concurrent submissions.
    const { data: claimed, error: claimError } = await admin
      .from("payments")
      .select("method,provider_session_id")
      .eq("id", payment.id)
      .eq("user_id", user.id)
      .single();
    if (claimError) throw claimError;
    if (
      claimed.provider_session_id !== sessionId ||
      claimed.method !== p.method
    )
      throw Error(
        "This assignment invoice is already being paid with another method.",
      );
    const { error: settleError } = await admin.rpc("settle_online_payment", {
      payment_id: payment.id,
      event_key: "assignment_verified_" + payment.id,
      session_id: sessionId,
      paid_amount: Number(payment.amount),
      paid_currency: "myr",
      paid: true,
    });
    if (settleError) throw settleError;
    // Card saving is optional; a saved-card failure must not report a verified payment as failed.
    let message = "Payment recorded. No real transaction was processed.";
    if (p.method === "Card" && p.save_card === true) {
      try {
        await saveCard();
      } catch {
        message += " The card could not be saved; add it again from Payments.";
      }
    }
    return Response.json({ message, payment_id: payment.id });
  } catch (error) {
    return failure(error);
  }
}
