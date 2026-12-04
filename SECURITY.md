# Security Policy

## Supported Versions

| Version | Supported |
|---|---|
| 2.2.x (current) | ✅ |
| 2.1.x and below | ❌ |

## Reporting a Vulnerability

**Please do NOT open a public GitHub issue for security vulnerabilities.**

To report a security vulnerability:

1. Email: **info@sugu-kuru.co.jp**
2. Subject: `[SECURITY] SSW Compass vulnerability report`
3. Include:
   - Description of the vulnerability
   - Steps to reproduce
   - Potential impact
   - Any suggested mitigations (optional)

You will receive an acknowledgement within **48 hours** and a detailed response within **7 business days**.

## Security Considerations

### PII Protection

SSW Compass is designed to never process or retain personal identifiers:
- Residence card numbers, passport numbers, My Number, full names, and full dates of birth (`YYYY-MM-DD`) are **automatically blocked** before processing (`scrubInputForPII`)
- Cloud DLP provides a second detection layer (`minLikelihood=LIKELY`)
- Output sanitizer strips control characters before indirect prompt-injection filtering
- No personal data is stored in Vertex AI Search or application logs (hashes only in 7-year WORM audit logs)

### Authentication & Route Gating

- Public read-only 6 tools: anonymous (`auth: { type: "none" }`, no credentials required)
- Pro 3 tools (`prepare_document_package`, `submit_gyoseishoshi_approval`, `get_package_status`): JWT / OAuth scope step-up (`compass:draft` / `compass:approve`) with strict `exp` & non-empty `sub` validation + `gyoseishoshi_verified` HITL gate (`assertHitlGate`)
- Pro/billing/OAuth routes (`/pro*`, `/billing*`, `/oauth*`, `/.well-known/oauth-*`): disabled (`404`) by default unless `SSW_PRO_ROUTES_ENABLED="true"`; `/oauth/authorize` validates `redirect_uri` against an explicit origin allowlist
- Cloud Run prod: `INGRESS_TRAFFIC_INTERNAL_LOAD_BALANCER` behind Global HTTPS LB + Cloud Armor WAF (`ssw-waf-policy-prod`)

### UI & CSP Security

- All 8 MCP Apps UIs (`6` public + `2` Pro) enforce SHA-256 hash-based CSP (`default-src 'none'`, zero `unsafe-eval`), Trusted Types, DOMPurify, and `*.go.jp` / `mcp.ssw-compass.jp/pro` allowlisted link guards

### Infrastructure

- All production traffic via Global HTTPS LB + Cloud Armor WAF
- VPC egress with static NAT IP (`asia-northeast1`)
- No SSH access to production infrastructure
- WIF (Workload Identity Federation) for CI/CD — no long-lived credentials

## Disclosure Policy

We follow **responsible disclosure**:
- 90-day window to patch before public disclosure
- We will credit reporters in the release notes (unless they prefer anonymity)
- We will not take legal action against good-faith security researchers

## License

This security policy is part of the SSW Compass project, licensed under Apache-2.0 (`SUGUKURU CO., LTD.`).
