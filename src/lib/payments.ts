import "server-only";

/**
 * Deposit payments. "mock" sends the customer to a fake page in the app so the
 * whole flow can be tested. A real provider (Epoint.az is the likely choice)
 * plugs in here once there is a merchant account.
 */
export async function startDepositPayment(appointmentId: number): Promise<string> {
  const provider = process.env.PAYMENT_PROVIDER || "mock";
  if (provider === "mock") return `/pay/${appointmentId}`;
  throw new Error(`Payment provider "${provider}" is not implemented yet`);
}
