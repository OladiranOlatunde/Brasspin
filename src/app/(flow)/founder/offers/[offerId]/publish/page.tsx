import { Paywall } from "@/components/flows/paywall/paywall";

// Backend must pass the server-verified cohort state and slot count before this screen can publish.
export default function PublishOfferPage() {
  return <Paywall state="standard" />;
}
