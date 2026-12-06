import { chromium } from "@playwright/test"
import { mkdir } from "node:fs/promises"
import path from "node:path"
import { fileURLToPath } from "node:url"

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..")
const output = path.join(root, "docs/docs/assets/evaluation")
const webUrl = process.env.SARV_WEB_URL ?? "http://localhost:3000"
const apiUrl = process.env.SARV_LIVE_BASE_URL ?? "http://localhost:8080"

const knownTargets = ["feed", "analytics", "grafana"]
const onlyArg = process.argv.find((arg) => arg.startsWith("--only="))
const requested = onlyArg
  ? onlyArg.slice("--only=".length)
  : (process.env.SCREENSHOT_ONLY ?? knownTargets.join(","))
const targets = new Set(
  requested
    .split(",")
    .map((target) => target.trim())
    .filter(Boolean)
)

if (targets.size === 0) {
  throw new Error(
    `No screenshot targets selected. Use one of: ${knownTargets.join(", ")}`
  )
}
for (const target of targets) {
  if (!knownTargets.includes(target)) {
    throw new Error(
      `Unknown screenshot target "${target}". Use one of: ${knownTargets.join(", ")}`
    )
  }
}

await mkdir(output, { recursive: true })
const browser = await chromium.launch()
const desktop = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  deviceScaleFactor: 1,
})

if (targets.has("feed")) {
  const username = "docs-demo"
  const password = "DocsDemo123!"
  const registration = await fetch(`${apiUrl}/api/auth/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      username,
      password,
      confirmPassword: password,
      email: "docs-demo@example.com",
      displayName: "Docs Demo",
      gender: "RATHER_NOT_TO_SAY",
    }),
  })
  if (!registration.ok && registration.status !== 409) {
    throw new Error(`Could not prepare demo user: ${registration.status}`)
  }

  const feed = await desktop.newPage()
  await feed.goto(`${webUrl}/login`)
  await feed.getByLabel("Username").fill(username)
  await feed.getByLabel("Password").fill(password)
  await feed.getByRole("button", { name: "Sign in" }).click()
  await feed.waitForURL(`${webUrl}/`)
  await feed.locator("article").first().waitFor()
  await feed.waitForTimeout(750)
  await feed.screenshot({
    path: path.join(output, "web-feed.png"),
    fullPage: false,
  })
}

if (targets.has("analytics")) {
  const analytics = await desktop.newPage()
  await analytics.goto("http://localhost:3002/login")
  await analytics.getByLabel("Username").fill("admin")
  await analytics
    .getByLabel("Password")
    .fill(process.env.ANALYTICS_ADMIN_PASSWORD ?? "Analytics123!")
  await analytics.getByRole("button", { name: "Sign in" }).click()
  await analytics.getByRole("heading", { name: "Overview" }).waitFor()
  await analytics.locator(".ant-card").first().waitFor()
  await analytics.waitForTimeout(2_000)
  await analytics.screenshot({
    path: path.join(output, "analytics-dashboard.png"),
    fullPage: true,
  })
}

if (targets.has("grafana")) {
  const grafana = await desktop.newPage()
  await grafana.goto("http://localhost:3001/login")
  await grafana.locator('input[name="user"]').fill("admin")
  await grafana.locator('input[name="password"]').fill("admin")
  await grafana.getByRole("button", { name: /log in|sign in/i }).click()
  await grafana.waitForURL(/localhost:3001\/?/)
  await grafana.goto(
    "http://localhost:3001/d/wGgaPlciz/?orgId=1&from=now-1h&to=now&refresh=10s"
  )
  await grafana
    .getByText("PostgreSQL Exporter Quickstart and Dashboard", { exact: true })
    .first()
    .waitFor()
  await grafana.waitForTimeout(3_000)
  await grafana.screenshot({
    path: path.join(output, "grafana-postgres.png"),
    fullPage: false,
  })
}

await desktop.close()
await browser.close()
console.log(`Captured screenshots in ${output}`)
