// -----------------------------------------------------------------------------
// STRUCTURED PAYMENT LOGGING (NO SECRETS / NO CARD DATA)
// -----------------------------------------------------------------------------

export type PaymentLogLevel = "info" | "warn" | "error";

export type PaymentLogEvent =
  | "checkout_creation_reused"
  | "checkout_creation_succeeded"
  | "checkout_creation_failed"
  | "checkout_creation_unknown"
  | "checkout_recovery_attempted"
  | "ipn_received"
  | "ipn_ignored"
  | "ipn_payment_not_found"
  | "verification_succeeded"
  | "verification_failed"
  | "admission_finalized"
  | "duplicate_charge_detected"
  | "manual_refund_recorded"
  | "admin_reverify_succeeded"
  | "admin_reverify_failed"
  | "ipn_unexpected_error"
  | "callback_error";

export type PaymentLogPayload = {
  event: PaymentLogEvent;
  paymentId?: string;
  applicationId?: string;
  gateway?: string;
  tran_id?: string;
  val_id?: string;
  previousStatus?: string;
  newStatus?: string;
  outcome?: string;
  reason?: string;
  code?: string;
  metadata?: Record<string, string | number | boolean | null | undefined>;
};

const SENSITIVE_KEY_PATTERN =
  /pass(word|wd)?|secret|token|authorization|cookie|card[_-]?no|cardnumber|cvv|cvc|pan|pin/i;

function sanitizeRecord(
  record: Record<string, unknown>,
): Record<string, unknown> {
  const sanitized: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(record)) {
    if (value === undefined) {
      continue;
    }

    if (SENSITIVE_KEY_PATTERN.test(key)) {
      sanitized[key] = "[REDACTED]";
      continue;
    }

    if (
      value !== null &&
      typeof value === "object" &&
      !Array.isArray(value)
    ) {
      sanitized[key] = sanitizeRecord(value as Record<string, unknown>);
      continue;
    }

    sanitized[key] = value;
  }

  return sanitized;
}

export function formatPaymentLogEntry(
  level: PaymentLogLevel,
  payload: PaymentLogPayload,
  timestamp: Date = new Date(),
): Record<string, unknown> {
  const base: Record<string, unknown> = {
    scope: "payment",
    level,
    event: payload.event,
    timestamp: timestamp.toISOString(),
  };

  if (payload.paymentId !== undefined) base.paymentId = payload.paymentId;
  if (payload.applicationId !== undefined)
    base.applicationId = payload.applicationId;
  if (payload.gateway !== undefined) base.gateway = payload.gateway;
  if (payload.tran_id !== undefined) base.tran_id = payload.tran_id;
  if (payload.val_id !== undefined) base.val_id = payload.val_id;
  if (payload.previousStatus !== undefined)
    base.previousStatus = payload.previousStatus;
  if (payload.newStatus !== undefined) base.newStatus = payload.newStatus;
  if (payload.outcome !== undefined) base.outcome = payload.outcome;
  if (payload.reason !== undefined) base.reason = payload.reason;
  if (payload.code !== undefined) base.code = payload.code;

  if (payload.metadata) {
    base.metadata = sanitizeRecord(payload.metadata);
  }

  return sanitizeRecord(base);
}

export function logPaymentEvent(
  level: PaymentLogLevel,
  payload: PaymentLogPayload,
): void {
  const entry = formatPaymentLogEntry(level, payload);
  const line = JSON.stringify(entry);

  if (level === "error") {
    console.error(line);
  } else if (level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}
