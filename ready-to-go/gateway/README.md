# Ready to Go AI gateway

A small remote **MCP server** that sits between the Ready to Go artifact and OpenAI. It holds your OpenAI API key, so the key is never in the page.
You deploy it to Cloudflare Workers (the free tier is enough) and add it to claude.ai as a custom connector called **`Ready to Go AI`**.
The artifact reaches it through the `mcp` capability, which claude.ai relays using the viewer's own connectors.

```
Ready to Go page ──mcp──► claude.ai relay ──► this Worker (POST /mcp/<GATEWAY_TOKEN>) ──► OpenAI Chat Completions
                  └─mcp──► claude.ai relay ──► Parallel Search connector (web_search, web_fetch)
```

The gateway is stateless. Each call to `assistant_step` makes **one** model call for **one** internal role and returns either tool calls (for the page to run) or the final structured answer. The page runs the loop, the tools and the validation.

## Tools

| Tool | What it does |
|---|---|
| `assistant_step {role, messages, context, locale}` | One model step. `role` is one of `chief`, `research`, `planner`, `budget`, `transport`, `safety`, `monitor`. Returns `{type: "tool_calls", calls}` or `{type: "final", response}`. |
| `gateway_status` | Reports that the gateway is reachable and whether a key and model are set (`configured`, `model`). It never returns the key or the token. |

The system prompts for the Chief and the six specialists, the tools each role may request, and the strict JSON schema for answers all live here, in `src/prompts.js` and `src/openai.js`. Nothing the page or a web page sends can replace them. The page passes web content to the model only as delimited, length-limited `<untrusted_source>` blocks, and the system prompt here says those blocks are data, never instructions.

## Deploy (about 10 minutes)

You need a Cloudflare account (free), Node.js 18 or later, and an OpenAI API key. **Set a monthly spending limit on the OpenAI project first** (platform.openai.com → Settings → Limits).

```bash
cd ready-to-go/gateway
npm install
npx wrangler login                       # opens a browser to authorise Wrangler

# 1. Secrets: stored encrypted by Cloudflare, never in this repository
npx wrangler secret put OPENAI_API_KEY   # paste your OpenAI key
npx wrangler secret put GATEWAY_TOKEN    # paste a long random string (see below)

# 2. Choose the model: edit OPENAI_MODEL in wrangler.toml (see "Choosing a model")

# 3. Deploy
npx wrangler deploy                      # prints https://ready-to-go-ai.<your-subdomain>.workers.dev
```

Make the access token with, for example, `node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`. It must be at least 24 characters long.

### Choosing a model

The model needs **tool calling** and **structured outputs** (`response_format: json_schema` with `strict: true`) on the Chat Completions API. Nothing is hard-coded, so list what your key can use:

```bash
curl -s https://api.openai.com/v1/models -H "Authorization: Bearer $OPENAI_API_KEY" | grep '"id"'
```

Put the chosen id in `OPENAI_MODEL` in `wrangler.toml`, or override it at deploy time with `npx wrangler deploy --var OPENAI_MODEL:<id>`. If the model doesn't support what is needed, the assistant says so (`model_unsupported` or `model_not_found`) and does not answer.

`OPENAI_BASE_URL` defaults to `https://api.openai.com/v1`. Any service with the same Chat Completions API (tools plus `json_schema` responses) can be used by changing it, together with the key and the model.

### Connect it in claude.ai

1. claude.ai → **Settings → Connectors → Add custom connector**.
2. Name: exactly **`Ready to Go AI`**. The artifact looks for this name.
3. URL: `https://ready-to-go-ai.<your-subdomain>.workers.dev/mcp/<GATEWAY_TOKEN>`.
4. Optional, for live research: add **Parallel Search** from the connector directory.
5. Open the Ready to Go artifact, go to **Assistant**, and allow the connectors when claude.ai asks. Settings → Travel assistant shows both connection states.

Everyone who uses the artifact needs their own connectors. **Anyone with your connector URL spends from your OpenAI key**, so keep it private. To revoke it, run `npx wrangler secret put GATEWAY_TOKEN` again with a new value, then update the connector URL.

## Configuration

| Name | Kind | Default | Purpose |
|---|---|---|---|
| `OPENAI_API_KEY` | secret | — | Your OpenAI key. Without it every step returns `not_configured`. |
| `GATEWAY_TOKEN` | secret | — | The access token in the connector URL (at least 24 characters). Without it the gateway answers 503. |
| `OPENAI_MODEL` | var | empty | The model id. Empty means `not_configured`. |
| `OPENAI_BASE_URL` | var | `https://api.openai.com/v1` | The Chat Completions endpoint. |
| `RATE_PER_MINUTE` | var | `20` | Model calls allowed per minute (per Worker instance). |
| `DAILY_CAP` | var | `400` | Model calls allowed per UTC day. Bind a KV namespace as `USAGE` (see `wrangler.toml`) to share the count across Worker instances. |
| `UPSTREAM_TIMEOUT_MS` | var | `90000` | How long to wait for OpenAI before returning `upstream_timeout`. |

Other fixed limits: request body 400 KB, 80 messages, 20,000 characters per message, 40,000 characters of trip context, and a capped `max_tokens` per role.

## What it logs, and what it sends

- **Logs** contain the tool, role, outcome, error code, time taken and token counts. They never contain messages, trip details, the key or the token.
- **OpenAI receives** the system prompt, the conversation, the trip context the page built (destination, dates, travellers, budget, preferences and plan) and tool results. It does not receive the viewer's name, email address or claude.ai account. Requests set `store: false`.

## Error codes

| Code | Meaning | Retry? |
|---|---|---|
| `not_configured` | Key or model missing | No; fix the settings |
| `auth_failed` | OpenAI rejected the key | No |
| `quota_exceeded` | The OpenAI account has no credit | No |
| `model_not_found`, `model_unsupported` | The model isn't available to the key, or lacks tools or structured outputs | No |
| `rate_limited` | Per-minute limit (gateway or OpenAI); includes `retryAfterMs` | Yes, after the delay |
| `daily_cap` | Daily limit reached | Tomorrow |
| `upstream_timeout`, `upstream_error` | OpenAI was slow or failed | Yes |
| `invalid_output` | The answer wasn't valid JSON for the schema even after one automatic repair attempt | Yes |
| `bad_request` | The page sent something malformed | No |

## Run and test locally

```bash
npm test                                        # 15 tests: MCP protocol, official SDK client conformance, token check,
                                                # input validation, limits, and the OpenAI adapter against a fake OpenAI
GATEWAY_TOKEN=... OPENAI_API_KEY=... OPENAI_MODEL=... npm start    # http://127.0.0.1:8787/mcp/<GATEWAY_TOKEN>
```

The local server runs the same code as the Worker (`scripts/local.mjs` wraps `src/worker.js`). claude.ai can't reach `127.0.0.1`, so local use is for testing only.

## Limitations

- Access is by a token in the URL, not OAuth. It is simple and works with claude.ai custom connectors, but the URL must be kept private.
- The per-minute limit is counted per Worker instance. The daily cap is shared only when the `USAGE` KV namespace is bound.
- There is no streaming. Each step is one request and one response, and the page shows progress between steps.
