import { expect, test } from "@playwright/test"

import { authenticate, mockApi, post } from "./fixtures"

const phoneWidths = [320, 360, 390]

test("the feed has usable touch targets and no overflow at phone widths", async ({
  page,
}) => {
  await authenticate(page)
  await mockApi(page)
  await page.setViewportSize({ width: 390, height: 844 })

  for (const width of phoneWidths) {
    await page.setViewportSize({ width, height: 760 })
    await page.goto("/")

    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth
    )
    expect(overflow, `horizontal overflow at ${width}px`).toBeLessThanOrEqual(1)

    const actionNames = ["Reply", "Repost", "Like", "Dislike", "Quote post"]
    const actionBoxes = await Promise.all(
      actionNames.map((name) =>
        page.getByRole("button", { name, exact: true }).boundingBox()
      )
    )
    for (const box of actionBoxes) {
      expect(box?.width).toBeGreaterThanOrEqual(44)
      expect(box?.height).toBeGreaterThanOrEqual(44)
    }
    expect(
      new Set(actionBoxes.map((box) => Math.round(box?.y ?? 0))).size,
      `post actions should stay on one row at ${width}px`
    ).toBe(1)
  }
})

test("the whole card still opens its post on a phone", async ({ page }) => {
  await authenticate(page)
  await mockApi(page)
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto("/")

  const card = page.getByRole("article", { name: "Post by Sara Writer" })
  const box = await card.boundingBox()
  if (!box) throw new Error("Post card has no layout box")

  await card.click({ position: { x: box.width - 10, y: 10 } })

  await expect(page).toHaveURL(/\/post\/1$/)
  await expect(page.getByText("3 replies")).toBeVisible()
})

test("composer and search use the full phone viewport and remain dismissible", async ({
  page,
}) => {
  await authenticate(page)
  await mockApi(page)
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto("/")

  await page.getByRole("button", { name: /What's happening/ }).click()
  const composer = page.getByRole("dialog")
  const composerBox = await composer.boundingBox()
  expect(composerBox?.width).toBe(360)
  expect(composerBox?.height).toBe(740)
  await expect(
    composer.getByRole("button", { name: "Close composer" })
  ).toBeVisible()
  await composer.getByRole("button", { name: "Close composer" }).click()
  await expect(composer).toBeHidden()

  await page.getByRole("button", { name: "Search", exact: true }).click()
  const search = page.getByRole("dialog")
  const searchBox = await search.boundingBox()
  expect(searchBox?.width).toBe(360)
  expect(searchBox?.height).toBe(740)
  await search.getByRole("button", { name: "Close search" }).click()
  await expect(search).toBeHidden()
})

test("long right-to-left content cannot widen the phone layout", async ({
  page,
}) => {
  const longUrl = `https://example.com/${"very-long-segment-".repeat(12)}`
  await authenticate(page)
  await mockApi(page, [post(31, `این یک متن فارسی است.\n${longUrl}`)])
  await page.setViewportSize({ width: 320, height: 700 })
  await page.goto("/")

  const content = page.getByText(/این یک متن فارسی است/)
  await expect(content).toHaveAttribute("dir", "auto")
  expect(
    await content.evaluate((element) => getComputedStyle(element).direction)
  ).toBe("rtl")

  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth
  )
  expect(overflow).toBeLessThanOrEqual(1)
})

test("phone profile editing is full screen and avoids unsupported metadata", async ({
  page,
}) => {
  await authenticate(page)
  await mockApi(page)
  await page.setViewportSize({ width: 360, height: 740 })
  await page.goto("/profile")

  const profile = page.getByRole("region", { name: "Feri's profile" })
  await expect(profile.getByText("@feri")).toBeVisible()
  await expect(profile.getByText("Joined Sarv")).toHaveCount(0)

  await profile.getByRole("button", { name: "Edit profile" }).click()
  const editor = page.getByRole("dialog")
  const editorBox = await editor.boundingBox()
  expect(Math.round(editorBox?.width ?? 0)).toBe(360)
  expect(Math.round(editorBox?.height ?? 0)).toBe(740)
})
