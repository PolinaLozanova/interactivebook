import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const matrix = JSON.parse(readFileSync(path.join(root, "src/layout/matrix.json"), "utf8"));
const snapshotPath = path.join(root, "src/layout/page-counts.snapshot.json");
const reportPath = path.join(root, "layout-report.md");

function argValue(name) {
  const inline = process.argv.find((arg) => arg.startsWith(`--${name}=`));
  if (inline) return inline.slice(name.length + 3);
  const index = process.argv.indexOf(`--${name}`);
  if (index >= 0) return process.argv[index + 1];
  return undefined;
}

const filters = (argValue("section") ?? "")
  .split(",")
  .map((item) => item.trim())
  .filter(Boolean);
const updateSnapshot = process.argv.includes("--update-snapshot");
const port = Number(argValue("port") ?? 5199);

function pad(value, width) {
  const text = String(value);
  return text.length >= width ? text : text + " ".repeat(width - text.length);
}

function pageLabel(page) {
  return page ? String(page) : "–";
}

function printTable(violations) {
  if (!violations.length) {
    console.log("No layout violations.");
    return;
  }
  const rows = violations.map((item) => [
    item.picked ? `${item.section} · pick` : item.section,
    String(item.size),
    String(item.width),
    pageLabel(item.page),
    item.rule,
  ]);
  const header = ["section", "size", "width", "page", "rule"];
  const widths = header.map((title, index) =>
    Math.max(title.length, ...rows.map((row) => row[index].length)),
  );
  const line = (cells) => cells.map((cell, index) => pad(cell, widths[index])).join("  ");
  console.log(line(header));
  console.log(widths.map((width) => "-".repeat(width)).join("  "));
  for (const row of rows) console.log(line(row));
}

function countsFrom(batches) {
  const counts = {};
  for (const batch of batches) {
    const byScale = (counts[String(batch.width)] ??= {});
    for (const result of batch.results) {
      if (result.picked) continue;
      const bySection = (byScale[String(result.scale)] ??= {});
      bySection[result.section] = result.pageCount;
    }
  }
  return counts;
}

function snapshotWarnings(next) {
  if (!existsSync(snapshotPath)) {
    if (filters.length && !updateSnapshot) {
      return ["No page-count snapshot yet. Run without --section to create one."];
    }
    writeFileSync(snapshotPath, `${JSON.stringify({ viewportHeight: matrix.height, counts: next }, null, 2)}\n`);
    return ["Wrote the page-count snapshot. The next run will warn if a count changes."];
  }
  const previous = JSON.parse(readFileSync(snapshotPath, "utf8"));
  const warnings = [];
  const widths = Object.keys(next).filter((width) => width !== String(matrix.quickWidth ?? ""));
  for (const width of [...widths].sort()) {
    const scales = new Set([
      ...Object.keys(previous.counts?.[width] ?? {}),
      ...Object.keys(next[width] ?? {}),
    ]);
    for (const scale of [...scales].sort()) {
      const before = previous.counts?.[width]?.[scale] ?? {};
      const after = next[width]?.[scale] ?? {};
      const sections = new Set([...Object.keys(before), ...Object.keys(after)]);
      for (const section of [...sections].sort()) {
        if (filters.length && !filters.some((item) => section === item || section.startsWith(`${item}#`))) {
          continue;
        }
        if (before[section] === after[section]) continue;
        warnings.push(
          `page count ${section} ${width}/${scale}: ${before[section] ?? "–"} → ${after[section] ?? "–"}`,
        );
      }
    }
  }
  if (updateSnapshot) {
    const merged = structuredClone(previous.counts ?? {});
    for (const [width, scales] of Object.entries(next)) {
      merged[width] ??= {};
      for (const [scale, sections] of Object.entries(scales)) {
        merged[width][scale] ??= {};
        Object.assign(merged[width][scale], sections);
      }
    }
    writeFileSync(
      snapshotPath,
      `${JSON.stringify({ viewportHeight: matrix.height, counts: merged }, null, 2)}\n`,
    );
  }
  return warnings;
}

