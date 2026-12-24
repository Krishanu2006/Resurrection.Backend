import { randomUUID } from "node:crypto";
import { env } from "../../config/env.js";

const eventNames = {
  hk: "HackBox",
  dd: "Deep Space Debug",
  mp: "Mayday Protocol"
};

const escapeHtml = (value) =>
  String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[character]);

export const createTeamRegistrationEmail = (team, recipient) => {
  const eventName = eventNames[team.event];
  const individual = team.event === "mp";
  const subject = individual ? "Your Mayday Protocol registration is confirmed" : `Welcome to Resurrection 2027, ${team.name}!`;
  const confirmation = individual
    ? "Your individual Mayday Protocol entry is officially registered."
    : "Your team is officially registered for Resurrection 2027.";
  const entryLabel = individual ? "Registration ID" : "Team ID";
  const keepText = individual
    ? "Keep your registration ID handy. We look forward to seeing you at the event!"
    : "Keep your team ID handy. We look forward to seeing you at the event!";
  const text = [
    `Hi ${recipient.name},`,
    "",
    `Welcome aboard! ${confirmation}`,
    "",
    ...(individual ? [] : [`Team: ${team.name}`]),
    `${entryLabel}: ${team.id}`,
    `Event: ${eventName}`,
    "",
    keepText,
    "The Resurrection 2027 Team"
  ].join("\n");
  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;background:#080b12;color:#e8edf5;font-family:Arial,sans-serif">
    <main style="max-width:600px;margin:32px auto;padding:32px;border:1px solid #263244;border-radius:16px;background:#101722">
      <p style="color:#65e6c1;font-size:12px;letter-spacing:3px;text-transform:uppercase">Resurrection 2027</p>
      <h1 style="font-size:28px;margin:24px 0 12px">Welcome aboard, ${escapeHtml(recipient.name)}!</h1>
      <p style="color:#c3ccda;line-height:1.6">${escapeHtml(confirmation)} We’re excited to have you join us.</p>
      <section style="margin:24px 0;padding:20px;border-radius:12px;background:#080b12">
        ${individual ? "" : `<p style="margin:0 0 10px"><strong>Team:</strong> ${escapeHtml(team.name)}</p>`}
        <p style="margin:0 0 10px"><strong>${entryLabel}:</strong> #${team.id}</p>
        <p style="margin:0"><strong>Event:</strong> ${escapeHtml(eventName)}</p>
      </section>
      <p style="color:#c3ccda;line-height:1.6">${escapeHtml(keepText)}</p>
      <p style="margin-top:28px;color:#65e6c1">The Resurrection 2027 Team</p>
    </main>
  </body>
</html>`;

  return { subject, text, html };
};

export const assertRegistrationEmailConfigured = () => {
  if (!env.resendApiKey || !env.resendFromEmail) {
    const error = new Error(
      "Registration emails are not configured. Set RESEND_API_KEY and RESEND_FROM_EMAIL in the backend environment."
    );
    error.code = "EMAIL_NOT_CONFIGURED";
    throw error;
  }
};

export const sendTeamRegistrationEmails = async (team, recipients) => {
  assertRegistrationEmailConfigured();

  const emails = recipients.map((recipient) => {
    const content = createTeamRegistrationEmail(team, recipient);
    return {
      from: env.resendFromEmail,
      to: [recipient.email],
      ...content
    };
  });

  let response;
  try {
    response = await fetch("https://api.resend.com/emails/batch", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${env.resendApiKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `team-registration-${team.id}-${randomUUID()}`
      },
      body: JSON.stringify(emails)
    });
  } catch (error) {
    console.error("Team registration email request failed:", {
      teamId: team.id,
      message: error.message
    });
    return { total: emails.length, sent: 0, failed: emails.length };
  }

  if (!response.ok) {
    console.error("Resend rejected team registration emails:", {
      teamId: team.id,
      status: response.status
    });
    return { total: emails.length, sent: 0, failed: emails.length };
  }

  let result;
  try {
    result = await response.json();
  } catch (error) {
    console.error("Resend returned an unreadable response:", {
      teamId: team.id,
      status: response.status,
      message: error.message
    });
    return { total: emails.length, sent: 0, failed: emails.length };
  }

  const sent = Array.isArray(result.data)
    ? Math.min(result.data.length, emails.length)
    : 0;

  return { total: emails.length, sent, failed: emails.length - sent };
};
