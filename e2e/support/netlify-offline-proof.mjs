// Synthetic generated-handler proof, NOT a Netlify CDN/edge emulator.
// Run only against a disposable, synthetic build; see docs/DEPLOYMENT.md.
import assert from "node:assert/strict";
import { readFileSync, existsSync, realpathSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import net from "node:net";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { crc32 } from "node:zlib";

const origin = "http://127.0.0.1:3100";
const provider = "http://127.0.0.1:54321";
const results = [];
let egressDenied = 0;
setTimeout(() => { console.error("NETLIFY_OFFLINE_PROOF=TIMEOUT"); process.exit(1); }, 30_000).unref();

function installNetworkGuard() {
  const connect = net.Socket.prototype.connect;
  net.Socket.prototype.connect = function (...args) {
    const normalized = Array.isArray(args[0]) ? args[0] : args;
    const options = normalized[0];
    const host = typeof options === "object" ? options.host : normalized[1];
    const port = typeof options === "object" ? options.port : options;
    if (host !== "127.0.0.1" || Number(port) !== 54321) {
      egressDenied++;
      throw new Error("OFFLINE_SOCKET_DENIED");
    }
    return Reflect.apply(connect, this, args);
  };
  syncBuiltinESMExports();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = new URL(typeof input === "string" || input instanceof URL ? input : input.url);
    if (url.origin === "http://127.0.0.1:54322") {
      return new Response(null, { status: 404 }); // Explicit cache-miss stub.
    }
    if (url.origin !== provider) {
      egressDenied++;
      throw new Error("OFFLINE_FETCH_DENIED");
    }
    return originalFetch(input, init);
  };
}

const ids = ["11111111-1111-4111-8111-111111111111", "22222222-2222-4222-8222-222222222222"];
function session(id) {
  const exp = Math.floor(Date.now() / 1000) + 3600;
  const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
  const token = `${encode({ alg: "HS256", typ: "JWT" })}.${encode({ sub: id, exp, role: "authenticated", aud: "authenticated" })}.synthetic`;
  const value = { access_token: token, refresh_token: "synthetic-only", token_type: "bearer", expires_at: exp, expires_in: 3600, user: { id } };
  return { token, cookie: `sb-127-auth-token=base64-${encode(value)}` };
}

function docx() {
  const entries = [
    ["[Content_Types].xml", '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'],
    ["_rels/.rels", '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'],
    ["word/document.xml", '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Synthetic TypeScript project.</w:t></w:r></w:p></w:body></w:document>'],
  ];
  const locals = [], centrals = [];
  let offset = 0;
  for (const [name, text] of entries) {
    const n = Buffer.from(name), data = Buffer.from(text), checksum = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50); local.writeUInt16LE(20, 4);
    local.writeUInt32LE(checksum, 14); local.writeUInt32LE(data.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(n.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6);
    central.writeUInt32LE(checksum, 16); central.writeUInt32LE(data.length, 20); central.writeUInt32LE(data.length, 24); central.writeUInt16LE(n.length, 28); central.writeUInt32LE(offset, 42);
    locals.push(local, n, data); centrals.push(central, n); offset += local.length + n.length + data.length;
  }
  const central = Buffer.concat(centrals), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50); end.writeUInt16LE(entries.length, 8); end.writeUInt16LE(entries.length, 10); end.writeUInt32LE(central.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, central, end]);
}

