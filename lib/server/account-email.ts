import "server-only";
import { after } from "next/server";
import { deliverAccountEmail, deliverQueuedEmail } from "./notifications";

/** Account responses never wait for the provider or reveal whether an address exists. */
export function scheduleAccountEmail(jobId?: string) {
  scheduleEmailDelivery(deliverAccountEmail, jobId);
}

/** First attempt for a just-queued transactional email, such as a suspension notice. */
export function scheduleQueuedEmail(jobId?: string) {
  scheduleEmailDelivery(deliverQueuedEmail, jobId);
}

function scheduleEmailDelivery(deliver: (id: string) => Promise<unknown>, jobId?: string) {
  if (!jobId) return;
  try {
    after(async () => {
      try {
        await deliver(jobId);
      } catch {
        // Leave the durable job for recovery; never log tokens, recipients or provider responses.
        console.error(JSON.stringify({ event: "account_email_attempt_failed" }));
      }
    });
  } catch {
    // Called outside a request (e.g. tests); the durable outbox still holds the job.
  }
}
