from __future__ import annotations

from typing import Any, Dict, List, Literal, Optional
from pydantic import BaseModel, Field


class VerifyRequest(BaseModel):
    domain: str
    token: str
    method: Literal["dns_txt", "http_well_known"] = "dns_txt"


class VerifyResponse(BaseModel):
    verified: bool
    domain: str
    method: str
    detail: str
    observed_values: List[str] = Field(default_factory=list)


class ScanRequest(BaseModel):
    domain: str
    verification_token: str
    verified: bool
    authorized_at: str
    profile: Literal["snapshot", "standard", "dns_tls"] = "standard"
    recheck_verification: bool = False
    verification_method: Literal["dns_txt", "http_well_known"] = "dns_txt"


class AssetResult(BaseModel):
    hostname: str
    asset_type: Literal["root_domain", "subdomain"]
    ip_addresses: List[str] = Field(default_factory=list)
    open_ports: List[Dict[str, Any]] = Field(default_factory=list)
    http_status: Optional[int] = None
    page_title: Optional[str] = None
    server_header: Optional[str] = None
    technologies: List[str] = Field(default_factory=list)
    tls_issuer: Optional[str] = None
    tls_expires_at: Optional[str] = None
    tls_protocol: Optional[str] = None
    is_live: bool = False


class FindingResult(BaseModel):
    rule_id: str
    hostname: str
    title: str
    category: Literal[
        "dns",
        "tls",
        "http_headers",
        "exposed_service",
        "subdomain",
        "disclosure",
        "email_auth",
    ]
    severity: Literal["critical", "high", "medium", "low", "info"]
    cvss_score: Optional[float] = None
    summary: str
    impact: str
    remediation: str
    evidence: Dict[str, Any] = Field(default_factory=dict)


class ScanResponse(BaseModel):
    domain: str
    engine_used: str = "python-fastapi"
    engine_version: str = "1.0.0"
    risk_score: int
    duration_ms: int
    assets: List[AssetResult]
    findings: List[FindingResult]
    raw_evidence: Dict[str, Any]
