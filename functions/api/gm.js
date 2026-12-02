// POST /api/gm — the AI Game Master. Runs on Cloudflare Pages Functions.
// The Anthropic API key lives only here (env.ANTHROPIC_API_KEY, a Pages secret).
// Response: newline-delimited JSON events
//   {"t":"text delta"} ... then {"done":true,"text":"<full json>","stop":"end_turn","model":"..."}
//   or {"error":"message","code":"..."}

import Anthropic from "@anthropic-ai/sdk";
import { TURN_SCHEMA, NARRATE_SCHEMA, SIM_SCHEMA, SUMMARY_SCHEMA, WORLD_SCHEMA } from "../_lib/schema.js";
import { GM_SYSTEM, NARRATOR_SYSTEM, SIM_SYSTEM, SUMMARY_SYSTEM, WORLD_SYSTEM } from "../_lib/prompts.js";

const MODELS = {
  "claude-opus-5-5": { fallbacks: true },
  "claude-sonnet-5-5": { fallbacks: true },
  "claude-haiku-5-5": { fallbacks: false },
};
const DEFAULT_MODEL = "claude-opus-5-5";
const EFFORTS = new Set(["low", "medium", "high"]);

const MODES = {
  turn: { system: GM_SYSTEM, schema: TURN_SCHEMA, max: 16000 },
  narrate: { system: NARRATOR_SYSTEM, schema: NARRATE_SCHEMA, max: 12000 },
  simulate: { system: SIM_SYSTEM, schema: SIM_SCHEMA, max: 12000 },
  summarize: { system: SUMMARY_SYSTEM, schema: SUMMARY_SCHEMA, max: 8000 },
  world: { system: WORLD_SYSTEM, schema: WORLD_SCHEMA, max: 16000 },
};

const MAX_CONTEXT_CHARS = 400_000;
const MAX_INPUT_CHARS = 8_000;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}

export async function onRequestPost({ request, env }) {
  if (env.ACCESS_CODE) {
    const code = request.headers.get("x-access-code") || "";
    if (code !== env.ACCESS_CODE) return json({ error: "This server needs an access code. Add it in Settings.", code: "access_code" }, 401);
  }

  const userKey = (request.headers.get("x-user-key") || "").trim();
  const allowUserKeys = env.ALLOW_USER_KEYS !== "false";
  const apiKey = env.ANTHROPIC_API_KEY || (allowUserKeys ? userKey : "");
  if (!apiKey) {
    return json({ error: "No AI provider is connected. Set ANTHROPIC_API_KEY on the server, or add your own key in Settings, or play in Demo Mode.", code: "not_configured" }, 503);
  }

  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid request body.", code: "bad_request" }, 400); }

  const mode = MODES[body.mode] ? body.mode : null;
  if (!mode) return json({ error: "Unknown mode.", code: "bad_request" }, 400);
  const context = typeof body.context === "string" ? body.context : "";
  const input = typeof body.input === "string" ? body.input : "";
  if (context.length > MAX_CONTEXT_CHARS || input.length > MAX_INPUT_CHARS) {
    return json({ error: "Request too large.", code: "too_large" }, 413);
  }
  const model = MODELS[body.model] ? body.model : (MODELS[env.GM_MODEL] ? env.GM_MODEL : DEFAULT_MODEL);
  const effort = EFFORTS.has(body.effort) ? body.effort : "medium";
  const cfg = MODES[mode];

  const userContent = mode === "turn"
    ? `${context}\n\n# PLAYER INPUT (this turn)\n${input}`
    : mode === "narrate" ? `${context}\n\n${input}`
    : `${context}${input ? `\n\n# REQUEST\n${input}` : ""}`;

  const params = {
    model,
    max_tokens: cfg.max,
    system: [{ type: "text", text: cfg.system, cache_control: { type: "ephemeral" } }],
    messages: [{ role: "user", content: userContent }],
    output_config: { effort, format: { type: "json_schema", schema: cfg.schema } },
  };
  if (MODELS[model].fallbacks) {
    params.betas = ["server-side-fallback-2026-07-01"];
    params.fallbacks = "default";
  }

  const client = new Anthropic({
    apiKey,
    maxRetries: 2,
    ...(env.ANTHROPIC_BASE_URL ? { baseURL: env.ANTHROPIC_BASE_URL } : {}),
  });

  const enc = new TextEncoder();
  const { readable, writable } = new TransformStream();
  const writer = writable.getWriter();
  const send = (obj) => writer.write(enc.encode(JSON.stringify(obj) + "\n"));

  (async () => {
    try {
      const stream = client.beta.messages.stream(params, { signal: request.signal });
      for await (const event of stream) {
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          await send({ t: event.delta.text });
        }
      }
      const msg = await stream.finalMessage();
      if (msg.stop_reason === "refusal") {
        await send({ error: "The Game Master declined to continue this scene. Try rephrasing, or use /retcon.", code: "refusal" });
      } else {
        const text = msg.content.filter((b) => b.type === "text").map((b) => b.text).join("");
        await send({ done: true, text, stop: msg.stop_reason, model: msg.model, usage: msg.usage ? { in: msg.usage.input_tokens, out: msg.usage.output_tokens, cached: msg.usage.cache_read_input_tokens || 0 } : null });
      }
    } catch (err) {
      await send(describeError(err));
    } finally {
      try { await writer.close(); } catch {}
    }
  })();

  return new Response(readable, {
    headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  });
}

function describeError(err) {
  if (err instanceof Anthropic.AuthenticationError) return { error: "The AI provider rejected the API key.", code: "auth" };
  if (err instanceof Anthropic.PermissionDeniedError) return { error: "This API key can't use the selected model.", code: "permission" };
  if (err instanceof Anthropic.RateLimitError) return { error: "The AI provider is rate limiting requests. Wait a moment and try again.", code: "rate_limit" };
  if (err instanceof Anthropic.BadRequestError) return { error: `The AI provider rejected the request: ${err.message}`, code: "bad_request" };
  if (err instanceof Anthropic.APIUserAbortError) return { error: "Request cancelled.", code: "aborted" };
  if (err instanceof Anthropic.APIConnectionError) return { error: "Couldn't reach the AI provider. Check the connection and try again.", code: "network" };
  if (err instanceof Anthropic.APIError) return { error: `AI provider error (${err.status ?? "?"}). Try again.`, code: "upstream" };
  return { error: "Unexpected server error. Try again.", code: "server" };
}

export function onRequestGet() {
  return json({ error: "Use POST." }, 405);
}
