import { HandshakeLive } from "@/components/money/handshake-live";

type Props = { params: Promise<{ dealId: string }> };

export default async function Page({ params }: Props) {
  return <HandshakeLive dealId={(await params).dealId} role="creator" screen="statement" />;
}