function writeReport(batches, violations, warnings) {
  const lines = [
    "# Layout report",
    "",
    `Viewport height ${matrix.height}px. Spread only. 1024 and 1280 are measured in full. 1920 is compared with 1280.`,
    "",
    `Violations: ${violations.length}`,
    "",
  ];
  if (violations.length) {
    lines.push("| section | size | width | page | rule | detail |", "| --- | --- | --- | --- | --- | --- |");
    for (const item of violations) {
      const section = item.picked ? `${item.section} · pick` : item.section;
      lines.push(
        `| ${section} | ${item.size} | ${item.width} | ${pageLabel(item.page)} | ${item.rule} | ${item.detail.replaceAll("|", "/")} |`,
      );
    }
    lines.push("");
  }
  if (warnings.length) {
    lines.push("## Page counts", "");
    for (const warning of warnings) lines.push(`- ${warning}`);
    lines.push("");
  }
  const notes = batches.flatMap((batch) =>
    batch.results.filter((result) => result.note).map((result) => `${result.section} ${batch.width}/${result.scale}: ${result.note}`),
  );
  if (notes.length) {
    lines.push("## Notes", "");
    for (const note of notes) lines.push(`- ${note}`);
    lines.push("");
  }
  lines.push("## Pages", "");
  for (const batch of batches) {
    if (batch.sameAs) {
      lines.push(`### ${batch.width}px matches ${batch.sameAs}px`, "");
      continue;
    }
    lines.push(
      `### ${batch.width}px · page box ${batch.pageWidth}×${batch.pageHeight}`,
      "",
    );
    for (const result of batch.results) {
      if (result.picked) continue;
      lines.push(`#### ${result.section} · ${result.scale} · ${result.pageCount} pages`, "");
      lines.push("| spread | page | side | fill | reason |", "| --- | --- | --- | --- | --- |");
      for (const page of result.pages) {
        lines.push(
          `| ${page.spreadIndex} | ${page.index} | ${page.side} | ${page.fill}% | ${page.role === "plate" ? "plate · " : ""}${page.breakReason} |`,
        );
      }
      lines.push("");
    }
  }
  writeFileSync(reportPath, lines.join("\n"));
}

function portFree(target) {
  return new Promise((resolve) => {
    const server = createServer();
    server.once("error", () => resolve(false));
    server.once("listening", () => {
      server.close(() => resolve(true));
    });
    server.listen(target, "127.0.0.1");
  });
}

