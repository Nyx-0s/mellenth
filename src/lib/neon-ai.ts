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
  error?: string;
}

const BILLING_URL = "https://console.neon.tech/app/org-frosty-fog-17270043/billing";

function getGatewayEnv() {
  const baseUrl = process.env.NEON_AI_GATEWAY_BASE_URL?.trim().replace(/\/+$/, "") || "";
  const token = process.env.NEON_AI_GATEWAY_TOKEN?.trim() || "";
  return { baseUrl, token, configured: Boolean(baseUrl && token) };
}

export async function inspectNeonAiGateway(): Promise<NeonAiStatus> {
  const { baseUrl, token, configured } = getGatewayEnv();
  if (!configured) {
    return {
      configured: false,
      reachable: false,
      totalModels: 0,
      enabledModels: 0,
      selectedModel: null,
      creditsRequired: false,
      billingUrl: BILLING_URL,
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
      error: err instanceof Error ? err.message : "Gateway fetch error",
    };
  }
}

export async function generateFindingTriage(input: {
  title: string;
  severity: string;
  summary: string;
  hostname: string;
}): Promise<
  | { ok: true; model: string; guidance: string }
  | { ok: false; code: "not_configured" | "credits_required" | "gateway_error"; message: string; billingUrl: string }
> {
  const { baseUrl, token, configured } = getGatewayEnv();
  if (!configured) {
    return {
      ok: false,
      code: "not_configured",
      message: "Neon AI Gateway env vars are missing.",
      billingUrl: BILLING_URL,
    };
  }

  const status = await inspectNeonAiGateway();
  if (!status.selectedModel) {
    return {
      ok: false,
      code: "credits_required",
      message: `Neon AI Gateway is live (${status.totalModels} models listed, 0 enabled). Add prepaid credits on Neon Billing to enable live model calls.`,
      billingUrl: BILLING_URL,
    };
  }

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
    if (!res.ok) {
      return {
        ok: false,
        code: res.status === 402 || res.status === 403 ? "credits_required" : "gateway_error",
        message: `AI Gateway returned HTTP ${res.status}.`,
        billingUrl: BILLING_URL,
      };
    }
    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const guidance = json.choices?.[0]?.message?.content?.trim() || "";
    return { ok: true, model: status.selectedModel, guidance };
  } catch (err) {
    return {
      ok: false,
      code: "gateway_error",
      message: err instanceof Error ? err.message : "AI Gateway request failed.",
      billingUrl: BILLING_URL,
    };
  }
}
