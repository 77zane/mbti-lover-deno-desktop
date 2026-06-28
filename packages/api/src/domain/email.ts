/** A transactional email to send (plain text for now). */
export interface EmailMessage {
  to: string;
  subject: string;
  body: string;
}

/**
 * Port: sending transactional email (verification, etc.).
 * Business/auth code depends on this, never on a concrete transport. The dev adapter
 * logs to the console; production wraps SMTP / Aliyun DirectMail; tests inject a fake.
 */
export interface EmailPort {
  send(message: EmailMessage): Promise<void>;
}
