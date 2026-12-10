const { applyCors, applySecurityHeaders } = require("../src/lib/security");
module.exports = async (req, res) => {
  applyCors(req, res);
  applySecurityHeaders(res);
  if (req.method === "OPTIONS") return res.status(204).end();
  return res.status(200).json({
    ok: true,
    service: "velantv-complete-ott-platform",
    supabaseConfigured: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY),
    googleOAuthConfigured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    timestamp: new Date().toISOString(),
  });
};
