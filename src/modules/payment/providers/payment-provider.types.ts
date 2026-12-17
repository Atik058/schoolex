export type PaymentProviderName =
  | "MOCK"
  | "SSLCOMMERZ";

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
};

export type VerifyProviderPaymentInput = {
  paymentId: string;
  providerReference: string;
};

export type VerifyProviderPaymentResult = {
  verified: boolean;
  providerTransactionId?: string;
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