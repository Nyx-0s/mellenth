export type PlanId =
  | "trial"
  | "snapshot"
  | "remediation"
  | "continuous_starter"
  | "continuous_pro";

export interface PlanDefinition {
  id: PlanId;
  name: string;
  tagline: string;
  priceLabel: string;
  priceInr: number;
  billingCycle: "free" | "one_time" | "monthly" | "custom";
  domainLimit: number;
  scansPerMonth: number;
  highlights: string[];
  recommended?: boolean;
  ctaLabel: string;
}

export const SENTINEL_PLANS: Record<PlanId, PlanDefinition> = {
  trial: {
    id: "trial",
    name: "Evaluation Workspace",
    tagline: "Verify ownership and explore your first external scan.",
    priceLabel: "₹0",
    priceInr: 0,
    billingCycle: "free",
    domainLimit: 2,
    scansPerMonth: 10,
    highlights: [
      "Up to 2 verified domains",
      "DNS, TLS & HTTP header checks",
      "CT-log subdomain discovery",
      "Downloadable PDF report",
    ],
    ctaLabel: "Current starter",
  },
  snapshot: {
    id: "snapshot",
    name: "72-Hour Exposure Snapshot",
    tagline: "Fast executive baseline for startups preparing for enterprise buyers.",
    priceLabel: "₹9,999",
    priceInr: 9999,
    billingCycle: "one_time",
    domainLimit: 3,
    scansPerMonth: 15,
    highlights: [
      "Up to 3 verified domains & discovered subdomains",
      "72-hour turnaround with analyst triage",
      "Severity-ranked findings & raw evidence",
      "Board-ready PDF security report",
    ],
    ctaLabel: "Request Snapshot",
  },
  remediation: {
    id: "remediation",
    name: "Remediation Engagement",
    tagline: "Hands-on hardening from findings through verified re-test.",
    priceLabel: "₹29,999–₹75,000+",
    priceInr: 29999,
    billingCycle: "custom",
    domainLimit: 10,
    scansPerMonth: 50,
    highlights: [
      "Prioritized DNS, SPF/DMARC, TLS & header fixes",
      "Exposed service lockdown guidance",
      "Direct engineering collaboration & patch verification",
      "Post-remediation attestation PDF",
    ],
    ctaLabel: "Scope Remediation",
  },
  continuous_starter: {
    id: "continuous_starter",
    name: "Continuous Monitoring",
    tagline: "Ongoing attack-surface visibility as your infrastructure changes.",
    priceLabel: "₹15,000/mo",
    priceInr: 15000,
    billingCycle: "monthly",
    domainLimit: 10,
    scansPerMonth: 120,
    highlights: [
      "Up to 10 verified domains monitored continuously",
      "Historical scan deltas & new-asset alerts",
      "Monthly executive PDF posture briefings",
      "Multi-user org workspace & audit logs",
    ],
    recommended: true,
    ctaLabel: "Request Monitoring",
  },
  continuous_pro: {
    id: "continuous_pro",
    name: "Continuous Monitoring Pro",
    tagline: "Expanded coverage and advisory support for scaling B2B teams.",
    priceLabel: "₹40,000/mo",
    priceInr: 40000,
    billingCycle: "monthly",
    domainLimit: 35,
    scansPerMonth: 500,
    highlights: [
      "Up to 35 verified domains",
      "Dedicated Python scanner worker capacity",
      "Quarterly remediation & architecture review",
      "Priority SLA & custom security reporting",
    ],
    ctaLabel: "Talk to Sales",
  },
};

export const PORTFOLIO_PRODUCTS = [
  {
    name: "Zero-Trust Sentinel",
    status: "Live MVP",
    statusTone: "live" as const,
    direction: "External attack surface monitoring & security intelligence",
    description:
      "Authorization-first SaaS platform discovering exposed assets, DNS/TLS weaknesses, and misconfigured services across verified customer domains.",
    href: "/sentinel",
  },
  {
    name: "ConsentArkhe",
    status: "Concept",
    statusTone: "concept" as const,
    direction: "Privacy & consent management",
    description:
      "Structured consent registries, purpose governance, and verifiable privacy audit trails built for Indian and global data protection readiness.",
    href: "#contact",
  },
  {
    name: "AQW",
    status: "Concept",
    statusTone: "concept" as const,
    direction: "Existing Mellenth product concept",
    description:
      "Queued behind Zero-Trust Sentinel revenue validation so engineering focus stays disciplined on shipping customer value first.",
    href: "#contact",
  },
  {
    name: "ADSC",
    status: "Concept",
    statusTone: "concept" as const,
    direction: "Existing Mellenth product concept",
    description:
      "Part of Mellenth's longer-term automation and quality engineering portfolio, scheduled for productization after Sentinel traction.",
    href: "#contact",
  },
  {
    name: "Prometheus",
    status: "Concept",
    statusTone: "concept" as const,
    direction: "Existing Mellenth product concept",
    description:
      "Internal Mellenth concept reserved for future expansion once Sentinel establishes recurring SaaS revenue.",
    href: "#contact",
  },
];
