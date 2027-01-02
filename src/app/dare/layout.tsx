import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Try to Break Mellenth — Live AI Governance Dare Arena",
  description:
    "Live public challenge: tamper Arbiter's SHA-256 chain, slip a poisoned row past Sable, or test Warden/Axiom's SSRF firewall. Zero mocks, real production APIs.",
  openGraph: {
    title: "Try to Break Mellenth — Live AI Governance Challenge",
    description:
      "Attack 3 live security & governance gates in real time. First reproducible bypass wins a Hall-of-Fame post + lifetime Founding Workforce license.",
    url: "https://mellenth.tech/dare",
  },
};

export default function DareLayout({ children }: { children: React.ReactNode }) {
  return children;
}
