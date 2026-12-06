import { PaymentHandshake, type HandshakeState } from "@/components/payment-handshake/payment-handshake";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const states: HandshakeState[] = ["statement_issued", "paid_marked", "completed", "completed_unacknowledged", "disputed"];

export default async function FounderPaymentPage({ searchParams }: Props) {
  const sample = (await searchParams).sample;
  const state = typeof sample === "string" && states.includes(sample as HandshakeState) ? sample as HandshakeState : "statement_issued";
  const initialAmountCents = sample === "partial" ? 60000 : 75000;
  return <PaymentHandshake role="founder" initialState={state} initialAmountCents={initialAmountCents} />;
}
