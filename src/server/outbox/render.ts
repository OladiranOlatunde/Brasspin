import { BRAND } from "@/config/brand";
import { escapeHtml, safeUrl, templates, type EmailInput } from "@/server/emails/templates";
import { openSealedInviteToken } from "@/server/invites/token";

// Turns one outbox row into a subject, an html body and a text body, by its `template` kind:
// "E-01" to "E-29" are the catalogue in templates.ts (payload = its input), "invite.send" is the invitation.
// A row that cannot be rendered throws RenderError with a short class; the sender records it and moves on.

export type RenderedEmail = { subject: string; html: string; text: string };

export class RenderError extends Error {
  constructor(readonly failureClass: "unknown_kind" | "render_failed" | "payload_blanked" | "token_unreadable") {
    super(failureClass);
    this.name = "RenderError";
  }
}

export type RenderContext = { appOrigin: string; hashSecret: string };

const clean = (value: unknown, max: number): string =>
  typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "";

function renderInvite(payload: Record<string, unknown>, context: RenderContext): RenderedEmail {
  // Expiry and revoke blank the payload to {}: there is nothing left to send.
  if (typeof payload.token_sealed !== "string") throw new RenderError("payload_blanked");
  const token = openSealedInviteToken(context.hashSecret, payload.token_sealed);
  if (token === null) throw new RenderError("token_unreadable");
  const startup = clean(payload.startup_name, 80) || "A founder";
  const offer = clean(payload.offer_title, 80) || "a paid offer";
  const note = clean(payload.founder_note, 500);
  const expires = typeof payload.expires_at === "string" ? new Date(payload.expires_at) : null;
  const expiryLine = expires && !Number.isNaN(expires.getTime()) ? `This invitation expires on ${expires.toISOString().slice(0, 10)} (UTC).` : "";
  const url = safeUrl(`${context.appOrigin}/invite/${token}`);
  const lead = `${startup} invited you to a paid offer on ${BRAND.name}: ${offer}.`;
  const subject = `${startup} invited you: ${offer}`.slice(0, 89);
  const text = [lead, note && `Their note: ${note}`, `Open the invitation: ${url}`, expiryLine].filter(Boolean).join("\n\n");
  const html =
    `<p>${escapeHtml(lead)}</p>` +
    (note ? `<p>${escapeHtml(`Their note: ${note}`)}</p>` : "") +
    `<p><a href="${escapeHtml(url)}">Open the invitation</a></p>` +
    (expiryLine ? `<p>${escapeHtml(expiryLine)}</p>` : "");
  return { subject, html, text };
}

export function renderOutboxEmail(template: string, payload: Record<string, unknown>, context: RenderContext): RenderedEmail {
  if (template === "invite.send") {
    try {
      return renderInvite(payload, context);
    } catch (error) {
      if (error instanceof RenderError) throw error;
      throw new RenderError("render_failed");
    }
  }
  if (!Object.hasOwn(templates, template)) throw new RenderError("unknown_kind");
  try {
    const render = templates[template as keyof typeof templates];
    return render(payload as unknown as EmailInput);
  } catch {
    throw new RenderError("render_failed");
  }
}
