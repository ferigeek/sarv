import { expect, test } from "@playwright/test"

const WEB_URL = process.env.SARV_WEB_URL ?? "http://localhost:3000"
const PASSWORD = "LiveTest123!"

test("register, publish a post, and react through the real web client", async ({
  page,
}) => {
  const username = `e2e-ui-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`
  const content = `UI live post ${Date.now()}`

  await page.goto(`${WEB_URL}/register`)
  await page.getByLabel("Username").fill(username)
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD)
  await page.getByLabel("Confirm password").fill(PASSWORD)
  await page.getByLabel("Email").fill(`${username}@example.com`)
  await page.getByLabel("Display name").fill(`UI ${username}`)
  await page.getByRole("button", { name: "Continue" }).click()
  await page.getByRole("button", { name: "Skip for now" }).click()

  await expect(page).toHaveURL(`${WEB_URL}/`)
  await page.getByRole("button", { name: /What's happening/ }).click()
  const composer = page.getByRole("dialog")
  await composer.getByPlaceholder("What's happening?").fill(content)
  await composer.getByRole("button", { name: "Post", exact: true }).click()

  await expect(page.getByText(content)).toBeVisible()
  const card = page.locator("article").filter({ hasText: content })
  const likeButton = card.getByRole("button", { name: "Like", exact: true })
  await likeButton.click()
  await expect(likeButton).toHaveClass(/text-primary/)
})
