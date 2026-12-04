# Contributing to SSW Compass

Thank you for your interest in contributing to SSW Compass (`SUGUKURU-CO-LTD/ssw-compass`).

## 言語 / Language / Bahasa

- Code comments, docs, and README: Japanese / English / Bahasa Indonesia (3-language rule)
- Commit messages: Conventional Commits (`feat`, `fix`, `docs`, `chore`, `refactor`, `test`; Japanese descriptions OK)
- Issues & PRs: Japanese or English

## 開発環境 / Setup

```bash
git clone https://github.com/SUGUKURU-CO-LTD/ssw-compass.git
cd ssw-compass
pnpm install
pnpm run build:ws       # shared-types -> ui-bridge -> 8 UIs -> CSP hashes -> server
pnpm run typecheck:ws   # all workspace packages
pnpm run test:ws        # all unit/integration tests
```

## ブランチ戦略 / Branching

- `main` — protected. PR + CI required.
- Feature: `feat/<area>-<description>`
- Hotfix: `hotfix/<description>`
- Docs: `docs/<description>`

## コード規約 / Code Standards

- TypeScript strict mode (`noUncheckedIndexedAccess: true`)
- Biome for lint/format (`pnpm exec biome check apps packages ui scripts`)
- No `any` — use `unknown` + type narrowing
- `process.env["KEY"]` index-access (ADR-008)
- Comments in 3 languages for public APIs
- Follow `AGENTS.md` §4 boundaries (never weaken `DISCLAIMER_BY_LANG`, `assertHitlGate`, `scrubInputForPII`, dual-protocol `protocolVersions`, or create `.cursor/mcp.json`)

## セキュリティ / Security

- PII handling changes require ADR (`.cursor/rules/security.mdc`)
- BLOCKING_TYPES changes require ADR
- Do not add `unsafe-eval` or `unsafe-inline` to any CSP
- Do not bypass `scrubInputForPII` or output sanitizer
- Do not open public issues for security vulnerabilities — email `info@sugu-kuru.co.jp`

## 法令 / Legal Compliance

- All responses must include `DISCLAIMER_BY_LANG[language]` verbatim
- L2 tools require `assertHitlGate` (ADR-014) — only `prepare_document_package`, `submit_gyoseishoshi_approval`, and `get_package_status` are authorized Pro tools
- No L4 tools (永久禁止)
- Primary sources only (`*.go.jp`, official ministry sites)

## PR チェックリスト / PR Checklist

- [ ] `pnpm run build:ws` passes (including `node scripts/compute-csp-hashes.mjs`)
- [ ] `pnpm run typecheck:ws` passes
- [ ] `pnpm run test:ws` passes
- [ ] `pnpm run check:submission` passes
- [ ] `terraform fmt -check -recursive infra/terraform/` clean (if TF changes)
- [ ] Disclaimer not removed or weakened
- [ ] No PII in test fixtures

## 法的免責 / Legal

All contributions are licensed under Apache-2.0.
By contributing, you agree that your contributions will be licensed under
the Apache License, Version 2.0.
