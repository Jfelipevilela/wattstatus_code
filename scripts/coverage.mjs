import { spawnSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import istanbul from "istanbul-lib-instrument";
import coverage from "istanbul-lib-coverage";
import report from "istanbul-lib-report";
import reports from "istanbul-reports";

// Tests use both Vite SSR and TypeScript in memory (including data: URLs).
// Instrument a disposable copy before either loader sees the source.
const work = mkdtempSync(resolve(".coverage-"));
const map = coverage.createCoverageMap({});
try {
  for (const file of ["src", "tests", "package.json", "vite.config.ts", "tsconfig.json",
    "tsconfig.app.json", "tsconfig.node.json", "backend/src", "public/geography"]) {
    cpSync(file, join(work, file), { recursive: true });
  }
  for (const name of readdirSync("src", { recursive: true })) {
    if (!/\.[jt]sx?$/.test(name) || name.endsWith(".d.ts")) continue;
    const path = resolve("src", name);
    const instrument = istanbul.createInstrumenter({
      esModules: true,
      parserPlugins: name.endsWith("x") ? ["typescript", "jsx"] : ["typescript"],
    });
    const code = instrument.instrumentSync(readFileSync(path, "utf8"), path);
    map.addFileCoverage(instrument.lastFileCoverage());
    writeFileSync(join(work, "src", name), code);
  }

  // Each node:test child writes only its own counters.
  writeFileSync(join(work, "collect.cjs"), `
    const fs = require("node:fs");
    process.on("exit", () => {
      fs.writeFileSync("counts-" + process.pid + ".json", JSON.stringify(globalThis.__coverage__ ?? {}));
    });
  `);
  const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
  const [runtime, ...args] = scripts.test.split(/\s+/);
  if (runtime !== "node") throw new Error("Expected a node:test command");
  const result = spawnSync(process.execPath, ["--require", "./collect.cjs", ...args], {
    cwd: work, stdio: "inherit",
  });
  if (result.error) throw result.error;
  const files = readdirSync(work).filter(name => /^counts-\d+\.json$/.test(name));
  if (!files.length) throw new Error("No coverage records");
  for (const file of files) map.merge(JSON.parse(readFileSync(join(work, file), "utf8")));
  const ctx = report.createContext({ dir: resolve("coverage"), coverageMap: map });
  for (const format of ["html", "json-summary", "lcovonly", "text-summary"]) {
    reports.create(format).execute(ctx);
  }
  process.exitCode = result.status ?? 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}
