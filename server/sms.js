// SMS sending. Provider is chosen by SMS_PROVIDER:
//   (unset) or "console": nothing is sent; the code is printed in development and shown on screen (demo mode).
//   "bulksmsbd": real texts through BulkSMSBD. Needs BULKSMSBD_API_KEY and BULKSMSBD_SENDER_ID.
// The BulkSMSBD request format below follows its public HTTP API as we understand it, but it has NOT been
// verified against a live account. Run `npm run sms:test -- 01XXXXXXXXX` with your keys to check it.
import { maskPhone } from "./payments.js";
import { TODAY, shift } from "./sql.js";

export const smsProvider = () => (process.env.SMS_PROVIDER || "console").toLowerCase();
export const isRealSms = () => smsProvider() !== "console";

// 88 + the number without its leading 0, e.g. 8801711000001.
const intl = (phone) => `88${phone}`;

async function viaBulkSmsBd(phone, text) {
  const key = process.env.BULKSMSBD_API_KEY;
  const sender = process.env.BULKSMSBD_SENDER_ID;
  if (!key || !sender) return { ok: false, error: "BULKSMSBD_API_KEY and BULKSMSBD_SENDER_ID are not set" };
  const url = process.env.BULKSMSBD_API_URL || "https://bulksmsbd.net/api/smsapi";
  const body = new URLSearchParams({ api_key: key, type: "text", number: intl(phone), senderid: sender, message: text });
  const res = await fetch(url, { method: "POST", body, signal: AbortSignal.timeout(8000) });
  const raw = await res.text();
  let j = null;
  try { j = JSON.parse(raw); } catch { /* keep raw */ }
  // 202 means "SMS submitted"; other codes are errors (invalid number, no balance, sender not approved ...).
  if (res.ok && Number(j?.response_code) === 202) return { ok: true, raw };
  return { ok: false, error: `BulkSMSBD refused the message (${j?.response_code ?? res.status})`, raw };
}

// Never throws: returns { ok, provider, error?, raw? }.
export async function sendSms(phone, text) {
  const provider = smsProvider();
  try {
    if (provider === "console") {
      if (process.env.NODE_ENV !== "production") console.log(`[sms:console] to ${phone}: ${text}`);
      else console.log(`[sms:console] not sent to ${maskPhone(phone)} (no SMS provider configured)`);
      return { ok: true, provider };
    }
    if (provider === "bulksmsbd") return { provider, ...(await viaBulkSmsBd(phone, text)) };
    return { ok: false, provider, error: `Unknown SMS_PROVIDER "${provider}"` };
  } catch (e) {
    return { ok: false, provider, error: `SMS service not reachable (${e.name})` };
  }
}

export const otpText = (code) => `Krishi Bondhu: your login code is ${code}. It works for 5 minutes. Do not share it with anyone.`;

// Cost and abuse limits. They only apply to real providers, since the console provider costs nothing.
export const SMS_LIMITS = {
  cooldownSeconds: 60,
  perPhone: { max: 3, minutes: 10 },
  perIp: { max: 10, minutes: 60 },
  perDay: () => Number(process.env.SMS_DAILY_LIMIT) || 500,
};

// Returns null if allowed, else { error, retryAfterSeconds }.
export async function smsBlocked(db, phone, ip) {
  const last = await db.get(`SELECT FLOOR(EXTRACT(EPOCH FROM ((now() at time zone 'utc') - created_at::timestamp)))::int AS age FROM sms_log WHERE phone = ? ORDER BY id DESC LIMIT 1`, phone);
  if (last && last.age < SMS_LIMITS.cooldownSeconds) return { error: "Please wait a minute before asking for another code", retryAfterSeconds: SMS_LIMITS.cooldownSeconds - last.age };
  const count = async (where, arg, minutes) => (await db.get(`SELECT COUNT(*) AS n FROM sms_log WHERE ${where} AND created_at >= ${shift()}`, arg, `-${minutes} minutes`)).n;
  if (await count("phone = ?", phone, SMS_LIMITS.perPhone.minutes) >= SMS_LIMITS.perPhone.max) return { error: "Too many codes requested for this number. Try again later.", retryAfterSeconds: SMS_LIMITS.perPhone.minutes * 60 };
  if (ip && await count("ip = ?", ip, SMS_LIMITS.perIp.minutes) >= SMS_LIMITS.perIp.max) return { error: "Too many requests from this network. Try again later.", retryAfterSeconds: SMS_LIMITS.perIp.minutes * 60 };
  const today = (await db.get(`SELECT COUNT(*) AS n FROM sms_log WHERE created_at >= ${TODAY}`)).n;
  if (today >= SMS_LIMITS.perDay()) return { error: "SMS limit reached for today. Please try again tomorrow.", retryAfterSeconds: 3600 };
  return null;
}
