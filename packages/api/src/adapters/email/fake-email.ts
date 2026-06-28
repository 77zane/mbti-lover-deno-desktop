import type { EmailMessage, EmailPort } from "../../domain/email";

/**
 * In-memory email adapter for tests: records every sent message so assertions can
 * read the verification link out of `sent`.
 */
export class FakeEmail implements EmailPort {
  readonly sent: EmailMessage[] = [];

  send(message: EmailMessage): Promise<void> {
    this.sent.push(message);
    return Promise.resolve();
  }
}
