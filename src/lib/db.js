// src/lib/db.js
function getServerDbConfig() {
  const url = process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  return { url, serviceKey };
}
async function queryTable(table, { method = "GET", params = "", body = null, prefer = "return=representation" } = {}) {
  const { url, serviceKey } = getServerDbConfig();
  const endpoint = `${url}/rest/v1/${table}${params ? `?${params}` : ""}`;
  const headers = { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json", Prefer: prefer };
  const opts = { method, headers };
  if (body !== null && method !== "GET" && method !== "DELETE") opts.body = JSON.stringify(body);
  const res = await fetch(endpoint, opts);
  const raw = await res.text();
  let parsed = null;
  try { parsed = raw ? JSON.parse(raw) : null; } catch (_) { parsed = raw; }
  if (!res.ok) {
    const err = new Error(`PostgreSQL error (${res.status}): ${typeof parsed === "string" ? parsed : JSON.stringify(parsed)}`);
    err.status = res.status;
    throw err;
  }
  return parsed;
}
async function logAudit(actor, actionType, resourceType, resourceId = "", summary = "", metadata = {}) {
  try {
    await queryTable("ott_admin_activity_logs", {
      method: "POST",
      body: {
        actor_user_id: actor && actor.id ? actor.id : null,
        actor_email: actor && actor.email ? actor.email : "",
        action_type: actionType, resource_type: resourceType,
        resource_id: String(resourceId || ""), summary: String(summary || "").slice(0, 500), metadata
      },
      prefer: "return=minimal"
    });
  } catch (_) { /* Non-blocking audit write */ }
}
module.exports = { queryTable, logAudit };