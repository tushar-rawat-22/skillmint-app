// No CLI/account linking or deployment. Only packages an existing synthetic build.
import assert from "node:assert/strict";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
setTimeout(() => { console.error("NETLIFY_OFFLINE_PACKAGING=TIMEOUT"); process.exit(1); }, 30_000).unref();

async function main() {
  assert.equal(process.argv.length, 6);
  assert.equal(process.argv[2], "--app-dir");
  assert.equal(process.argv[4], "--adapter-dir");
  const root = realpathSync(resolve(process.argv[3]));
  const adapter = realpathSync(resolve(process.argv[5]));
  assert(!existsSync(resolve(root, ".git")), "REFUSE_WORKTREE");
  for (const file of [".env", ".env.local", ".env.production", ".env.production.local"]) assert(!existsSync(resolve(root, file)), "REFUSE_ENV_FILE");
  const metadata = JSON.parse(readFileSync(resolve(adapter, "package.json")));
  assert.equal(metadata.name, "@netlify/plugin-nextjs");
  assert.equal(metadata.version, "5.16.14");
  assert(existsSync(resolve(root, ".next/standalone")));
  // The reviewed onBuild hook only performs local filesystem packaging in this mode.
  globalThis.fetch = () => { throw new Error("OFFLINE_PACKAGING_EGRESS_DENIED"); };
  process.chdir(root);
  const { onBuild } = await import(pathToFileURL(resolve(adapter, "dist/index.js")));
  await onBuild({ constants: { IS_LOCAL: true, PUBLISH_DIR: resolve(root, ".next"), PACKAGE_PATH: "" }, featureFlags: {}, netlifyConfig: { build: { publish: ".next" }, functions: {}, headers: [], redirects: [] }, utils: { build: { failBuild() { throw new Error("ADAPTER_PACKAGING_FAILED"); } } } });
  console.log("NETLIFY_OFFLINE_PACKAGING=PASS");
}
main().catch(() => { console.error("NETLIFY_OFFLINE_PACKAGING=BLOCKED"); process.exit(1); });
