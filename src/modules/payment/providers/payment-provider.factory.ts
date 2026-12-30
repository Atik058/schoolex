import { MockPaymentProvider } from "./mock/mock-payment.provider";
import type { PaymentProvider } from "./payment-provider.types";
import { SSLCommerzPaymentProvider } from "./sslcommerz/sslcommerz.provider";

export function getPaymentProvider(): PaymentProvider {
  const provider = process.env.PAYMENT_PROVIDER;

  switch (provider) {
    case "MOCK":
      if (process.env.NODE_ENV === "production") {
        throw new Error("Mock payment is disabled in production.");
      }

      return new MockPaymentProvider();

    case "SSLCOMMERZ":
      return new SSLCommerzPaymentProvider();

    default:
      throw new Error("Unsupported or unconfigured payment provider.");
  }
}