// Sends one real test SMS so you can check your provider keys:  npm run sms:test -- 01XXXXXXXXX
import { normalizePhone } from "../server/auth.js";
import { sendSms, smsProvider } from "../server/sms.js";

const phone = normalizePhone(process.argv[2]);
if (!phone) { console.error("Usage: npm run sms:test -- 01XXXXXXXXX"); process.exit(1); }
console.log(`Provider: ${smsProvider()}`);
const r = await sendSms(phone, "Krishi Bondhu: this is a test message. Your SMS setup works.");
console.log(!r.ok ? `Failed: ${r.error}` : smsProvider() === "console" ? "Console provider: nothing was sent. Set SMS_PROVIDER to send a real text." : "Sent. Check the phone.");
if (r.raw) console.log("Provider response:", r.raw);
process.exit(r.ok ? 0 : 2);
