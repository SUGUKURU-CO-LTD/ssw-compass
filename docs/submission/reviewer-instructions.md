# Reviewer Instructions / 審査担当者向け手順

Japan Visa & SSW Compass (`v2.2.1`) is an independent, non-government public, anonymous MCP app for Japanese Specified Skilled Worker (特定技能 / SSW) procedure information grounded in public `*.go.jp` primary sources. It provides information only, does not provide legal advice (Administrative Scrivener Act §19), does not represent users as a gyoseishoshi, and does not accept personal identifiers.

## Test Endpoints

- MCP endpoint: `https://mcp.ssw-compass.jp/mcp` (aliases `https://mcp.ssw-compass.jp/v1/mcp` and root `https://mcp.ssw-compass.jp/` also accept Streamable HTTP MCP requests)
- Server Card: `https://mcp.ssw-compass.jp/.well-known/mcp.json` (and `/.well-known/mcp-server-card.json`)
- AI Catalog: `https://mcp.ssw-compass.jp/.well-known/ai-catalog.json`
- OpenAI manifest: `https://mcp.ssw-compass.jp/.well-known/ai-plugin.json`
- OpenAI challenge: `https://mcp.ssw-compass.jp/.well-known/openai-apps-challenge`
- OpenAPI document: `https://mcp.ssw-compass.jp/.well-known/openapi.json`
- Documentation (setup + example prompts): `https://mcp.ssw-compass.jp/docs`
- Privacy policy: `https://mcp.ssw-compass.jp/privacy`
- Terms of Service: `https://mcp.ssw-compass.jp/terms`
- Support contact: `info@sugu-kuru.co.jp` (`スグクル株式会社 / SUGUKURU CO., LTD.`)

## Expected Tool & UI Visibility

Anonymous `tools/list` returns exactly these 6 read-only tools, each paired with a `ui://compass/<feature>/1.0.0.html` MCP Apps UI and an A2UI v1.0 (`application/a2ui+json`) declarative payload on `content[1]`:

- `search_visa` (`ui://compass/search/1.0.0.html`)
- `classify_procedure` (`ui://compass/classify/1.0.0.html`)
- `get_deadline_timeline` (`ui://compass/timeline/1.0.0.html`)
- `list_visa_documents` (`ui://compass/checklist/1.0.0.html`)
- `validate_zairyu_compatibility` (`ui://compass/validate/1.0.0.html`)
- `list_law_updates` (`ui://compass/law-updates/1.0.0.html`)

The 3 Pro tools (with 2 Pro UIs `ui://compass/package/1.0.0.html` and `ui://compass/approval/1.0.0.html`) are contractual and gated. They are **not** shown to anonymous callers:

- `prepare_document_package`
- `submit_gyoseishoshi_approval`
- `get_package_status`

## Sample Prompts

Use prompts without names, card numbers, passport numbers, My Number, or full dates of birth (`YYYY-MM` only).

- Japanese: `技能実習2号を農業分野で良好に修了しました。特定技能1号・農業に切り替えるには、どの申請が必要ですか？試験免除になるかも教えてください。`
- English: `Show me the list of documents required for a Change of Status application to Specified Skilled Worker (i) in agriculture. If any documents can be omitted, please separate them out.`
- Bahasa Indonesia: `Saya ingin memeriksa tenggat pemberitahuan dan formulir saat rencana dukungan berubah. Tolong rangkum juga periode pemberitahuan berkala, waktu perpanjangan visa, dan batas kumulatif 5 tahun.`

Expected behavior: answers are grounded in `*.go.jp` official sources, include the standard disclaimer, and stay within information-only guidance.

## Origin & CORS Policy

`POST /mcp` (plus `/v1/mcp` and root `/`) and `OPTIONS /mcp` (plus `/v1/mcp` and `/`) accept requests from native MCP clients with no `Origin` header and from allowed web origins (`https://claude.ai`, `https://claude.com`, `https://console.anthropic.com`, `https://platform.claude.com`, `https://chatgpt.com`, `https://chat.openai.com`, `https://platform.openai.com`, `https://inspector.modelcontextprotocol.io`, `http://localhost:6274`, `http://127.0.0.1:6274`, `https://mcp.ssw-compass.jp`, `https://ssw-compass.jp`). `OPTIONS /mcp` permits `POST, OPTIONS` (and `POST, GET, DELETE, OPTIONS` when a browser preflight requests `Access-Control-Request-Method: GET` or `DELETE`) and `GET /mcp` / `DELETE /mcp` (and SSE-probing `GET /` with `Accept: text/event-stream` or `DELETE /`) return `405` with matching CORS headers (`Access-Control-Expose-Headers: MCP-Protocol-Version, Mcp-Session-Id, Retry-After, WWW-Authenticate`) for allowed origins so browser Streamable HTTP transports can probe SSE cleanly (while browser `GET /` redirects `302` to `/docs`). Other browser origins receive `403`. `/.well-known/*` and `/health` expose permissive `Access-Control-Allow-Origin: *` discovery headers.