async function waitFor(url, child) {
  const started = Date.now();
  while (Date.now() - started < 30000) {
    if (child.exitCode != null) throw new Error("The dev server exited before the page was ready.");
    try {
      const response = await fetch(url);
      if (response.ok) return;
    } catch {
      /* still booting */
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(`Timed out waiting for ${url}`);
}

function stop(child) {
  if (!child || child.exitCode != null || child.pid == null) return;
  if (process.platform === "win32") {
    spawn("taskkill", ["/pid", String(child.pid), "/t", "/f"], { shell: true, stdio: "ignore" });
    return;
  }
  child.kill("SIGTERM");
}

function sameViolation(left, right) {
  return (
    left.section === right.section &&
    left.size === right.size &&
    left.width === right.width &&
    left.page === right.page &&
    left.rule === right.rule &&
    left.detail === right.detail
  );
}

async function main() {
  if (process.argv.includes("--help")) {
    console.log("npm run layout:check -- --section prologue --update-snapshot");
    return;
  }
  if (!(await portFree(port))) {
    throw new Error(`Port ${port} is already in use.`);
  }
  const server = spawn(
    "npx",
    ["vite", "--port", String(port), "--strictPort"],
    { cwd: root, shell: true, stdio: ["ignore", "pipe", "pipe"] },
  );
  let browser;
  try {
    const url = `http://127.0.0.1:${port}/layout.html`;
    await waitFor(url, server);
    const { chromium } = await import("playwright");
    try {
      browser = await chromium.launch({ channel: "chrome", headless: true });
    } catch {
      browser = await chromium.launch({ headless: true });
    }
    const page = await browser.newPage();
    page.setDefaultTimeout(180000);
    page.on("console", (message) => {
      const text = message.text();
      if (text.startsWith("[layout]")) console.log(text);
      else if (message.type() === "error" && !text.includes("Failed to load resource")) {
        console.log(text);
      }
    });
    page.on("pageerror", (error) => console.error(error.message));
    page.on("requestfailed", (request) => console.log(`failed ${request.url()}`));
    page.on("response", (response) => {
      if (response.status() >= 400) console.log(`${response.status()} ${response.url()}`);
    });
    await page.goto(url, { waitUntil: "networkidle", timeout: 60000 });
    await page.evaluate(() => document.fonts.ready);
    const known = await page.evaluate(() => window.__layout.sectionIds());
    const sectionIds = filters.length
      ? known.filter((id) => filters.some((item) => id === item || id.startsWith(`${item}#`)))
      : known;
    if (!sectionIds.length) {
      throw new Error(`No section matches ${filters.join(", ")}.`);
    }
    const measureWidth = async (width, quick) => {
      await page.setViewportSize({ width, height: matrix.height });
      console.log(`Measuring ${width}px · ${sectionIds.length} sections${quick ? " · quick" : ""}`);
      const pending = page.evaluate(
        async ({ ids, scales, viewport, quickCheck }) =>
          window.__layout.measure({
            sectionIds: ids,
            scales,
            width: viewport,
            quick: quickCheck,
          }),
        { ids: sectionIds, scales: matrix.scales, viewport: width, quickCheck: quick },
      );
      const started = Date.now();
      let settled;
      pending.then(
        (value) => {
          settled = { ok: true, value };
        },
        (error) => {
          settled = { ok: false, error };
        },
      );
      while (!settled) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        if (Date.now() - started > 600000) {
          throw new Error("Measurement stalled.");
        }
      }
      if (!settled.ok) {
        const status = await page.evaluate(() => document.querySelector("#status")?.textContent ?? "");
        writeFileSync(path.join(root, "layout-error.txt"), `${status}\n${settled.error?.stack ?? settled.error}\n`);
        throw settled.error;
      }
      return { width, quick, ...settled.value };
    };

    const batches = [];
    for (const width of matrix.widths) batches.push(await measureWidth(width, false));
    if (matrix.quickWidth && !matrix.widths.includes(matrix.quickWidth)) {
      const quick = await measureWidth(matrix.quickWidth, true);
      const wide = batches.find((batch) => batch.width === 1280) ?? batches.at(-1);
      const drift = [];
      if (wide && (quick.pageWidth !== wide.pageWidth || quick.pageHeight !== wide.pageHeight)) {
        drift.push({
          section: "*",
          size: 0,
          width: quick.width,
          page: 0,
          rule: "layout-drift",
          detail: `Page box ${quick.pageWidth}×${quick.pageHeight} does not match ${wide.width}px (${wide.pageWidth}×${wide.pageHeight}).`,
          picked: false,
        });
      }
      for (const result of quick.results) {
        const twin = wide?.results.find(
          (item) =>
            item.section === result.section &&
            item.scale === result.scale &&
            item.picked === result.picked,
        );
        if (!twin || twin.signature === result.signature) continue;
        drift.push({
          section: result.section,
          size: result.scale,
          width: quick.width,
          page: 0,
          rule: "layout-drift",
          detail: `${quick.width}px does not match ${wide.width}px${result.picked ? " after a choice" : ""}.`,
          picked: result.picked,
        });
      }
      quick.sameAs = drift.length ? undefined : wide?.width;
      quick.drift = drift;
      if (quick.sameAs) console.log(`${quick.width}px matches ${quick.sameAs}px.`);
      batches.push(quick);
    }

    const read = [];
    const picked = [];
    for (const batch of batches) {
      for (const result of batch.results) {
        const list = result.picked ? picked : read;
        list.push(...result.violations);
      }
    }
    const violations = [
      ...read,
      ...batches.flatMap((batch) => batch.drift ?? []),
      ...picked.filter(
        (item) => item.rule === "pick-reflow" || !read.some((other) => sameViolation(item, other)),
      ),
    ];
    const warnings = snapshotWarnings(countsFrom(batches));
    printTable(violations);
    for (const warning of warnings) console.log(`warn: ${warning}`);
    writeReport(batches, violations, warnings);
    console.log(`Report: ${reportPath}`);
    if (violations.length) process.exitCode = 1;
  } finally {
    await new Promise((resolve) => {
      const timer = setTimeout(resolve, 2000);
      browser?.close()?.then(
        () => {
          clearTimeout(timer);
          resolve();
        },
        () => resolve(),
      );
    });
    stop(server);
  }
  process.exit(process.exitCode ?? 0);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
