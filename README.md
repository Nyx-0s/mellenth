# Mellenth — Zero-Trust Sentinel

Multi-tenant external attack surface monitoring (EASM) and security intelligence SaaS platform built under the **Mellenth** product studio.

## Product Portfolio

| Product | Status | Direction |
| --- | --- | --- |
| **Zero-Trust Sentinel** | Live MVP | External attack surface monitoring & security intelligence |
| **ConsentArkhe** | Concept | Privacy & consent management |
| **AQW** | Concept | Existing Mellenth product concept |
| **ADSC** | Concept | Existing Mellenth product concept |
| **Prometheus** | Concept | Existing Mellenth product concept |

### Commercial Proposition (Zero-Trust Sentinel)
- **72-Hour External Exposure Snapshot:** ₹9,999 (one-time)
- **Remediation Engagement:** ₹29,999–₹75,000+ (scoped)
- **Continuous Monitoring:** ₹15,000–₹40,000/month (SaaS retainer)

## Security Boundary (Authorization-First)

Zero-Trust Sentinel never runs uncontrolled internet-wide scans. Both the Next.js API layer and the Python FastAPI scanning engine independently enforce:
1. **FQDN-only validation** (rejects IPs, `localhost`, internal TLDs, wildcards, URLs with paths/ports).
2. **Written authorization attestation** recorded with user ID, organization ID, IP, and timestamp.
3. **Live ownership verification** via DNS TXT (`_mellenth-verify.<domain>`) or HTTPS file (`/.well-known/mellenth-verify.txt`).
4. **Hard scan gate**: `POST /api/scans` and `POST /scan` return `403 Forbidden` for any unverified or unauthorized domain.
5. **SSRF protection**: private, loopback, link-local, CGNAT, cloud metadata, and IPv6 internal address ranges are blocked prior to connecting.

Responsible disclosure remains live at `/.well-known/security.txt` and `/security-policy.html`.

## Architecture

- **Frontend / SaaS App:** Next.js 15 (App Router) + TypeScript + Tailwind CSS + shadcn/ui-style Radix primitives + Recharts
- **Authentication:** Auth.js v5 (`next-auth@beta`) with scrypt password hashing & org-scoped JWT sessions
- **Database:** PostgreSQL via Prisma ORM (`prisma/schema.prisma`)
- **PDF Reporting:** Server-side A4 executive PDF generation with `pdf-lib`
- **Scanning Engine:**
  - Dedicated **Python FastAPI** service (`/scanner/`) with DNS, SPF/DMARC/CAA, TLS, HTTP headers, CT-log subdomain discovery, and allowlisted TCP service-port checks.
  - Built-in **TypeScript passive fallback** (`src/lib/scanner/passive-engine.ts`) so Vercel-only deployments run real passive DNS/TLS/HTTP/CT checks before a separate Python worker is attached.

## Local Development

1. Copy environment variables:
   ```bash
   cp .env.example .env
   ```
2. Start PostgreSQL and (optionally) the Python FastAPI scanner:
   ```bash
   docker compose up -d
   ```
3. Install dependencies, push schema, and seed evaluation data:
   ```bash
   npm install
   npm run db:push
   npm run db:seed
   ```
4. Start the Next.js dev server:
   ```bash
   npm run dev
   ```
   Seeded evaluation login (local demo only): `demo@mellenth.tech` / `SentinelDemo!2027`

## Running Python Scanner Tests

```bash
pip install -r scanner/requirements.txt
PYTHONPATH=scanner pytest scanner/tests -v
```

## Production Deployment (Vercel)

1. Provision a free-tier **PostgreSQL** database (Neon or Supabase).
2. Set environment variables in Vercel project settings:
   - `DATABASE_URL`
   - `AUTH_SECRET` (`openssl rand -base64 32`)
   - `AUTH_URL` (`https://mellenth.tech`)
   - `AUTH_TRUST_HOST=true`
   - Optional (when deploying `/scanner/` on Render/Fly/Oracle): `SCANNER_ENGINE_URL`, `SCANNER_API_SECRET`
3. Run `npx prisma db push` (or `prisma migrate deploy`) against your production `DATABASE_URL`.
4. Deploy to Vercel (automatic from GitHub `main`).
