const nodemailer = require("nodemailer");
const env = require("../config/env");

const escapeHtml = (unsafe) =>
  String(unsafe ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const isSmtpConfigured = () => {
  if (!env.EMAIL_USER || !env.EMAIL_PASS) return false;
  if (
    env.EMAIL_USER.includes("your_email") ||
    env.EMAIL_PASS.includes("your_gmail_app_password")
  ) {
    return false;
  }
  return true;
};

let transporter = null;

const getTransporter = () => {
  if (transporter) return transporter;

  if (env.EMAIL_HOST) {
    transporter = nodemailer.createTransport({
      host: env.EMAIL_HOST,
      port: env.EMAIL_PORT || 587,
      secure: (env.EMAIL_PORT || 587) === 465,
      auth: {
        user: env.EMAIL_USER,
        pass: env.EMAIL_PASS,
      },
    });
  } else {
    transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: env.EMAIL_USER,
        pass: env.EMAIL_PASS,
      },
    });
  }

  return transporter;
};

const renderBaseTemplate = ({ title, greeting, bodyHtml, footerNote }) => `
<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
    <table width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px;">
      <tr>
        <td align="center">
          <table width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background:#ffffff;border:1px solid #e2e8f0;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:24px 28px;background:#0f172a;color:#ffffff;">
                <span style="font-size:20px;font-weight:700;letter-spacing:-0.02em;">EventHub</span>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <h1 style="margin:0 0 12px;font-size:20px;font-weight:700;color:#0f172a;">${escapeHtml(title)}</h1>
                <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">${escapeHtml(greeting)}</p>
                ${bodyHtml}
                <p style="margin:24px 0 0;font-size:13px;line-height:1.5;color:#64748b;">${escapeHtml(footerNote)}</p>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>
`;

const sendMail = async ({ to, subject, html, text, attachments = [], devPreviewMeta = {} }) => {
  if (!isSmtpConfigured()) {
    if (env.NODE_ENV !== "production") {
      console.log("\n================ [EventHub Dev Email Preview] ================");
      console.log(`To:      ${to}`);
      console.log(`Subject: ${subject}`);
      if (devPreviewMeta.otp) {
        console.log(`OTP:     ${devPreviewMeta.otp} (expires in 5 minutes)`);
      }
      console.log("==============================================================\n");
      return { simulated: true };
    }
    throw new Error("Email transport is not configured in production environment.");
  }

  const mailTransporter = getTransporter();
  return mailTransporter.sendMail({
    from: `"EventHub" <${env.EMAIL_USER}>`,
    to,
    subject,
    text,
    html,
    ...(attachments.length > 0 ? { attachments } : {}),
  });
};

const sendVerificationOtpEmail = async ({ to, name, otp }) => {
  const safeOtp = escapeHtml(otp);
  const html = renderBaseTemplate({
    title: "Verify your EventHub account",
    greeting: `Hi ${name},`,
    bodyHtml: `
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">
        Use the 6-digit verification code below to activate your EventHub account. This code expires in <strong>5 minutes</strong>.
      </p>
      <div style="margin:24px 0;padding:18px;background:#f1f5f9;border-radius:12px;text-align:center;">
        <span style="font-size:32px;font-weight:700;letter-spacing:0.35em;color:#4f46e5;">${safeOtp}</span>
      </div>
    `,
    footerNote: "If you did not create an EventHub account, you can safely ignore this email.",
  });

  return sendMail({
    to,
    subject: "EventHub — Verify your email address",
    text: `Hi ${name}, your EventHub verification code is ${otp}. It expires in 5 minutes.`,
    html,
    devPreviewMeta: { otp },
  });
};

const sendPasswordResetOtpEmail = async ({ to, name, otp }) => {
  const safeOtp = escapeHtml(otp);
  const html = renderBaseTemplate({
    title: "Reset your EventHub password",
    greeting: `Hi ${name},`,
    bodyHtml: `
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">
        We received a request to reset your password. Enter the 6-digit code below within <strong>5 minutes</strong> to choose a new password.
      </p>
      <div style="margin:24px 0;padding:18px;background:#f1f5f9;border-radius:12px;text-align:center;">
        <span style="font-size:32px;font-weight:700;letter-spacing:0.35em;color:#4f46e5;">${safeOtp}</span>
      </div>
    `,
    footerNote: "If you did not request a password reset, you can safely ignore this email.",
  });

  return sendMail({
    to,
    subject: "EventHub — Password reset code",
    text: `Hi ${name}, your EventHub password reset code is ${otp}. It expires in 5 minutes.`,
    html,
    devPreviewMeta: { otp },
  });
};

