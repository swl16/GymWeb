/** Card validation shared by the payment form; real-provider details stay external. */
export function validateCard(values, now = new Date()) {
  const errors = {};
  const holder = String(values.holder || "").trim();
  if (!holder) errors.holder = "Enter the cardholder name.";
  else if (
    holder.length < 2 ||
    holder.length > 100 ||
    !/^[\p{L}][\p{L} .’'\-]*$/u.test(holder)
  )
    errors.holder =
      "Invalid Cardholder Name";
  const number = String(values.number || "").replace(/\s/g, "");
  if (!/^\d{16}$/.test(number)) errors.number = "Enter a 16-digit card number.";

  const expiry = String(values.expiry || "");
  const match = /^(0[1-9]|1[0-2])\/(\d{2})$/.exec(expiry);
  if (!match) errors.expiry = "Enter a valid expiry date in MM/YY format.";
  else {
    const year = 2000 + Number(match[2]),
      month = Number(match[1]);
    if (
      year < now.getFullYear() ||
      (year === now.getFullYear() && month < now.getMonth() + 1)
    )
      errors.expiry = "The card expiry date cannot be in the past.";
  }
  if (!/^\d{3}$/.test(String(values.cvv || "")))
    errors.cvv = "Enter a 3-digit CVV.";
  return errors;
}
export function validateWallet(values) {
  const errors = {};
  if (!/^01\d{8,9}$/.test(String(values.phone || "")))
    errors.phone =
      "Enter a Malaysian mobile number starting with 01 (10–11 digits).";
  if (!/^\d{6}$/.test(String(values.pin || "")))
    errors.pin = "Enter a 6-digit wallet PIN.";
  return errors;
}
/** Deliberate allowlist: no full card number, CVV or wallet PIN leaves the form. */
export function cardMetadata(values) {
  const [month, year] = values.expiry.split("/");
  const number = values.number.replace(/\s/g, "");
  return {
    holder: values.holder.trim(),
    last4: number.slice(-4),
    exp_month: Number(month),
    exp_year: 2000 + Number(year),
    brand: number.startsWith("4")
      ? "Visa"
      : number.startsWith("5")
        ? "Mastercard"
        : "Card",
  };
}
export function validateCardMetadata(value, now = new Date()) {
  if (!value || typeof value !== "object") return false;
  const { holder, last4, exp_month, exp_year, brand } = value;
  return (
    typeof holder === "string" &&
    holder.trim().length >= 2 &&
    holder.length <= 100 &&
    /^[\p{L}][\p{L} .’'\-]*$/u.test(holder) &&
    /^\d{4}$/.test(last4 || "") &&
    Number.isInteger(exp_month) &&
    exp_month >= 1 &&
    exp_month <= 12 &&
    Number.isInteger(exp_year) &&
    exp_year <= 2099 &&
    (exp_year > now.getFullYear() ||
      (exp_year === now.getFullYear() && exp_month >= now.getMonth() + 1)) &&
    ["Visa", "Mastercard", "Card"].includes(brand)
  );
}
