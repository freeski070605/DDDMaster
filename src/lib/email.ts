import { Resend } from "resend";
import { brandName } from "@/data/seed-content";
import { env, isEmailConfigured } from "@/lib/env";

const notificationEmail = "denise@divinedecor.design";

export async function sendInquiryEmails({
  fullName, email, eventType, eventDate, venue,
}: {
  fullName: string;
  email: string;
  eventType: string;
  eventDate: string;
  venue: string;
}) {
  if (!isEmailConfigured()) {
    throw new Error("Inquiry email delivery is not configured: missing RESEND_API_KEY.");
  }

  const client = new Resend(env.resendApiKey);
  const firstName = fullName.trim().split(/\s+/)[0] || "there";
  const subjectName = fullName.replace(/[\r\n]+/g, " ");
  const subjectEvent = eventType.replace(/[\r\n]+/g, " ");
  const messages = [
    {
      kind: "business notification",
      from: env.resendFrom,
      to: notificationEmail,
      replyTo: email,
      subject: `New inquiry: ${subjectName} | ${subjectEvent}`,
      text: `A new website inquiry has been saved to your CRM.\n\nName: ${fullName}\nEmail: ${email}\nEvent: ${eventType}\nDate: ${eventDate}\nVenue: ${venue}\n\nPlease sign in to your CRM to review the full inquiry.`,
    },
    {
      kind: "client confirmation",
      from: env.resendFrom,
      to: email,
      replyTo: notificationEmail,
      subject: `Thank you for contacting ${brandName}!`,
      text: `Hi ${firstName},\n\nThank you for reaching out to ${brandName}! We have received your inquiry and look forward to learning more about your vision. Our team will be in touch soon to discuss your event and next steps.\n\nWarm regards,\n${brandName}\n${notificationEmail}\nhttps://www.divinedecor.design`,
    },
  ];

  const results = await Promise.allSettled(messages.map(async ({ kind, ...message }) => {
    const { data, error } = await client.emails.send(message);
    if (error || !data?.id) {
      throw new Error(`${kind}: ${error?.name ?? "missing message ID"}${error?.message ? ` — ${error.message}` : ""}`);
    }
    console.info("[inquiry-email] accepted by Resend", { kind, messageId: data.id });
  }));

  const failures = results.flatMap((result, index) =>
    result.status === "rejected" ? [messages[index].kind] : [],
  );
  if (failures.length) {
    results.forEach((result, index) => {
      if (result.status === "rejected") {
        console.error("[inquiry-email] failed", {
          kind: messages[index].kind,
          reason: result.reason instanceof Error ? result.reason.name : "Unknown error",
          providerError: result.reason instanceof Error && result.reason.message.startsWith(messages[index].kind + ":") ? result.reason.message : undefined,
        });
      }
    });
    throw new Error(`Inquiry email delivery failed: ${failures.join(", ")}`);
  }
}