const sendOrganizerApprovedEmail = async ({ to, name, orgName }) => {
  const safeOrgName = escapeHtml(orgName);
  const studioUrl = escapeHtml(`${env.CLIENT_URL.replace(/\/$/, "")}/organizer`);

  const html = renderBaseTemplate({
    title: "Your organizer application was approved!",
    greeting: `Hi ${name},`,
    bodyHtml: `
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">
        Great news! Your application to host events on EventHub under <strong>${safeOrgName}</strong> has been approved.
      </p>
      <p style="margin:0 0 20px;font-size:15px;line-height:1.6;color:#334155;">
        You now have full access to the Organizer Studio where you can customize your public profile, publish multi-tier events, and manage attendee check-ins.
      </p>
      <div style="margin:24px 0;text-align:center;">
        <a href="${studioUrl}" style="display:inline-block;padding:12px 24px;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;border-radius:10px;font-size:14px;">
          Open Organizer Studio
        </a>
      </div>
    `,
    footerNote: "If you are already signed in, refresh your browser to activate Organizer Studio.",
  });

  return sendMail({
    to,
    subject: `EventHub — ${orgName} is now an approved organizer!`,
    text: `Hi ${name}, your EventHub organizer application for ${orgName} has been approved! Visit ${env.CLIENT_URL}/organizer to get started.`,
    html,
  });
};

const sendOrganizerRejectedEmail = async ({ to, name, orgName, rejectionReason }) => {
  const safeOrgName = escapeHtml(orgName);
  const safeReason = escapeHtml(rejectionReason);
  const reapplyUrl = escapeHtml(`${env.CLIENT_URL.replace(/\/$/, "")}/become-organizer`);

  const reasonBlock = safeReason
    ? `
      <div style="margin:18px 0;padding:14px 16px;background:#fff1f2;border:1px solid #fecdd3;border-radius:10px;">
        <p style="margin:0 0 4px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#be123c;">Reviewer Note</p>
        <p style="margin:0;font-size:14px;line-height:1.5;color:#881337;">${safeReason}</p>
      </div>
    `
    : "";

  const html = renderBaseTemplate({
    title: "Update on your organizer application",
    greeting: `Hi ${name},`,
    bodyHtml: `
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">
        Thank you for applying to become an EventHub organizer under <strong>${safeOrgName}</strong>. After review, we were unable to approve your application at this time.
      </p>
      ${reasonBlock}
      <p style="margin:16px 0 20px;font-size:15px;line-height:1.6;color:#334155;">
        You can update your organization details and resubmit your application whenever you are ready.
      </p>
      <div style="margin:24px 0;text-align:center;">
        <a href="${reapplyUrl}" style="display:inline-block;padding:12px 24px;background:#0f172a;color:#ffffff;text-decoration:none;font-weight:600;border-radius:10px;font-size:14px;">
          Review &amp; Reapply
        </a>
      </div>
    `,
    footerNote: "Your attendee account remains active and unaffected.",
  });

  return sendMail({
    to,
    subject: "EventHub — Update on your organizer application",
    text: `Hi ${name}, your organizer application for ${orgName} was not approved.${
      rejectionReason ? ` Reason: ${rejectionReason}` : ""
    } You can update your details and reapply at ${env.CLIENT_URL}/become-organizer.`,
    html,
  });
};

const sendEventModeratedEmail = async ({ to, name, eventTitle, status, reason }) => {
  const safeTitle = escapeHtml(eventTitle);
  const safeStatus = escapeHtml(status === "cancelled" ? "cancelled" : "unpublished (moved to draft)");
  const safeReason = escapeHtml(reason);
  const eventsUrl = escapeHtml(`${env.CLIENT_URL.replace(/\/$/, "")}/organizer/events`);

  const reasonBlock = safeReason
    ? `
      <div style="margin:18px 0;padding:14px 16px;background:#fff7ed;border:1px solid #fed7aa;border-radius:10px;">
        <p style="margin:0 0 4px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.04em;color:#c2410c;">Moderation Note</p>
        <p style="margin:0;font-size:14px;line-height:1.5;color:#7c2d12;">${safeReason}</p>
      </div>
    `
    : "";

  const html = renderBaseTemplate({
    title: "Your event listing was moderated",
    greeting: `Hi ${name},`,
    bodyHtml: `
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">
        An EventHub administrator has updated the status of your event <strong>${safeTitle}</strong> to <strong>${safeStatus}</strong>.
      </p>
      ${reasonBlock}
      <div style="margin:24px 0;text-align:center;">
        <a href="${eventsUrl}" style="display:inline-block;padding:12px 24px;background:#0f172a;color:#ffffff;text-decoration:none;font-weight:600;border-radius:10px;font-size:14px;">
          View My Events
        </a>
      </div>
    `,
    footerNote: "Review your listing details in Organizer Studio before republishing.",
  });

  return sendMail({
    to,
    subject: `EventHub — Moderation update for "${eventTitle}"`,
    text: `Hi ${name}, an EventHub admin set "${eventTitle}" to ${status}.${
      reason ? ` Note: ${reason}` : ""
    }`,
    html,
  });
};

