import nodemailer, { type Transporter } from "nodemailer";
import type { EmailMessage, EmailPort } from "../../domain/email";

interface SmtpEmailOpts {
  host: string;
  port: number;
  user: string;
  pass: string;
  /** Default From address (e.g. the verified Aliyun DirectMail sender). */
  from: string;
}

/**
 * SMTP email adapter (nodemailer) — the real transport behind EmailPort.
 * Provider-neutral: works with Aliyun DirectMail (smtpdm.aliyun.com:465) or any
 * other SMTP server by changing config alone.
 */
export class SmtpEmail implements EmailPort {
  private readonly transporter: Transporter;

  constructor(private readonly opts: SmtpEmailOpts) {
    this.transporter = nodemailer.createTransport({
      host: opts.host,
      port: opts.port,
      secure: opts.port === 465, // implicit TLS on 465
      auth: { user: opts.user, pass: opts.pass },
    });
  }

  async send(message: EmailMessage): Promise<void> {
    await this.transporter.sendMail({
      from: this.opts.from,
      to: message.to,
      subject: message.subject,
      text: message.body,
    });
  }
}
