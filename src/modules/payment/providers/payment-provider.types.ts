export type PaymentProviderName = "MOCK" | "SSLCOMMERZ";

export type CreateProviderPaymentInput = {
  paymentId: string;
  amount: string;
  currency: string;
  customerName: string;
  customerEmail?: string | null;
  customerPhone?: string | null;
  successUrl: string;
  cancelUrl: string;
  failureUrl: string;
};

export type CreateProviderPaymentResult = {
  providerReference: string;
  checkoutUrl?: string;
  sessionId?: string;
  expiresAt?: Date;
};

export type VerifyProviderPaymentInput = {
  paymentId: string;

  // Our own unique reference for this payment attempt.
  providerReference: string;

  // Expected values from our database.
  amount: string;
  currency: string;
};

export type VerifyProviderPaymentResult = {
  verified: boolean;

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

  createPayment(
    input: CreateProviderPaymentInput,
  ): Promise<CreateProviderPaymentResult>;

  verifyPayment(
    input: VerifyProviderPaymentInput,
  ): Promise<VerifyProviderPaymentResult>;
}
