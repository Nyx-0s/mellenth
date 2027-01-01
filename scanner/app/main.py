"""FastAPI entrypoint for the Mellenth Zero-Trust Sentinel scanning engine."""

from __future__ import annotations

from fastapi import Depends, FastAPI, Header, HTTPException, status

from .checks import run_authorized_scan, verify_dns_txt, verify_http_well_known
from .models import ScanRequest, ScanResponse, VerifyRequest, VerifyResponse
from .safety import is_valid_public_domain, normalize_domain, verify_bearer_secret

app = FastAPI(
    title="Mellenth Zero-Trust Sentinel Scanner Engine",
    version="1.0.0",
    docs_url="/docs",
)


def require_auth(authorization: str | None = Header(default=None)) -> None:
    if not verify_bearer_secret(authorization):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing scanner authorization secret.",
        )


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok", "engine": "python-fastapi", "version": "1.0.0"}


@app.post("/verify", response_model=VerifyResponse, dependencies=[Depends(require_auth)])
async def verify_domain(req: VerifyRequest) -> VerifyResponse:
    try:
        domain = normalize_domain(req.domain)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if not is_valid_public_domain(domain):
        raise HTTPException(status_code=400, detail="Only valid public FQDNs can be verified.")

    if req.method == "dns_txt":
        ok, observed = verify_dns_txt(domain, req.token)
        detail = (
            f"Verified TXT record containing token for {domain}."
            if ok
            else f"Token not yet found in TXT records for _mellenth-verify.{domain} or {domain}."
        )
    else:
        ok, observed = await verify_http_well_known(domain, req.token)
        detail = (
            f"Verified HTTPS file at https://{domain}/.well-known/mellenth-verify.txt."
            if ok
            else f"Token not found at https://{domain}/.well-known/mellenth-verify.txt."
        )

    return VerifyResponse(
        verified=ok,
        domain=domain,
        method=req.method,
        detail=detail,
        observed_values=observed[:10],
    )


@app.post("/scan", response_model=ScanResponse, dependencies=[Depends(require_auth)])
async def scan_domain(req: ScanRequest) -> ScanResponse:
    # Hard authorization boundary: never scan unverified or unauthorized domains.
    if not req.verified or not req.authorized_at or not req.verification_token:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Refusing scan: domain must be explicitly verified and authorized.",
        )
    try:
        domain = normalize_domain(req.domain)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    if not is_valid_public_domain(domain):
        raise HTTPException(status_code=400, detail="Refusing scan: invalid or non-public domain.")

    if req.recheck_verification:
        if req.verification_method == "dns_txt":
            ok, _ = verify_dns_txt(domain, req.verification_token)
        else:
            ok, _ = await verify_http_well_known(domain, req.verification_token)
        if not ok:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Refusing scan: live ownership token re-verification failed.",
            )

    result = await run_authorized_scan(domain, profile=req.profile)
    return ScanResponse(**result)
