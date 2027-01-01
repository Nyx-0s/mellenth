"""Safety guardrails for Zero-Trust Sentinel.

Enforces the strict authorization boundary:
- FQDN-only domain validation (rejects IPs, localhost, internal TLDs, wildcards)
- SSRF protection blocking private, loopback, link-local, CGNAT, multicast, reserved IPs
- Constant-time shared-secret authentication between Next.js API and scanner
"""

from __future__ import annotations

import hmac
import ipaddress
import os
import re
import socket
from typing import List, Set

DOMAIN_RE = re.compile(
    r"^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$",
    re.IGNORECASE,
)

BLOCKED_SUFFIXES = (
    ".localhost",
    ".local",
    ".internal",
    ".lan",
    ".home.arpa",
    ".invalid",
    ".test",
    ".example",
)

BLOCKED_EXACT = {
    "localhost",
    "metadata.google.internal",
    "instance-data",
}

CGNAT_NET = ipaddress.ip_network("100.64.0.0/10")


def normalize_domain(raw: str) -> str:
    value = (raw or "").strip().lower().rstrip(".")
    if "://" in value or "/" in value or "?" in value or "#" in value or "@" in value:
        raise ValueError("Provide a bare domain name without protocol, path, or credentials.")
    if ":" in value:
        raise ValueError("Ports are not allowed in domain names.")
    if value.startswith("*."):
        raise ValueError("Wildcard domains are not supported; verify the root domain instead.")
    return value


def is_valid_public_domain(raw: str) -> bool:
    try:
        domain = normalize_domain(raw)
    except ValueError:
        return False
    if len(domain) > 253:
        return False
    if domain in BLOCKED_EXACT or any(domain.endswith(sfx) for sfx in BLOCKED_SUFFIXES):
        return False
    try:
        ipaddress.ip_address(domain)
        return False
    except ValueError:
        pass
    return bool(DOMAIN_RE.match(domain))


def is_safe_public_ip(ip_str: str) -> bool:
    try:
        addr = ipaddress.ip_address(ip_str)
    except ValueError:
        return False
    if addr.is_private or addr.is_loopback or addr.is_link_local or addr.is_multicast:
        return False
    if addr.is_reserved or addr.is_unspecified:
        return False
    if isinstance(addr, ipaddress.IPv4Address) and addr in CGNAT_NET:
        return False
    if isinstance(addr, ipaddress.IPv6Address) and addr.ipv4_mapped is not None:
        return is_safe_public_ip(str(addr.ipv4_mapped))
    return True


def resolve_safe_public_ips(hostname: str) -> List[str]:
    """Resolves A/AAAA records and returns only publicly routable IPs."""
    if not is_valid_public_domain(hostname):
        return []
    ips: Set[str] = set()
    try:
        infos = socket.getaddrinfo(hostname, None, proto=socket.IPPROTO_TCP)
        for info in infos:
            ip = info[4][0]
            if not is_safe_public_ip(ip):
                # Fail closed if a domain resolves to any internal/private address
                raise ValueError(f"Host {hostname} resolves to non-public address {ip}; blocked by SSRF policy.")
            ips.add(ip)
    except socket.gaierror:
        return []
    return sorted(ips)


def verify_bearer_secret(authorization_header: str | None) -> bool:
    expected = os.getenv("SCANNER_API_SECRET", "").strip()
    if not expected:
        return False
    if not authorization_header or not authorization_header.startswith("Bearer "):
        return False
    provided = authorization_header[len("Bearer "):].strip()
    return hmac.compare_digest(provided, expected)


def is_subdomain_of(candidate: str, root_domain: str) -> bool:
    c = candidate.strip().lower().rstrip(".")
    r = root_domain.strip().lower().rstrip(".")
    return c == r or c.endswith("." + r)
