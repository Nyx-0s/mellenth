import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Digital Workforce — Vesper, Warden, Axiom, Sable & Arbiter",
  description:
    "Hire accountable, governed AI employees powered by Prometheus, Zero-Trust Sentinel, AQW, ADSC, and ConsentArkhe. Every shift runs live and seals a SHA-256 receipt.",
};

export default function EmployeesLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
