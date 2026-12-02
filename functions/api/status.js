// GET /api/status — tells the client whether an AI provider is configured (never reveals the key).
export function onRequestGet({ env }) {
  return new Response(JSON.stringify({
    server_key: Boolean(env.ANTHROPIC_API_KEY),
    user_keys_allowed: env.ALLOW_USER_KEYS !== "false",
    access_code_required: Boolean(env.ACCESS_CODE),
    default_model: env.GM_MODEL || "claude-opus-5-5",
    models: ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"],
    images: false,
  }), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
