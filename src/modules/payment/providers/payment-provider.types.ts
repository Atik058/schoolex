export type PaymentProviderName = "MOCK" | "SSLCOMMERZ";

export type CreateProviderPaymentInput = {
  paymentId: string;
  idempotencyKey: string;
  amount: string;
  currency: string;
  customerName: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  successUrl: string;
  cancelUrl: string;
  failureUrl: string;
  ipnUrl?: string;
};

export type CreateProviderPaymentResult = {
  kind: "created";
  providerReference: string;
  checkoutUrl?: string;
  sessionId?: string;
  expiresAt?: Date;
};

export type CreateProviderPaymentRejection = {
  kind: "rejected";
  responseCode?: string;
  message?: string;
};

export type CreateProviderPaymentOutcome =
  | CreateProviderPaymentResult
  | CreateProviderPaymentRejection;

export type ReconcileProviderPaymentInput = {
  paymentId: string;
  idempotencyKey: string;
  providerReference?: string;
  providerSessionId?: string;
  providerTransactionId?: string;
};

export type ReconcileProviderPaymentResult =
  | {
      kind: "found";
      providerReference: string;
      checkoutUrl?: string;
      sessionId?: string;
      expiresAt?: Date;
    }
  | {
      kind: "definitely_not_found_and_safe_to_create";
    }
  | {
      kind: "unknown";
      message?: string;
    };

export class ProviderCheckoutError extends Error {
  constructor(
    public readonly outcome: "DEFINITE" | "AMBIGUOUS",
    message: string,
  ) {
    super(message);
    this.name = "ProviderCheckoutError";
  }
}

export type CheckoutCreationProviderCapabilities = {
  createIsIdempotent: boolean;
  reconciliation:
    | "none"
    | "idempotency_key"
    | "provider_transaction_id";
  safeToCreateAfterDefiniteNotFound: boolean;
};

export type VerifyProviderPaymentInput = {
  paymentId: string;

  // Our own unique reference for this payment attempt.
  providerReference: string;

  // Expected values from our database.
  amount: string;
  currency: string;

  // Optional SSLCOMMERZ validation ID (val_id) from IPN/callback.
  validationId?: string;

  // Optional callback/IPN context for gateway-specific verification.
  callbackContext?: Record<string, string | undefined>;
};

export type VerifyProviderPaymentResult = {
  verified: boolean;

  // Echoed merchant transaction reference (tran_id).
  providerReference?: string;

  // Gateway-verified amount and currency.
  amount?: string;
  currency?: string;

  // Gateway transaction status (e.g. VALID, VALIDATED, FAILED).
  status?: string;

  // Gateway transaction reference / transaction ID.
  providerTransactionId?: string;

  // SSLCOMMERZ validation ID (val_id).
  validationId?: string;

  // Bank transaction reference (bank_tran_id).
  bankTranId?: string;

  // Gateway response/status code.
  responseCode?: string;
};

export interface PaymentProvider {
  readonly name: PaymentProviderName;
  readonly checkoutCreationCapabilities: CheckoutCreationProviderCapabilities;

  createPayment(
    input: CreateProviderPaymentInput,
  ): Promise<CreateProviderPaymentOutcome>;

  reconcileCheckout?(
    input: ReconcileProviderPaymentInput,
  ): Promise<ReconcileProviderPaymentResult>;

  verifyPayment(
    input: VerifyProviderPaymentInput,
  ): Promise<VerifyProviderPaymentResult>;
}
