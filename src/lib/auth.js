// src/lib/auth.js
async function requireOttAdmin(req) {
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) return { ok: false, status: 500, error: "Supabase environment configuration missing" };
  const authHeader = req.headers && (req.headers.authorization || req.headers.Authorization);
  if (!authHeader || !authHeader.startsWith("Bearer ")) return { ok: false, status: 401, error: "Authentication required" };
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) return { ok: false, status: 401, error: "Missing bearer token" };
  try {
    const resp = await fetch(`${supabaseUrl}/auth/v1/user`, {
      method: "GET",
      headers: { Authorization: `Bearer ${token}`, apikey: supabaseAnonKey }
    });
    if (!resp.ok) return { ok: false, status: 401, error: "Session expired or invalid" };
    const user = await resp.json();
    const role = user && user.app_metadata ? user.app_metadata.role : null;
    if (role !== "ott_admin") return { ok: false, status: 403, error: "Forbidden: ott_admin role required" };
    return { ok: true, status: 200, user };
  } catch (_) {
    return { ok: false, status: 500, error: "Session verification error" };
  }
}
module.exports = { requireOttAdmin };