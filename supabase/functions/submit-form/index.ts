import { createSupabaseContext } from "npm:@supabase/server";

const jsonHeaders = (origin: string) => ({
  "Content-Type": "application/json",
  "Access-Control-Allow-Origin": origin,
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

Deno.serve(async (req: Request) => {
  const configured = (Deno.env.get("ALLOWED_ORIGINS") ?? "http://localhost:5173")
    .split(",").map((x) => x.trim()).filter(Boolean);
  const origin = req.headers.get("origin") ?? "";
  if (!origin || !configured.includes(origin)) {
    return new Response(JSON.stringify({ error: "Origin not allowed" }), { status: 403, headers: { "Content-Type": "application/json" } });
  }
  const headers = jsonHeaders(origin);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return new Response(JSON.stringify({ error: "Method not allowed" }), { status: 405, headers });

  try {
    const declaredLength = Number(req.headers.get("content-length") ?? "0");
    if (declaredLength > 32_768) return new Response(JSON.stringify({ error: "Request too large" }), { status: 413, headers });
    const raw = await req.text();
    if (raw.length > 32_768) return new Response(JSON.stringify({ error: "Request too large" }), { status: 413, headers });
    const body = JSON.parse(raw);
    if (typeof body.website === "string" && body.website.trim()) {
      return new Response(JSON.stringify({ ok: true }), { status: 200, headers });
    }
    if (typeof body.form_id !== "string" || typeof body.idempotency_key !== "string" ||
        !/^[0-9a-f-]{36}$/i.test(body.idempotency_key) ||
        !body.values || typeof body.values !== "object" || Array.isArray(body.values)) {
      return new Response(JSON.stringify({ error: "Invalid form submission" }), { status: 400, headers });
    }

    const { data: ctx, error: authError } = await createSupabaseContext(req, { auth: "publishable" });
    if (authError || !ctx) return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers });

    const { data: form, error: formError } = await ctx.supabase
      .from("ott_form_definitions")
      .select("id, schema_json")
      .eq("id", body.form_id)
      .eq("is_published", true)
      .maybeSingle();
    if (formError || !form) return new Response(JSON.stringify({ error: "Form not found" }), { status: 404, headers });

    const fields = Array.isArray(form.schema_json?.fields) ? form.schema_json.fields : [];
    const clean: Record<string, string | boolean> = {};
    for (const field of fields) {
      if (!field || typeof field.name !== "string" || !/^[a-zA-Z0-9_-]{1,64}$/.test(field.name)) continue;
      const value = body.values[field.name];
      const empty = value === undefined || value === null || value === "";
      if (field.required && (empty || (field.type === "checkbox" && value !== true))) {
        return new Response(JSON.stringify({ error: "Please complete all required fields" }), { status: 400, headers });
      }
      if (empty) continue;
      if (field.type === "checkbox") {
        if (typeof value !== "boolean") return new Response(JSON.stringify({ error: "Invalid field value" }), { status: 400, headers });
        clean[field.name] = value;
      } else {
        if (typeof value !== "string" || value.length > 2000) return new Response(JSON.stringify({ error: "Invalid field value" }), { status: 400, headers });
        if (field.type === "email" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          return new Response(JSON.stringify({ error: "Enter a valid email address" }), { status: 400, headers });
        }
        clean[field.name] = value.trim();
      }
    }

    const { error: insertError } = await ctx.supabaseAdmin
      .from("ott_form_submissions")
      .insert({ form_id: form.id, payload: clean, idempotency_key: body.idempotency_key });
    if (insertError && insertError.code !== "23505") {
      return new Response(JSON.stringify({ error: "Could not save submission" }), { status: 500, headers });
    }
    return new Response(JSON.stringify({ ok: true, duplicate: insertError?.code === "23505" }), { status: 200, headers });
  } catch {
    return new Response(JSON.stringify({ error: "Invalid request" }), { status: 400, headers });
  }
});
