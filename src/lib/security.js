// src/lib/security.js
const RATE_BUCKETS = new Map();
function getAllowedOrigins() {
  const envList = (process.env.ALLOWED_ORIGINS || "").split(",").map((s) => s.trim()).filter(Boolean);
  if (process.env.PREVIEW_ORIGIN) envList.push(process.env.PREVIEW_ORIGIN.trim());
  if (process.env.NODE_ENV !== "production") envList.push("http://localhost:3000", "http://127.0.0.1:3000");
  return new Set(envList);
}
function isAllowedOrigin(origin) {
  if (!origin || typeof origin !== "string") return false;
  return getAllowedOrigins().has(origin.trim());
}
function applyCors(req, res) {
  const origin = req.headers && req.headers.origin;
  if (origin && isAllowedOrigin(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin.trim());
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, X-Idempotency-Key");
  res.setHeader("Access-Control-Max-Age", "600");
}
function applySecurityHeaders(res) {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' https: data: blob:; media-src 'self' https: blob:; connect-src 'self' https://*.supabase.co wss://*.supabase.co https://oauth2.googleapis.com https://www.googleapis.com https://sheets.googleapis.com; frame-ancestors 'none';");
}
function sanitizeText(val, maxLen = 2000) {
  if (typeof val !== "string") return "";
  let cleaned = val.replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "");
  cleaned = cleaned.replace(/<[^>]*>/g, "");
  cleaned = cleaned.replace(/on[a-z]+\s*=\s*(['"]).*?\1/gi, "");
  cleaned = cleaned.replace(/[\u0000-\u001F\u007F]/g, " ");
  return cleaned.trim().slice(0, maxLen);
}
function sanitizeColorHex(val, fallback) {
  if (typeof val !== "string") return fallback;
  const t = val.trim();
  if (/^#[0-9a-fA-F]{3,8}$/.test(t) || /^rgba?\([0-9,\s.]+\)$/.test(t)) return t;
  return fallback;
}
function sanitizeUrl(raw) {
  if (typeof raw !== "string") return "";
  const t = raw.trim();
  if (!t) return "";
  if (t.length > 2048) throw new Error("URL exceeds maximum length");
  if (/^(javascript|data|vbscript|file|blob):/i.test(t)) throw new Error("Disallowed URL protocol");
  if (t.startsWith("/")) return t;
  const parsed = new URL(t);
  if (parsed.protocol !== "https:") throw new Error("Only HTTPS URLs are permitted");
  return parsed.toString();
}
function parseJsonBody(req) {
  if (!req.body) return {};
  if (typeof req.body === "object") return req.body;
  if (typeof req.body === "string") return JSON.parse(req.body || "{}");
  return {};
}
function withinSizeLimit(req, maxBytes = 524288) {
  const cl = req.headers && req.headers["content-length"];
  if (cl && Number(cl) > maxBytes) return false;
  if (req.body) {
    const len = Buffer.byteLength(typeof req.body === "string" ? req.body : JSON.stringify(req.body), "utf8");
    if (len > maxBytes) return false;
  }
  return true;
}
function checkRateLimit(req, bucketName = "default", limit = 30, windowMs = 60000) {
  const ip = (req.headers && (req.headers["x-forwarded-for"] || req.headers["x-real-ip"])) || "local-client";
  const clientIp = String(ip).split(",")[0].trim();
  const key = `${bucketName}:${clientIp}`;
  const now = Date.now();
  const entry = RATE_BUCKETS.get(key) || { count: 0, resetAt: now + windowMs };
  if (now > entry.resetAt) { entry.count = 0; entry.resetAt = now + windowMs; }
  entry.count += 1;
  RATE_BUCKETS.set(key, entry);
  return entry.count <= limit;
}
module.exports = { isAllowedOrigin, applyCors, applySecurityHeaders, sanitizeText, sanitizeColorHex, sanitizeUrl, parseJsonBody, withinSizeLimit, checkRateLimit };