from app.checks import compute_risk_score
from app.models import FindingResult
from app.safety import (
    is_safe_public_ip,
    is_subdomain_of,
    is_valid_public_domain,
    normalize_domain,
)


def test_valid_public_domains():
    assert is_valid_public_domain("mellenth.tech")
    assert is_valid_public_domain("app.example-corp.co.in")
    assert not is_valid_public_domain("localhost")
    assert not is_valid_public_domain("service.local")
    assert not is_valid_public_domain("127.0.0.1")
    assert not is_valid_public_domain("192.168.1.10")
    assert not is_valid_public_domain("*.mellenth.tech")
    assert not is_valid_public_domain("https://mellenth.tech/login")
    assert not is_valid_public_domain("internal.test")
    assert normalize_domain("  MELLENTH.TECH. ") == "mellenth.tech"


def test_ssrf_ip_blocking():
    assert not is_safe_public_ip("127.0.0.1")
    assert not is_safe_public_ip("10.0.0.5")
    assert not is_safe_public_ip("172.16.0.1")
    assert not is_safe_public_ip("192.168.1.1")
    assert not is_safe_public_ip("169.254.169.254")
    assert not is_safe_public_ip("100.64.0.10")
    assert not is_safe_public_ip("::1")
    assert not is_safe_public_ip("fe80::1")
    assert is_safe_public_ip("93.184.216.34")
    assert is_safe_public_ip("1.1.1.1")


def test_subdomain_scope():
    assert is_subdomain_of("api.mellenth.tech", "mellenth.tech")
    assert is_subdomain_of("mellenth.tech", "mellenth.tech")
    assert not is_subdomain_of("evil-mellenth.tech", "mellenth.tech")
    assert not is_subdomain_of("mellenth.tech.attacker.com", "mellenth.tech")


def test_risk_score_calculation():
    findings = [
        FindingResult(
            rule_id="r1",
            hostname="mellenth.tech",
            title="Test Critical",
            category="tls",
            severity="critical",
            summary="s",
            impact="i",
            remediation="r",
        ),
        FindingResult(
            rule_id="r2",
            hostname="mellenth.tech",
            title="Test Medium",
            category="http_headers",
            severity="medium",
            summary="s",
            impact="i",
            remediation="r",
        ),
    ]
    assert compute_risk_score(findings) == 67
    assert compute_risk_score([]) == 100
