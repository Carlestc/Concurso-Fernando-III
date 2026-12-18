import test from "node:test";
import assert from "node:assert/strict";
import * as db from "../js/supabase.js";

test("admin login requires membership and authenticated changes use its token", async t => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; db.logout(); });
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    if (url.includes("/auth/")) return new Response(JSON.stringify({ access_token: "test-token" }));
    if (url.includes("game_admins")) return new Response(JSON.stringify([{ user_id: "admin" }]));
    return new Response(JSON.stringify([{ id: "bank" }]));
  };
  await db.login("admin@example.invalid", "not-a-real-password");
  await db.createBank("Historia");
  assert.equal(calls[2].options.headers.Authorization, "Bearer test-token");
  assert.deepEqual(JSON.parse(calls[2].options.body), { name: "Historia" });
  db.logout();
  await assert.rejects(db.createBank("Otro"), /Inicia sesión/);
});

test("non-admin and network failures are surfaced", async t => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; db.logout(); });
  globalThis.fetch = async url => new Response(JSON.stringify(
    url.includes("/auth/") ? { access_token: "test-token" } : []
  ));
  await assert.rejects(db.login("user@example.invalid", "not-a-real-password"), /no tiene permisos/);
  await assert.rejects(db.createBank("Otro"), /Inicia sesión/);
  globalThis.fetch = async () => { throw new TypeError("network"); };
  await assert.rejects(db.listBanks(), /No se pudo conectar/);
});

test("bulk import sends all questions in one authenticated request", async t => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; db.logout(); });
  const calls = [];
  globalThis.fetch = async (url, options) => {
    calls.push({ url, options });
    if (url.includes("/auth/")) return new Response(JSON.stringify({ access_token: "test-token" }));
    if (url.includes("game_admins")) return new Response(JSON.stringify([{ user_id: "admin" }]));
    return new Response(null, { status: 201 });
  };
  await db.login("admin@example.invalid", "not-a-real-password");
  const entries = [
    { question: "Uno", answer: "1", difficulty: "normal" },
    { question: "Dos", answer: "2", difficulty: "normal" }
  ];
  await db.createQuestions("bank-id", entries);
  assert.equal(calls.length, 3);
  assert.equal(calls[2].options.headers.Authorization, "Bearer test-token");
  assert.equal(calls[2].options.headers.Prefer, undefined);
  assert.deepEqual(JSON.parse(calls[2].options.body), entries.map(entry => ({ ...entry, bank_id: "bank-id" })));
});

test("bank lists use a stable order and reject malformed responses", async t => {
  const originalFetch = globalThis.fetch;
  t.after(() => { globalThis.fetch = originalFetch; });
  let requestUrl;
  globalThis.fetch = async url => {
    requestUrl = url;
    return new Response(JSON.stringify({ error: "unexpected" }));
  };
  await assert.rejects(db.listBanks(), /lista inesperada/);
  assert.match(requestUrl, /order=name\.asc,id\.asc/);
});