function syntheticPdf() {
  const stream = "BT /F1 12 Tf 72 720 Td (Synthetic TypeScript project.) Tj ET";
  const objects = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>", `<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`];
  let document = "%PDF-1.4\n";
  const offsets = [0];
  for (let i = 0; i < objects.length; i++) { offsets.push(Buffer.byteLength(document)); document += `${i + 1} 0 obj\n${objects[i]}\nendobj\n`; }
  const xref = Buffer.byteLength(document);
  document += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map((n) => `${String(n).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(document);
}

async function main() {
  assert.equal(process.argv.length, 4, "USAGE: node netlify-offline-proof.mjs --app-dir DISPOSABLE_BUILD");
  assert.equal(process.argv[2], "--app-dir");
  const root = realpathSync(resolve(process.argv[3]));
  assert(!existsSync(resolve(root, ".git")), "REFUSE_WORKTREE");
  for (const name of [".env", ".env.local", ".env.production", ".env.production.local"]) assert(!existsSync(resolve(root, name)), "REFUSE_ENV_FILE");
  assert.equal(process.env.NEXT_PUBLIC_SUPABASE_URL, provider);
  assert.equal(process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, "synthetic-reliability-publishable-key");
  assert.equal(process.env.SUPABASE_SECRET_KEY, "synthetic-local-key");
  assert.equal(process.env.NEXT_PUBLIC_APP_URL, origin);
  const generator = JSON.parse(readFileSync(resolve(root, ".netlify/functions-internal/___netlify-server-handler/___netlify-server-handler.json"))).config.generator;
  assert.equal(generator, "@netlify/plugin-nextjs@5.16.14");
  installNetworkGuard();
  await assert.rejects(fetch("https://example.invalid"), /OFFLINE_FETCH_DENIED/);
  assert.throws(() => net.connect({ host: "example.invalid", port: 443 }), /OFFLINE_SOCKET_DENIED/);
  assert.equal(egressDenied, 2);
  globalThis.netlifyBlobsContext = Buffer.from(JSON.stringify({ deployID: "000000000000000000000000", siteID: "synthetic", token: "synthetic", apiURL: "http://127.0.0.1:54322", edgeURL: "http://127.0.0.1:54322" })).toString("base64");
  process.chdir(root);
  const { default: handler } = await import(pathToFileURL(resolve(root, ".netlify/functions-internal/___netlify-server-handler/___netlify-server-handler.mjs")));
  const context = () => ({ account: { id: "synthetic" }, deploy: { id: "synthetic" }, site: { id: "synthetic" }, requestId: "synthetic", waitUntil() {} });
  const invoke = (path, options = {}) => handler(new Request(origin + path, { ...options, headers: { host: "127.0.0.1:3100", origin, ...options.headers } }), context());
  async function probe(name, action) {
    try { await action(); results.push({ name, verdict: "PASS" }); }
    catch (error) { results.push({ name, verdict: "FAIL", diagnostic: /^([A-Z_]+)(?:\n|$)/.exec(error.message)?.[1] ?? "ASSERTION_FAILED", ...(typeof error.actual === "number" ? { actualStatus: error.actual } : {}) }); }
  }
  await fetch(provider + "/__reset", { method: "POST" });
  for (const id of ids) await fetch(provider + "/rest/v1/account_personas", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ user_id: id, persona: "CANDIDATE" }) });
  const [a, b] = ids.map(session);
  await probe("concurrent-session-isolation", async () => {
    const responses = await Promise.all([a, b, a, b].map((s) => invoke("/upload", { headers: { cookie: s.cookie } })));
    for (let i = 0; i < responses.length; i++) {
      assert.equal(responses[i].status, 200);
      assert.match(responses[i].headers.get("cache-control"), /private/);
      assert.match(responses[i].headers.get("cache-control"), /no-store/);
      const text = await responses[i].text();
      assert(text.includes(ids[i % 2])); assert(!text.includes(ids[1 - i % 2]));
      assert(!responses[i].headers.get("set-cookie")?.includes((i % 2 ? a : b).token));
    }
  });
  await probe("session-does-not-survive-cookie-absence", async () => {
    const response = await invoke("/upload");
    assert.equal(response.status, 307, "ABSENT_COOKIE_STATUS");
    const destination = new URL(response.headers.get("location"), origin);
    assert.equal(destination.origin, origin, "ABSENT_COOKIE_ORIGIN");
    assert.equal(destination.pathname, "/login", "ABSENT_COOKIE_LOCATION");
    const text = await response.text();
    for (const id of ids) assert(!text.includes(id), "ABSENT_COOKIE_NO_OWNER");
  });
  const pdf = syntheticPdf();
  async function extract(bytes, name, type, options = {}) {
    const data = new FormData(); data.set("file", new Blob([bytes], { type }), name);
    return invoke("/api/resume/extract", { method: "POST", body: data, headers: { authorization: `Bearer ${a.token}`, ...options } });
  }
  for (const [name, bytes, type] of [["synthetic.pdf", pdf, "application/pdf"], ["synthetic.docx", docx(), "application/vnd.openxmlformats-officedocument.wordprocessingml.document"]]) {
    await probe(name + "-bounded-extraction", async () => {
      const response = await extract(bytes, name, type);
      assert.equal(response.status, 200); assert.match(response.headers.get("cache-control"), /no-store/);
      const body = await response.json(); assert.equal(typeof body.extractedText, "string"); assert(body.extractedText.trim().length > 0); assert(body.extractedText.length <= 250_000);
    });
  }
  await probe("cross-origin-denied", async () => { const r = await extract(Buffer.from("Synthetic"), "a.txt", "text/plain", { origin: "https://cross-origin.invalid" }); assert.equal(r.status, 403); assert.equal((await r.json()).code, "cross_origin_request"); });
  await probe("oversized-body-denied", async () => { const r = await extract(Buffer.alloc(4 * 1024 * 1024 + 1, 65), "a.txt", "text/plain"); assert.equal(r.status, 413); assert.equal((await r.json()).code, "file_too_large"); });
  await probe("missing-bearer-denied", async () => { const r = await extract(Buffer.from("Synthetic"), "a.txt", "text/plain", { authorization: "" }); assert.equal(r.status, 401); });
  await probe("proxy-packaged", async () => {
    const functions = JSON.parse(readFileSync(resolve(root, ".next/server/functions-config-manifest.json"))).functions;
    const edge = JSON.parse(readFileSync(resolve(root, ".netlify/edge-functions/manifest.json"))).functions;
    assert(functions["/_middleware"] && edge.some((entry) => entry.function === "___netlify-edge-handler-node-middleware" && entry.generator === generator), "PROXY_NOT_PACKAGED");
  });
  assert.equal(egressDenied, 2, "UNEXPECTED_EGRESS_ATTEMPT");
  console.log(JSON.stringify({ scope: "synthetic-generated-handler-cache-miss-stub", proxyRuntimeAcceptance: "NOT_TESTED", hostedAcceptance: "NOT_TESTED", results, externalEgressDenied: egressDenied }));
  process.exit(results.every((r) => r.verdict === "PASS") ? 0 : 1);
}

main().catch(() => { console.error("NETLIFY_OFFLINE_PROOF=BLOCKED_PREREQUISITE"); process.exit(1); });
