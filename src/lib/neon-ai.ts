export interface NeonAiModelInfo {
  id: string;
  owned_by?: string;
  enabled?: boolean;
  expiration_date?: string | null;
  features?: {
    chat?: boolean;
    responses?: boolean;
    structured_output?: boolean;
  };
}

export interface NeonAiStatus {
  configured: boolean;
  reachable: boolean;
  totalModels: number;
  enabledModels: number;
  selectedModel: string | null;
  creditsRequired: boolean;
  billingUrl: string;
  zeroCostFallbackActive: boolean;
  groqConfigured: boolean;
  error?: string;
}

const BILLING_URL = "https://console.neon.tech/app/org-frosty-fog-17270043/billing";

function getGatewayEnv() {
  const baseUrl = process.env.NEON_AI_GATEWAY_BASE_URL?.trim().replace(/\/+$/, "") || "";
  const token = process.env.NEON_AI_GATEWAY_TOKEN?.trim() || "";
  return { baseUrl, token, configured: Boolean(baseUrl && token) };
}

function buildDeterministicPlaybook(input: {
  title: string;
  severity: string;
  summary: string;
  hostname: string;
}): string {
  const t = input.title.toLowerCase();
  const s = input.summary.toLowerCase();
  const host = input.hostname;

  if (t.includes("dmarc") || s.includes("_dmarc")) {
    return [
      `1. Add a DNS TXT record at _dmarc.${host}: v=DMARC1; p=none; rua=mailto:security@${host}.`,
      `2. Monitor aggregate reports for 7-14 days to confirm legitimate mail sources align with SPF/DKIM.`,
      `3. Tighten policy to p=quarantine and then p=reject, then re-scan ${host} inside Sentinel to confirm.`,
    ].join("\n");
  }
  if (t.includes("spf")) {
    return [
      `1. Inventory all services legitimately sending email for ${host} (e.g., Google Workspace, Zoho, Resend).`,
      `2. Publish a single apex TXT record replacing '+all' with authorized includes ending in '~all' or '-all'.`,
      `3. Verify DNS lookup count stays under 10 and re-run an authorized Sentinel scan.`,
    ].join("\n");
  }
  if (t.includes("caa")) {
    return [
      `1. Identify which certificate authority issues TLS certs for ${host} (e.g., letsencrypt.org, pki.goog).`,
      `2. Publish a CAA DNS record: 0 issue "letsencrypt.org" (plus any backup CA you use).`,
      `3. Confirm renewal succeeds and re-scan ${host} to close the finding.`,
    ].join("\n");
  }
  if (t.includes("hsts") || t.includes("strict-transport-security")) {
    return [
      `1. Confirm HTTPS works cleanly on ${host} and all active subdomains with automatic HTTP->HTTPS redirect.`,
      `2. Add header: Strict-Transport-Security: max-age=31536000; includeSubDomains.`,
      `3. Verify with curl -I https://${host} and re-scan in Sentinel.`,
    ].join("\n");
  }
  if (t.includes("csp") || t.includes("content-security-policy")) {
    return [
      `1. Start with a Content-Security-Policy-Report-Only header covering scripts, styles, fonts, images, and connect-src on ${host}.`,
      `2. Remove inline eval/untrusted origins and enforce frame-ancestors 'none'; object-src 'none'; base-uri 'self'.`,
      `3. Promote to enforcing Content-Security-Policy and verify zero browser console violations.`,
    ].join("\n");
  }
  if (t.includes("tls") || t.includes("certificate")) {
    return [
      `1. Check certificate chain, SAN coverage, and expiry on ${host}:443 with automated ACME renewal enabled.`,
      `2. Disable deprecated protocols (SSLv3, TLS 1.0, TLS 1.1) and enforce TLS 1.2+ / TLS 1.3.`,
      `3. Re-run an authorized TLS & DNS scan in Sentinel to verify the updated certificate.`,
    ].join("\n");
  }
  if (t.includes("port") || t.includes("exposed")) {
    return [
      `1. Restrict the exposed port on ${host} immediately via firewall / security group allowlists or VPN.`,
      `2. Rotate credentials if any database, cache, or admin service was publicly reachable.`,
      `3. Confirm the port is closed externally by re-running the Sentinel assessment.`,
    ].join("\n");
  }
  if (t.includes("security.txt")) {
    return [
      `1. Host /.well-known/security.txt over HTTPS on ${host} with Contact, Expires, and Policy directives.`,
      `2. Serve it with Content-Type: text/plain; charset=utf-8 and update Expires annually.`,
      `3. Re-verify with curl https://${host}/.well-known/security.txt.`,
    ].join("\n");
  }
  return [
    `1. Confirm the exposure described on ${host} (${input.severity.toUpperCase()}: ${input.title}) against your current configuration.`,
    `2. Apply least-privilege hardening at the DNS, reverse proxy, or application layer and document the change.`,
    `3. Re-run an authorized Sentinel scan on ${host} to verify remediation and mark the finding resolved.`,
  ].join("\n");
}