const sendOrderConfirmationEmail = async ({
  to,
  name,
  eventTitle,
  eventDate,
  tierName,
  quantity,
  totalAmount,
  ticketCodes = [],
  qrAttachments = [],
}) => {
  const safeTitle = escapeHtml(eventTitle);
  const safeTier = escapeHtml(tierName);
  const safeDate = escapeHtml(
    eventDate ? new Date(eventDate).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : ""
  );
  const amountLabel = totalAmount === 0 ? "Free" : `₹${Number(totalAmount).toLocaleString("en-IN")}`;
  const ticketsUrl = escapeHtml(`${env.CLIENT_URL.replace(/\/$/, "")}/my-tickets`);

  const qrBlock =
    qrAttachments.length > 0
      ? qrAttachments
          .map(
            (att) => `
        <div style="margin:14px 0;padding:16px;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;text-align:center;">
          <img src="cid:${escapeHtml(att.cid)}" alt="QR Pass ${escapeHtml(
              att.ticketCode
            )}" width="180" height="180" style="display:block;margin:0 auto 10px;" />
          <p style="margin:0;font-family:monospace;font-size:15px;font-weight:700;color:#4f46e5;">${escapeHtml(
            att.ticketCode
          )}</p>
        </div>`
          )
          .join("")
      : ticketCodes
          .map(
            (code) =>
              `<li style="margin:6px 0;font-family:monospace;font-size:15px;font-weight:700;color:#4f46e5;">${escapeHtml(
                code
              )}</li>`
          )
          .join("");

  const ticketsSection =
    qrAttachments.length > 0
      ? `<div style="margin:18px 0;padding:16px;background:#eef2ff;border-radius:12px;">
          <p style="margin:0 0 8px;font-size:12px;font-weight:700;text-transform:uppercase;color:#3730a3;text-align:center;">Your Digital QR Ticket(s)</p>
          ${qrBlock}
        </div>`
      : ticketCodes.length > 0
      ? `<div style="margin:18px 0;padding:16px;background:#eef2ff;border-radius:12px;">
          <p style="margin:0 0 8px;font-size:12px;font-weight:700;text-transform:uppercase;color:#3730a3;">Your Ticket Code(s)</p>
          <ul style="margin:0;padding-left:18px;">${qrBlock}</ul>
        </div>`
      : "";

  const html = renderBaseTemplate({
    title: "Your EventHub tickets are confirmed!",
    greeting: `Hi ${name},`,
    bodyHtml: `
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;color:#334155;">
        Your booking for <strong>${safeTitle}</strong> is confirmed.
      </p>
      <div style="margin:18px 0;padding:16px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;">
        <p style="margin:0 0 6px;font-size:13px;color:#475569;"><strong>Date:</strong> ${safeDate}</p>
        <p style="margin:0 0 6px;font-size:13px;color:#475569;"><strong>Tier:</strong> ${safeTier} × ${escapeHtml(
      quantity
    )}</p>
        <p style="margin:0;font-size:13px;color:#475569;"><strong>Total Paid:</strong> ${escapeHtml(
          amountLabel
        )}</p>
      </div>
      ${ticketsSection}
      <div style="margin:24px 0;text-align:center;">
        <a href="${ticketsUrl}" style="display:inline-block;padding:12px 24px;background:#4f46e5;color:#ffffff;text-decoration:none;font-weight:600;border-radius:10px;font-size:14px;">
          Open My Tickets
        </a>
      </div>
    `,
    footerNote: "Present your QR code or ticket code at the event check-in desk.",
  });

  return sendMail({
    to,
    subject: `EventHub — Booking Confirmed: ${eventTitle}`,
    text: `Hi ${name}, your booking for ${eventTitle} (${tierName} x ${quantity}, ${amountLabel}) is confirmed. Ticket codes: ${ticketCodes.join(
      ", "
    )}`,
    html,
    attachments: qrAttachments.map(({ filename, content, cid, contentType }) => ({
      filename,
      content,
      cid,
      contentType,
    })),
  });
};

module.exports = {
  escapeHtml,
  sendMail,
  sendVerificationOtpEmail,
  sendPasswordResetOtpEmail,
  sendOrganizerApprovedEmail,
  sendOrganizerRejectedEmail,
  sendEventModeratedEmail,
  sendOrderConfirmationEmail,
};
