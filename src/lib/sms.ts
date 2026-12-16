import "server-only";

/**
 * SMS sending is behind this small interface so we can switch providers
 * (local AZ aggregator, Azercell Bulk SMS, sms.to, Twilio…) with one env var.
 */
export interface SmsProvider {
  send(to: string, text: string): Promise<void>;
}

const consoleProvider: SmsProvider = {
  async send(to, text) {
    console.log(`[sms:console] to=${to} text=${JSON.stringify(text)}`);
  },
};

/**
 * Generic HTTP provider for testing a real gateway before writing a dedicated
 * adapter. POSTs JSON { to, text } to SMS_HTTP_URL with SMS_HTTP_TOKEN as bearer.
 */
const httpProvider: SmsProvider = {
  async send(to, text) {
    const url = process.env.SMS_HTTP_URL;
    if (!url) throw new Error("SMS_HTTP_URL is not set");
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${process.env.SMS_HTTP_TOKEN ?? ""}` },
      body: JSON.stringify({ to, text, sender: process.env.SMS_SENDER ?? "Qaychi" }),
    });
    if (!res.ok) throw new Error(`SMS gateway responded ${res.status}`);
  },
};

export function getSmsProvider(): SmsProvider {
  switch (process.env.SMS_PROVIDER) {
    case "http":
      return httpProvider;
    case "console":
    case undefined:
    case "":
      return consoleProvider;
    default:
      throw new Error(`Unknown SMS_PROVIDER: ${process.env.SMS_PROVIDER}`);
  }
}
