// -----------------------------------------------------------------------------
// PAYMENT TYPES
// -----------------------------------------------------------------------------

import type { PaymentGateway, AdmissionPaymentStatus } from "@/generated/prisma/client";

// Generic payment initiation result
export interface PaymentInitiationResult {
  id: string;
  amount: string;
  currency: string;
  gateway: PaymentGateway;
  checkoutUrl?: string;
  sessionKey?: string;
}

// Payment status check result
export interface PaymentStatusResult {
  id: string;
  status: AdmissionPaymentStatus;
  amount: string;
  currency: string;
  gateway: PaymentGateway;
  paidAt?: Date | null;
  failedAt?: Date | null;
}

// Payment webhook/callback data
export interface PaymentCallbackData {
  paymentId: string;
  gateway: PaymentGateway;
  status: "success" | "failed" | "cancelled";
  transactionId?: string;
  validationId?: string;
  bankTranId?: string;
  amount?: string;
  currency?: string;
  gatewayResponse?: Record<string, unknown>;
}

// Refund request data
export interface RefundRequest {
  paymentId: string;
  amount?: number; // Partial refund amount (optional)
  reason: string;
}

// Provider-specific config
export interface PaymentProviderConfig {
  gateway: PaymentGateway;
  name: string;
  isEnabled: boolean;
  credentials: Record<string, string>;
  sandboxCredentials?: Record<string, string>;
  environment: "sandbox" | "production";
}

// Common payment context for providers
export interface PaymentContext {
  paymentId: string;
  amount: number;
  currency: string;
  customerEmail?: string;
  customerPhone?: string;
  customerName?: string;
  metadata?: Record<string, string>;
  successUrl: string;
  cancelUrl: string;
  failUrl: string;
  ipnUrl?: string;
}

// Gateway response normalization
export interface NormalizedPaymentResponse {
  success: boolean;
  paymentId: string;
  gatewayTransactionId?: string;
  sessionKey?: string;
  checkoutUrl?: string;
  status: AdmissionPaymentStatus;
  rawResponse?: Record<string, unknown>;
  error?: string;
}