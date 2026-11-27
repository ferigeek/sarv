import { expect, test } from "@playwright/test"

import { authenticate, mockApi, post } from "./fixtures"

test("signed-out visitors are redirected to login", async ({ page }) => {
  await mockApi(page)
  await page.goto("/")
  await expect(
    page.getByRole("heading", { name: "Sign in to Sarv" })
  ).toBeVisible()
  await expect(page).toHaveURL(/\/login$/)
})

test("a user can sign in and read the feed", async ({ page }) => {
  await mockApi(page)
  await page.goto("/login")
  await page.getByLabel("Username").fill("feri")
  await page.getByLabel("Password").fill("password1")
  await page.getByRole("button", { name: "Sign in" }).click()

  await expect(page.getByRole("heading", { name: "Home" })).toBeVisible()
  await expect(page.getByText("A calm corner of the internet.")).toBeVisible()
  await expect(page.getByText("Sara Writer")).toBeVisible()
  await expect(page).toHaveURL("/")
})

test("feed tabs switch to the latest timeline", async ({ page }) => {
  await authenticate(page)
  await mockApi(page, [post(2, "Newest timeline post")])
  await page.goto("/")

  await page.getByRole("tab", { name: "Latest" }).click()
  await expect(page.getByRole("tab", { name: "Latest" })).toHaveAttribute(
    "aria-selected",
    "true"
  )
  await expect(page.getByText("Newest timeline post")).toBeVisible()
})

test("the composer publishes and refreshes the feed", async ({ page }) => {
  await authenticate(page)
  await mockApi(page)
  await page.goto("/")

  await page.getByRole("button", { name: /What's happening/ }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByPlaceholder("What's happening?").fill("A fresh post")
  await dialog.getByRole("button", { name: "Post" }).click()

  await expect(dialog).toBeHidden()
})

test("the mobile shell is usable without horizontal overflow", async ({
  page,
}) => {
  await authenticate(page)
  await mockApi(page)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/")

  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible()
  await expect(
    page.getByRole("link", { name: "Home", exact: true })
  ).toBeVisible()
  await expect(page.getByRole("button", { name: "Create post" })).toBeVisible()

  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth
  )
  expect(overflow).toBeLessThanOrEqual(1)
})

test("dark mode can be selected from the account menu", async ({ page }) => {
  await authenticate(page)
  await mockApi(page)
  await page.goto("/")

  await page.getByRole("button", { name: /Feri/ }).click()
  await page.getByRole("menuitem", { name: "Dark" }).click()
  await expect(page.locator("html")).toHaveClass(/dark/)
})
