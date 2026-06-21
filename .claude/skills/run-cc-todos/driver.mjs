#!/usr/bin/env node
// Drives index.html in headless Chromium via Playwright.
//
// Usage:
//   node .claude/skills/run-cc-todos/driver.mjs           # full smoke + screenshots
//   node .claude/skills/run-cc-todos/driver.mjs <cmd>...  # individual steps (see CMDS)
//
// Screenshots land in /tmp/cc-shots/.

import { chromium } from "/opt/node22/lib/node_modules/playwright/index.mjs";
import { mkdirSync } from "node:fs";
import { resolve } from "node:path";

const SHOTS = "/tmp/cc-shots";
mkdirSync(SHOTS, { recursive: true });

const url = "file://" + resolve(process.cwd(), "index.html");

const browser = await chromium.launch({
  executablePath: "/opt/pw-browsers/chromium-1194/chrome-linux/chrome",
  args: ["--no-sandbox"],
});
const ctx = await browser.newContext({ viewport: { width: 700, height: 800 } });
const page = await ctx.newPage();

const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});

async function shot(name) {
  const path = `${SHOTS}/${name}.png`;
  await page.screenshot({ path });
  console.log(`shot → ${path}`);
}

async function nav() {
  await page.goto(url);
  await page.waitForSelector("#new-todo");
}

async function add(text) {
  await page.fill("#new-todo", text);
  await page.click(".btn-add");
}

async function toggle(text) {
  await page
    .locator("li", { hasText: text })
    .locator('input[type="checkbox"]')
    .click();
}

async function remove(text) {
  await page.locator("li", { hasText: text }).hover();
  await page.locator("li", { hasText: text }).locator(".btn-remove").click();
}

async function filter(name) {
  await page.click(`.filter[data-filter="${name}"]`);
}

async function theme() {
  await page.click("#theme-toggle");
  await page.waitForTimeout(250);
}

async function dump() {
  const items = await page
    .locator("#todo-list li")
    .evaluateAll((els) =>
      els.map((li) => ({
        text: li.querySelector(".todo-text")?.textContent ?? "",
        done: li.classList.contains("done"),
      })),
    );
  const count = await page.locator("#count").textContent();
  const t = await page.evaluate(() =>
    document.documentElement.getAttribute("data-theme"),
  );
  console.log(JSON.stringify({ items, count, theme: t }, null, 2));
}

const CMDS = { nav, add, toggle, remove, filter, theme, shot, dump };

async function smoke() {
  await nav();
  await shot("01-empty");

  await add("buy milk");
  await add("write report");
  await add("call dentist");
  await shot("02-three-items");

  await toggle("buy milk");
  await shot("03-one-done");

  await filter("active");
  await shot("04-filter-active");
  await filter("done");
  await shot("05-filter-done");
  await filter("all");

  await theme();
  await shot("06-dark");
  await theme();
  await shot("07-light-again");

  await remove("call dentist");
  await shot("08-after-remove");

  await dump();
}

try {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    await smoke();
  } else {
    await nav();
    for (let i = 0; i < args.length; i++) {
      const cmd = args[i];
      if (!CMDS[cmd]) throw new Error(`unknown cmd: ${cmd}`);
      const arity = CMDS[cmd].length;
      const a = args.slice(i + 1, i + 1 + arity);
      i += arity;
      await CMDS[cmd](...a);
    }
  }
  if (errors.length) {
    console.error("page errors:", errors);
    process.exitCode = 1;
  } else {
    console.log("OK");
  }
} finally {
  await browser.close();
}
