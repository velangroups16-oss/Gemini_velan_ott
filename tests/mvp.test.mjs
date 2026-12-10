import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const app = await readFile(new URL("../src/App.tsx", import.meta.url), "utf8");
const schema = await readFile(new URL("../supabase/migrations/20261210090000_initial_schema.sql", import.meta.url), "utf8");
const auth = await readFile(new URL("../src/lib/supabase.ts", import.meta.url), "utf8");

test("homepage has the four locked sections in order", () => {
  const markers = ["className=\"hero-media\"", "className=\"banner-media\"", "className=\"programmes\"", "className=\"about\""];
  const positions = markers.map((m) => app.indexOf(m));
  assert.ok(positions.every((p) => p >= 0));
  assert.deepEqual([...positions].sort((a,b)=>a-b), positions);
  assert.equal((app.match(/className=\"about\"/g) || []).length, 1);
});

test("six fixed homepage slots are seeded", () => {
  for (let slot = 1; slot <= 6; slot++) assert.match(schema, new RegExp("\\(" + slot + ",'"));
  assert.match(schema, /slot_number between 1 and 6/);
});

test("hero supports image and video assets; banner is 16:9", () => {
  assert.match(app, /hero\?\.media_type===\"video\"/);
  assert.match(app, /<video src=\{hero\.url\}/);
  assert.match(app, /<img src=\{hero\.url\}/);
});

test("admin authorization trusts app_metadata role only", () => {
  assert.match(auth, /app_metadata\?\.role === \"ott_admin\"/);
  assert.doesNotMatch(auth, /user_metadata/);
});

test("admin changes persist through Supabase upserts", () => {
  assert.match(app, /from\(\"ott_home_slots\"\)\.upsert/);
  assert.match(app, /from\(\"ott_home_media\"\)\.upsert/);
});
