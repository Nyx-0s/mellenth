"""Non-intrusive external attack-surface checks for verified domains only."""

from __future__ import annotations

import asyncio
import json
import re
import socket
import ssl
import time
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Tuple

import dns.resolver
import httpx

from .models import AssetResult, FindingResult
from .safety import (
    is_subdomain_of,
    is_valid_public_domain,
    resolve_safe_public_ips,
)

# Strictly allowlisted common external service ports (no internet-wide or brute scanning).
ALLOWLISTED_PORTS: List[Tuple[int, str, str, float]] = [
    (21, "ftp", "high", 7.5),
    (22, "ssh", "info", 0.0),
    (25, "smtp", "info", 0.0),
    (80, "http", "info", 0.0),
    (443, "https", "info", 0.0),
    (445, "smb", "critical", 9.0),
    (3306, "mysql", "critical", 9.1),
    (3389, "rdp", "high", 8.2),
    (5432, "postgresql", "critical", 9.1),
    (6379, "redis", "critical", 9.8),
    (8080, "http-alt", "medium", 5.3),
    (8443, "https-alt", "info", 0.0),
    (9200, "elasticsearch", "critical", 9.3),
    (27017, "mongodb", "critical", 9.8),
]

SEVERITY_PENALTY = {
    "critical": 25,
    "high": 15,
    "medium": 8,
    "low": 3,
    "info": 0,
}

MAX_SUBDOMAINS = 12


def _make_resolver() -> dns.resolver.Resolver:
    r = dns.resolver.Resolver()
    r.timeout = 4.0
    r.lifetime = 5.0
    return r


def query_dns_records(domain: str, rtype: str) -> List[str]:
    resolver = _make_resolver()
    try:
        answers = resolver.resolve(domain, rtype)
        results = []
        for rdata in answers:
            txt = rdata.to_text().strip()
            if rtype == "TXT":
                txt = txt.strip('"').replace('" "', "")
            results.append(txt)
        return results
    except Exception:
        return []


def verify_dns_txt(domain: str, token: str) -> Tuple[bool, List[str]]:
    observed: List[str] = []
    for candidate in (f"_mellenth-verify.{domain}", domain):
        vals = query_dns_records(candidate, "TXT")
        observed.extend(vals)
        if any(token in v for v in vals):
            return True, observed
    return False, observed


async def verify_http_well_known(domain: str, token: str) -> Tuple[bool, List[str]]:
    if not is_valid_public_domain(domain):
        return False, []
    try:
        ips = resolve_safe_public_ips(domain)
    except ValueError as exc:
        return False, [str(exc)]
    if not ips:
        return False, ["Domain did not resolve to any public IP."]

    url = f"https://{domain}/.well-known/mellenth-verify.txt"
    try:
        async with httpx.AsyncClient(timeout=8.0, follow_redirects=False) as client:
            resp = await client.get(url, headers={"User-Agent": "Mellenth-Sentinel-Verifier/1.0"})
            body = resp.text.strip()[:512]
            if resp.status_code == 200 and token in body:
                return True, [f"HTTP {resp.status_code}: matched token"]
            return False, [f"HTTP {resp.status_code}: token not found"]
    except Exception as exc:
        return False, [str(exc)]


def collect_dns_intelligence(domain: str) -> Dict[str, Any]:
    return {
        "A": query_dns_records(domain, "A"),
        "AAAA": query_dns_records(domain, "AAAA"),
        "MX": query_dns_records(domain, "MX"),
        "NS": query_dns_records(domain, "NS"),
        "TXT": query_dns_records(domain, "TXT"),
        "CNAME": query_dns_records(domain, "CNAME"),
        "CAA": query_dns_records(domain, "CAA"),
        "DMARC": query_dns_records(f"_dmarc.{domain}", "TXT"),
    }


async def discover_subdomains_ct(domain: str) -> List[str]:
    url = f"https://crt.sh/?q=%25.{domain}&output=json"
    found = set()
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            resp = await client.get(url, headers={"User-Agent": "Mellenth-Sentinel/1.0"})
            if resp.status_code != 200:
                return []
            rows = resp.json()
            for row in rows[:300]:
                for raw in str(row.get("name_value", "")).splitlines():
                    name = raw.strip().lower().lstrip("*.").rstrip(".")
                    if name == domain:
                        continue
                    if is_subdomain_of(name, domain) and is_valid_public_domain(name):
                        found.add(name)
    except Exception:
        return []
    return sorted(found)[:MAX_SUBDOMAINS]


