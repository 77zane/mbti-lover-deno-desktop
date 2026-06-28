import type { EmailMessage, EmailPort } from "../../domain/email";

/**
 * Dev email adapter — logs the message (incl. any verification link) to the console
 * instead of sending it. Lets the email-verification flow be exercised locally with
 * no SMTP. Production swaps in a real transport behind the same port.
 */
export class ConsoleEmail implements EmailPort {
  send(message: EmailMessage): Promise<void> {
    console.log(`[email] to=${message.to} subject=${message.subject}\n${message.body}`);
    return Promise.resolve();
  }
}
