import type { Payment } from "./types";

// Empty payments table/store (no gateway integration yet).
// TODO(DB): create `payments` table (see migrations note in API_SPEC.md).
// TODO(payments/Razorpay): create order -> store gatewayReference -> verify webhook -> mark paid.
export const mockPayments: Payment[] = [];

export function recordPendingPayment(input: Omit<Payment, "id" | "createdAt" | "status" | "gateway"> & { gateway?: Payment["gateway"] }) {
  const p: Payment = {
    id: `pay_${Date.now()}`,
    registrationId: input.registrationId,
    amount: input.amount,
    currency: "INR",
    gateway: input.gateway ?? "none",
    gatewayReference: input.gatewayReference,
    status: "pending",
    createdAt: new Date().toISOString(),
  };
  mockPayments.push(p);
  return p;
}