def inspect_tls(hostname: str) -> Dict[str, Any]:
    result: Dict[str, Any] = {
        "available": False,
        "protocol": None,
        "issuer": None,
        "subject": None,
        "not_after": None,
        "days_remaining": None,
        "error": None,
        "valid_chain": True,
    }
    try:
        resolve_safe_public_ips(hostname)
    except ValueError as exc:
        result["error"] = str(exc)
        return result

    ctx = ssl.create_default_context()
    try:
        with socket.create_connection((hostname, 443), timeout=6) as sock:
            with ctx.wrap_socket(sock, server_hostname=hostname) as ssock:
                cert = ssock.getpeercert() or {}
                result["available"] = True
                result["protocol"] = ssock.version()
                issuer_parts = dict(x[0] for x in cert.get("issuer", []))
                subject_parts = dict(x[0] for x in cert.get("subject", []))
                result["issuer"] = issuer_parts.get("organizationName") or issuer_parts.get("commonName")
                result["subject"] = subject_parts.get("commonName")
                not_after = cert.get("notAfter")
                if not_after:
                    exp = datetime.strptime(not_after, "%b %d %H:%M:%S %Y %Z").replace(tzinfo=timezone.utc)
                    result["not_after"] = exp.isoformat()
                    result["days_remaining"] = (exp - datetime.now(timezone.utc)).days
    except ssl.SSLCertVerificationError as exc:
        result["available"] = True
        result["valid_chain"] = False
        result["error"] = str(exc)
    except Exception as exc:
        result["error"] = str(exc)
    return result


async def probe_http(hostname: str) -> Dict[str, Any]:
    info: Dict[str, Any] = {
        "is_live": False,
        "url": None,
        "status_code": None,
        "title": None,
        "server": None,
        "powered_by": None,
        "headers": {},
        "set_cookie": [],
        "security_txt": False,
        "technologies": [],
    }
    try:
        ips = resolve_safe_public_ips(hostname)
    except ValueError as exc:
        info["error"] = str(exc)
        return info
    if not ips:
        return info

    async with httpx.AsyncClient(timeout=8.0, follow_redirects=True, max_redirects=5) as client:
        for scheme in ("https", "http"):
            try:
                resp = await client.get(
                    f"{scheme}://{hostname}/",
                    headers={"User-Agent": "Mellenth-Sentinel/1.0 (authorized-assessment)"},
                )
                info["is_live"] = True
                info["url"] = str(resp.url)
                info["status_code"] = resp.status_code
                lower_headers = {k.lower(): v for k, v in resp.headers.items()}
                info["headers"] = {
                    k: lower_headers[k]
                    for k in (
                        "strict-transport-security",
                        "content-security-policy",
                        "x-frame-options",
                        "x-content-type-options",
                        "referrer-policy",
                        "permissions-policy",
                        "server",
                        "x-powered-by",
                    )
                    if k in lower_headers
                }
                info["server"] = lower_headers.get("server")
                info["powered_by"] = lower_headers.get("x-powered-by")
                info["set_cookie"] = resp.headers.get_list("set-cookie")

                snippet = resp.text[:16384]
                m = re.search(r"<title[^>]*>(.*?)</title>", snippet, re.I | re.S)
                if m:
                    info["title"] = re.sub(r"\s+", " ", m.group(1)).strip()[:180]

                techs = []
                if info["server"]:
                    techs.append(info["server"].split("/")[0][:40])
                if info["powered_by"]:
                    techs.append(info["powered_by"].split("/")[0][:40])
                if "x-vercel-id" in lower_headers:
                    techs.append("Vercel")
                if "cf-ray" in lower_headers:
                    techs.append("Cloudflare")
                if "__next_data__" in snippet.lower() or "/_next/" in snippet.lower():
                    techs.append("Next.js")
                info["technologies"] = sorted(set(techs))

                if scheme == "https":
                    try:
                        st = await client.get(
                            f"https://{hostname}/.well-known/security.txt",
                            headers={"User-Agent": "Mellenth-Sentinel/1.0"},
                        )
                        info["security_txt"] = st.status_code == 200 and "contact:" in st.text.lower()
                    except Exception:
                        pass
                break
            except Exception:
                continue
    return info


