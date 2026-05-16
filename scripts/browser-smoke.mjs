import { spawn } from "node:child_process";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const chromePath =
  process.env.CHROME_PATH || "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const baseUrl = process.env.SMOKE_BASE_URL || "http://localhost:3000";
const port = Number(process.env.SMOKE_CHROME_PORT || 9223);
const screenshotDir = process.env.SMOKE_SCREENSHOT_DIR;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchJson(url) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to fetch ${url}: ${response.status}`);
  return response.json();
}

async function waitForChrome() {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    try {
      return await fetchJson(`http://127.0.0.1:${port}/json/version`);
    } catch {
      await sleep(100);
    }
  }
  throw new Error("Chrome DevTools endpoint did not become ready.");
}

async function connect(wsUrl) {
  const ws = new WebSocket(wsUrl);
  const pending = new Map();
  let id = 0;

  await new Promise((resolve, reject) => {
    ws.addEventListener("open", resolve, { once: true });
    ws.addEventListener("error", reject, { once: true });
  });

  ws.addEventListener("message", (event) => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const { resolve, reject } = pending.get(message.id);
      pending.delete(message.id);
      if (message.error) reject(new Error(message.error.message));
      else resolve(message.result);
    }
  });

  function send(method, params = {}) {
    const callId = ++id;
    ws.send(JSON.stringify({ id: callId, method, params }));
    return new Promise((resolve, reject) => pending.set(callId, { resolve, reject }));
  }

  return { ws, send };
}

async function createBrowser() {
  const userDataDir = await mkdtemp(path.join(os.tmpdir(), "libraryops-smoke-"));
  const chrome = spawn(
    chromePath,
    [
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "about:blank"
    ],
    { stdio: "ignore" }
  );

  await waitForChrome();
  const pages = await fetchJson(`http://127.0.0.1:${port}/json/list`);
  const page = pages.find((item) => item.type === "page");
  if (!page?.webSocketDebuggerUrl) throw new Error("Chrome did not expose a page target.");
  const client = await connect(page.webSocketDebuggerUrl);
  await client.send("Page.enable");
  await client.send("Runtime.enable");
  await client.send("Network.enable");
  await client.send("Emulation.setDeviceMetricsOverride", {
    width: Number(process.env.SMOKE_VIEWPORT_WIDTH || 1440),
    height: Number(process.env.SMOKE_VIEWPORT_HEIGHT || 1000),
    deviceScaleFactor: 1,
    mobile: false
  });

  async function close() {
    client.ws.close();
    chrome.kill();
    await sleep(500);
    await rm(userDataDir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 });
  }

  return { ...client, close };
}

async function evalValue(client, expression) {
  const result = await client.send("Runtime.evaluate", {
    expression,
    returnByValue: true,
    awaitPromise: true
  });
  if (result.exceptionDetails) {
    throw new Error(result.exceptionDetails.text || "Runtime evaluation failed.");
  }
  return result.result.value;
}

async function goto(client, pathname) {
  await client.send("Page.navigate", { url: `${baseUrl}${pathname}` });
  await sleep(900);
}

async function screenshot(client, name) {
  if (!screenshotDir) return;
  await mkdir(screenshotDir, { recursive: true });
  const result = await client.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: true });
  await writeFile(path.join(screenshotDir, `${name}.png`), Buffer.from(result.data, "base64"));
}

async function text(client) {
  return evalValue(client, "document.body.innerText");
}

async function pathName(client) {
  return evalValue(client, "location.pathname");
}

async function navText(client) {
  return evalValue(client, "document.querySelector('nav')?.innerText ?? ''");
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function click(client, expression) {
  const clicked = await evalValue(client, expression);
  assert(clicked === true, `Click target not found: ${expression}`);
  await sleep(1200);
}

async function login(client, label) {
  await goto(client, "/login");
  await click(
    client,
    `(() => {
      const buttons = [...document.querySelectorAll('.demo-login-panel button')];
      const button = buttons.find((item) => item.innerText.toLowerCase().includes('${label}'));
      if (!button) return false;
      button.click();
      return true;
    })()`
  );
  assert(await pathName(client) === "/dashboard", `${label} login did not reach dashboard.`);
}

async function run() {
  const client = await createBrowser();
  try {
    await goto(client, "/login");
    let body = await text(client);
    assert(body.includes("Continue as admin"), "Local admin demo login is not visible.");
    assert(body.includes("Continue as user"), "Local user demo login is not visible.");

    await login(client, "user");
    await screenshot(client, "dashboard-user");
    body = await text(client);
    let nav = await navText(client);
    assert(body.includes("Circulation"), "User should see circulation.");
    assert(!nav.includes("Audit"), "User should not see audit navigation.");
    assert(!nav.includes("AI"), "User should not see AI navigation.");

    await goto(client, "/catalog?q=overdue");
    body = await text(client);
    assert(body.includes("Thinking in Systems"), "Overdue search should include the seeded overdue book.");
    assert(!body.includes("The Pragmatic Programmer"), "Overdue search should not include unrelated available books.");

    await goto(client, "/catalog?q=foundation series");
    await screenshot(client, "catalog-foundation-search");
    body = await text(client);
    assert(body.includes("Foundation"), "Foundation series search should find the seeded Foundation book.");

    await goto(client, "/catalog?q=batman");
    body = await text(client);
    assert(body.includes("Batman: The Long Halloween"), "Batman search should find the seeded Batman book.");

    await goto(client, "/catalog?q=batman");
    body = await text(client);
    assert(!body.includes("No catalog matches"), "Seeded Batman searches should not show the empty state.");

    await goto(client, "/catalog?q=zzzz-not-in-catalog");
    body = await text(client);
    assert(body.includes("No catalog matches"), "Unknown searches should show a clear empty state.");
    assert(body.includes("Show all catalog books"), "Empty searches should offer a way back to the full catalog.");

    await goto(client, "/circulation");
    await screenshot(client, "circulation-user");
    await click(
      client,
      `(() => {
        const button = document.querySelector('article form button.primary-button');
        if (!button) return false;
        button.click();
        return true;
      })()`
    );
    body = await text(client);
    assert(body.includes("My active loans"), "User circulation should show active loans after checkout.");
    await click(
      client,
      `(() => {
        const buttons = [...document.querySelectorAll('button.secondary-button')];
        const button = buttons.find((item) => item.innerText.includes('Check in'));
        if (!button) return false;
        button.click();
        return true;
      })()`
    );
    body = await text(client);
    assert(body.includes("My recent returns"), "User circulation should show recent returns after checkin.");

    await client.send("Network.clearBrowserCookies");
    await login(client, "admin");
    body = await text(client);
    nav = await navText(client);
    assert(nav.includes("AI"), "Admin should see AI navigation.");
    assert(nav.includes("Audit"), "Admin should see audit navigation.");

    await goto(client, "/catalog");
    body = await text(client);
    assert(body.includes("Add book"), "Admin should see add-book controls.");

    await goto(client, "/ai");
    body = await text(client);
    assert(body.includes("AI Cataloger"), "Admin should access AI Cataloger.");

    await goto(client, "/admin/audit");
    body = await text(client);
    assert(body.includes("CHECKOUT_COPY"), "Audit should include checkout events from the smoke test.");
    assert(body.includes("CHECKIN_COPY"), "Audit should include checkin events from the smoke test.");

    console.log("Browser smoke test passed.");
  } finally {
    await client.close();
  }
}

run().catch((error) => {
  console.error(error);
  process.exit(1);
});