export async function inspectNeonAiGateway(): Promise<NeonAiStatus> {
  const { baseUrl, token, configured } = getGatewayEnv();
  const groqConfigured = Boolean(process.env.GROQ_API_KEY?.trim());

  if (!configured) {
    return {
      configured: false,
      reachable: false,
      totalModels: 0,
      enabledModels: 0,
      selectedModel: null,
      creditsRequired: false,
      billingUrl: BILLING_URL,
      zeroCostFallbackActive: true,
      groqConfigured,
      error: "NEON_AI_GATEWAY_BASE_URL or NEON_AI_GATEWAY_TOKEN not configured.",
    };
  }

  try {
    const res = await fetch(`${baseUrl}/v1/models`, {
      method: "GET",
      signal: AbortSignal.timeout(8000),
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    if (!res.ok) {
      return {
        configured: true,
        reachable: false,
        totalModels: 0,
        enabledModels: 0,
        selectedModel: null,
        creditsRequired: res.status === 402 || res.status === 403,
        billingUrl: BILLING_URL,
        zeroCostFallbackActive: true,
        groqConfigured,
        error: `Gateway returned HTTP ${res.status}`,
      };
    }

    const payload = (await res.json()) as { data?: NeonAiModelInfo[] };
    const models = payload.data ?? [];
    const activeChat = models.filter(
      (m) =>
        m.enabled &&
        !m.expiration_date &&
        (m.features?.chat || m.features?.responses)
    );

    return {
      configured: true,
      reachable: true,
      totalModels: models.length,
      enabledModels: activeChat.length,
      selectedModel: activeChat[0]?.id ?? null,
      creditsRequired: activeChat.length === 0,
      billingUrl: BILLING_URL,
      zeroCostFallbackActive: activeChat.length === 0,
      groqConfigured,
    };
  } catch (err) {
    return {
      configured: true,
      reachable: false,
      totalModels: 0,
      enabledModels: 0,
      selectedModel: null,
      creditsRequired: false,
      billingUrl: BILLING_URL,
      zeroCostFallbackActive: true,
      groqConfigured,
      error: err instanceof Error ? err.message : "Gateway fetch error",
    };
  }
}

export async function generateFindingTriage(input: {
  title: string;
  severity: string;
  summary: string;
  hostname: string;
}): Promise<{
  ok: true;
  source: "neon-ai-gateway" | "groq-free-tier" | "deterministic-playbook";
  model: string;
  guidance: string;
}> {
  const { baseUrl, token, configured } = getGatewayEnv();

  // 1. Try Neon AI Gateway first if account has enabled models (no spending forced)
  if (configured) {
    const status = await inspectNeonAiGateway();
    if (status.selectedModel) {
      try {
        const res = await fetch(`${baseUrl}/v1/chat/completions`, {
          method: "POST",
          signal: AbortSignal.timeout(20000),
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: status.selectedModel,
            max_tokens: 260,
            messages: [
              {
                role: "system",
                content:
                  "You are a concise security remediation assistant for Mellenth Zero-Trust Sentinel. Give 3 direct engineering steps to fix the reported exposure.",
              },
              {
                role: "user",
                content: `Host: ${input.hostname}\nSeverity: ${input.severity}\nFinding: ${input.title}\nSummary: ${input.summary}`,
              },
            ],
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const guidance = json.choices?.[0]?.message?.content?.trim();
          if (guidance) {
            return { ok: true, source: "neon-ai-gateway", model: status.selectedModel, guidance };
          }
        }
      } catch {
        // Fall through to free-tier fallback
      }
    }
  }

  // 2. Try free-tier Groq (no credit card required) if GROQ_API_KEY is configured
  const groqKey = process.env.GROQ_API_KEY?.trim();
  if (groqKey) {
    try {
      const model = process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile";
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        signal: AbortSignal.timeout(15000),
        headers: {
          Authorization: `Bearer ${groqKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          max_tokens: 260,
          messages: [
            {
              role: "system",
              content:
                "You are a concise security remediation assistant for Mellenth Zero-Trust Sentinel. Give 3 direct engineering steps to fix the reported exposure.",
            },
            {
              role: "user",
              content: `Host: ${input.hostname}\nSeverity: ${input.severity}\nFinding: ${input.title}\nSummary: ${input.summary}`,
            },
          ],
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const guidance = json.choices?.[0]?.message?.content?.trim();
        if (guidance) {
          return { ok: true, source: "groq-free-tier", model, guidance };
        }
      }
    } catch {
      // Fall through to deterministic zero-cost playbook
    }
  }

  // 3. Always-free built-in deterministic security playbook ($0, zero API keys, instant)
  return {
    ok: true,
    source: "deterministic-playbook",
    model: "sentinel-rules-v1",
    guidance: buildDeterministicPlaybook(input),
  };
}