def scan_allowlisted_ports(ip: str, profile: str) -> List[Dict[str, Any]]:
    if profile == "dns_tls":
        return []
    open_ports: List[Dict[str, Any]] = []
    ports = ALLOWLISTED_PORTS if profile == "standard" else ALLOWLISTED_PORTS[:10]
    for port, service, sev, cvss in ports:
        try:
            with socket.create_connection((ip, port), timeout=1.2) as sock:
                sock.settimeout(1.0)
                open_ports.append({
                    "port": port,
                    "service": service,
                    "severity": sev,
                    "cvss": cvss,
                })
        except Exception:
            continue
    return open_ports


def compute_risk_score(findings: List[FindingResult]) -> int:
    penalty = sum(SEVERITY_PENALTY.get(f.severity, 0) for f in findings)
    return max(0, min(100, 100 - penalty))


async def run_authorized_scan(domain: str, profile: str = "standard") -> Dict[str, Any]:
    started = time.perf_counter()
    findings: List[FindingResult] = []
    assets: List[AssetResult] = []

    root_ips = await asyncio.to_thread(resolve_safe_public_ips, domain)
    dns_info = await asyncio.to_thread(collect_dns_intelligence, domain)
    root_tls = await asyncio.to_thread(inspect_tls, domain)
    root_http = await probe_http(domain)

    root_ports: List[Dict[str, Any]] = []
    if root_ips:
        root_ports = await asyncio.to_thread(scan_allowlisted_ports, root_ips[0], profile)

    assets.append(
        AssetResult(
            hostname=domain,
            asset_type="root_domain",
            ip_addresses=root_ips,
            open_ports=root_ports,
            http_status=root_http.get("status_code"),
            page_title=root_http.get("title"),
            server_header=root_http.get("server"),
            technologies=root_http.get("technologies", []),
            tls_issuer=root_tls.get("issuer"),
            tls_expires_at=root_tls.get("not_after"),
            tls_protocol=root_tls.get("protocol"),
            is_live=bool(root_http.get("is_live") or root_ips),
        )
    )

    # DNS & Email Authentication checks
    txt_records = dns_info.get("TXT", [])
    spf_records = [t for t in txt_records if t.lower().startswith("v=spf1")]
    dmarc_records = [t for t in dns_info.get("DMARC", []) if t.lower().startswith("v=dmarc1")]

    if not spf_records:
        findings.append(
            FindingResult(
                rule_id="dns-missing-spf",
                hostname=domain,
                title="Missing SPF Record",
                category="email_auth",
                severity="medium",
                cvss_score=5.3,
                summary=f"No TXT SPF record was found for {domain}.",
                impact="Without SPF, attackers can spoof emails claiming to originate from your domain.",
                remediation="Publish a TXT record at the domain apex defining authorized mail senders, ending with '~all' or '-all'.",
                evidence={"txt_records": txt_records[:10]},
            )
        )
    elif any("+all" in r.lower() for r in spf_records):
        findings.append(
            FindingResult(
                rule_id="dns-permissive-spf",
                hostname=domain,
                title="Permissive SPF Policy (+all)",
                category="email_auth",
                severity="high",
                cvss_score=7.1,
                summary=f"The SPF record for {domain} includes '+all', permitting any host to send mail.",
                impact="Email spoofing protections are effectively bypassed for recipients relying on SPF.",
                remediation="Replace '+all' with '-all' (strict fail) or '~all' (soft fail) after confirming legitimate mail senders.",
                evidence={"spf_records": spf_records},
            )
        )

    if not dmarc_records:
        findings.append(
            FindingResult(
                rule_id="dns-missing-dmarc",
                hostname=domain,
                title="Missing DMARC Policy",
                category="email_auth",
                severity="medium",
                cvss_score=5.3,
                summary=f"No DMARC TXT record was detected at _dmarc.{domain}.",
                impact="Domain impersonation and phishing attacks face weaker enforcement across receiving mail servers.",
                remediation="Create a TXT record at _dmarc." + domain + " starting with 'v=DMARC1; p=none; rua=mailto:security@" + domain + "' and progress to p=quarantine / p=reject.",
                evidence={"dmarc_records": dns_info.get("DMARC", [])},
            )
        )

    if not dns_info.get("CAA"):
        findings.append(
            FindingResult(
                rule_id="dns-missing-caa",
                hostname=domain,
                title="Missing CAA DNS Record",
                category="dns",
                severity="low",
                cvss_score=3.1,
                summary=f"No Certificate Authority Authorization (CAA) record is published for {domain}.",
                impact="Any publicly trusted certificate authority can issue TLS certificates for your domain unless restricted.",
                remediation="Add CAA DNS records specifying the exact CAs authorized to issue certificates (e.g., letsencrypt.org).",
                evidence={"caa_records": []},
            )
        )

    # TLS findings
    if not root_tls.get("available"):
        findings.append(
            FindingResult(
                rule_id="tls-unavailable",
                hostname=domain,
                title="HTTPS / TLS Not Available on Port 443",
                category="tls",
                severity="high",
                cvss_score=7.5,
                summary=f"Could not establish a TLS handshake with {domain}:443.",
                impact="Traffic to the root domain may be unencrypted or unreachable over HTTPS.",
                remediation="Enable TLS 1.2+ with a valid CA-issued certificate and redirect HTTP to HTTPS.",
                evidence={"error": root_tls.get("error")},
            )
        )
    else:
        if not root_tls.get("valid_chain"):
            findings.append(
                FindingResult(
                    rule_id="tls-invalid-certificate",
                    hostname=domain,
                    title="Invalid or Untrusted TLS Certificate",
                    category="tls",
                    severity="critical",
                    cvss_score=9.1,
                    summary=f"TLS certificate validation failed for {domain}.",
                    impact="Users see browser security warnings and connections are exposed to interception.",
                    remediation="Renew or reissue a valid certificate matching all served hostnames with a complete intermediate chain.",
                    evidence={"error": root_tls.get("error")},
                )
            )
        proto = root_tls.get("protocol") or ""
        if proto in ("TLSv1", "TLSv1.1", "SSLv3"):
            findings.append(
                FindingResult(
                    rule_id="tls-deprecated-protocol",
                    hostname=domain,
                    title=f"Deprecated TLS Protocol ({proto})",
                    category="tls",
                    severity="high",
                    cvss_score=7.4,
                    summary=f"{domain} negotiated deprecated protocol {proto}.",
                    impact="Legacy protocols contain known cryptographic weaknesses and fail modern compliance baselines.",
                    remediation="Disable SSLv3, TLS 1.0, and TLS 1.1; enforce TLS 1.2 and TLS 1.3 only.",
                    evidence={"protocol": proto},
                )
            )
        days = root_tls.get("days_remaining")
        if days is not None and days < 0:
            findings.append(
                FindingResult(
                    rule_id="tls-expired-cert",
                    hostname=domain,
                    title="TLS Certificate Expired",
                    category="tls",
                    severity="critical",
                    cvss_score=9.0,
                    summary=f"The TLS certificate for {domain} expired {abs(days)} day(s) ago.",
                    impact="Browsers block access to the site and API clients fail verification.",
                    remediation="Immediately renew the certificate and enable automated renewal.",
                    evidence={"not_after": root_tls.get("not_after"), "days_remaining": days},
                )
            )
        elif days is not None and days < 21:
            findings.append(
                FindingResult(
                    rule_id="tls-expiring-soon",
                    hostname=domain,
                    title="TLS Certificate Expiring Soon",
                    category="tls",
                    severity="medium",
                    cvss_score=5.0,
                    summary=f"The TLS certificate for {domain} expires in {days} day(s).",
                    impact="If renewal fails, the service will suffer an outage and trust warnings.",
                    remediation="Confirm automated renewal (ACME/managed TLS) and replace the certificate ahead of expiry.",
                    evidence={"not_after": root_tls.get("not_after"), "days_remaining": days},
                )
            )

    # HTTP security header findings
    if root_http.get("is_live"):
        headers = root_http.get("headers", {})
        header_checks = [
            (
                "hdr-missing-hsts",
                "strict-transport-security",
                "Missing HSTS Header",
                "medium",
                5.4,
                "Add 'Strict-Transport-Security: max-age=31536000; includeSubDomains'.",
            ),
            (
                "hdr-missing-csp",
                "content-security-policy",
                "Missing Content-Security-Policy Header",
                "medium",
                5.3,
                "Define a strict Content-Security-Policy restricting script, object, and frame sources.",
            ),
            (
                "hdr-missing-xfo",
                "x-frame-options",
                "Missing Clickjacking Protection (X-Frame-Options)",
                "low",
                3.8,
                "Set 'X-Frame-Options: DENY' (or CSP frame-ancestors 'none').",
            ),
            (
                "hdr-missing-xcto",
                "x-content-type-options",
                "Missing X-Content-Type-Options Header",
                "low",
                3.1,
                "Set 'X-Content-Type-Options: nosniff' to prevent MIME sniffing.",
            ),
            (
                "hdr-missing-referrer",
                "referrer-policy",
                "Missing Referrer-Policy Header",
                "low",
                2.6,
                "Set 'Referrer-Policy: strict-origin-when-cross-origin'.",
            ),
        ]
        for rule_id, hdr, title, sev, cvss, remediation in header_checks:
            if hdr not in headers:
                findings.append(
                    FindingResult(
                        rule_id=rule_id,
                        hostname=domain,
                        title=title,
                        category="http_headers",
                        severity=sev,  # type: ignore[arg-type]
                        cvss_score=cvss,
                        summary=f"The HTTP response from {root_http.get('url')} did not include the '{hdr}' header.",
                        impact="Reduced browser-side defense-in-depth against downgrade, XSS, framing, or data leakage attacks.",
                        remediation=remediation,
                        evidence={"url": root_http.get("url"), "observed_headers": headers},
                    )
                )

        if root_http.get("powered_by"):
            findings.append(
                FindingResult(
                    rule_id="disclosure-powered-by",
                    hostname=domain,
                    title="Technology Stack Disclosed via X-Powered-By",
                    category="disclosure",
                    severity="info",
                    cvss_score=0.0,
                    summary=f"Header X-Powered-By reveals '{root_http.get('powered_by')}'.",
                    impact="Helps attackers fingerprint framework versions faster.",
                    remediation="Remove or suppress the X-Powered-By response header at the server or reverse proxy.",
                    evidence={"x-powered-by": root_http.get("powered_by")},
                )
            )

        if not root_http.get("security_txt"):
            findings.append(
                FindingResult(
                    rule_id="disclosure-missing-security-txt",
                    hostname=domain,
                    title="Missing /.well-known/security.txt",
                    category="disclosure",
                    severity="info",
                    cvss_score=0.0,
                    summary=f"No valid RFC 9116 security.txt was found at https://{domain}/.well-known/security.txt.",
                    impact="Security researchers lack a standardized contact channel to report vulnerabilities responsibly.",
                    remediation="Publish /.well-known/security.txt with Contact, Expires, and Policy directives.",
                    evidence={"checked_url": f"https://{domain}/.well-known/security.txt"},
                )
            )

    # Exposed service port findings
    for p in root_ports:
        if p["severity"] in ("critical", "high", "medium"):
            findings.append(
                FindingResult(
                    rule_id=f"port-exposed-{p['port']}",
                    hostname=domain,
                    title=f"Exposed {p['service'].upper()} Service on Port {p['port']}",
                    category="exposed_service",
                    severity=p["severity"],
                    cvss_score=p["cvss"],
                    summary=f"TCP port {p['port']} ({p['service']}) accepted connections on {root_ips[0]}.",
                    impact="Publicly reachable administrative, file-sharing, or database ports significantly elevate breach risk.",
                    remediation="Restrict access with firewall rules/VPN/allowlists so only authorized internal networks can reach this port.",
                    evidence={"ip": root_ips[0], "port": p["port"], "service": p["service"]},
                )
            )

    # Passive CT-log subdomain inventory (strictly scoped to verified domain)
    subdomains = await discover_subdomains_ct(domain) if profile != "dns_tls" else []
    for sub in subdomains:
        try:
            sub_ips = await asyncio.to_thread(resolve_safe_public_ips, sub)
        except ValueError:
            continue
        if not sub_ips:
            continue
        sub_http = await probe_http(sub)
        assets.append(
            AssetResult(
                hostname=sub,
                asset_type="subdomain",
                ip_addresses=sub_ips,
                http_status=sub_http.get("status_code"),
                page_title=sub_http.get("title"),
                server_header=sub_http.get("server"),
                technologies=sub_http.get("technologies", []),
                is_live=bool(sub_http.get("is_live") or sub_ips),
            )
        )

    duration_ms = int((time.perf_counter() - started) * 1000)
    return {
        "domain": domain,
        "engine_used": "python-fastapi",
        "engine_version": "1.0.0",
        "risk_score": compute_risk_score(findings),
        "duration_ms": duration_ms,
        "assets": assets,
        "findings": findings,
        "raw_evidence": {
            "dns": dns_info,
            "tls": root_tls,
            "http": root_http,
            "open_ports": root_ports,
            "ct_subdomains_discovered": subdomains,
            "collected_at": datetime.now(timezone.utc).isoformat(),
        },
    }
