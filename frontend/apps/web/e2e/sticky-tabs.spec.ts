import { expect, test } from "@playwright/test"

import { authenticate, mockApi } from "./fixtures"

test("feed tabs remain pinned while the timeline scrolls", async ({ page }) => {
  await authenticate(page)
  await mockApi(page, [
    ...Array.from({ length: 12 }, (_, index) => ({
      id: index + 10,
      userId: 2,
      postCategory: "NORMAL" as const,
      content: `Post number ${index + 1} with enough text to make the timeline scroll.`,
      createdAt: "2026-11-27T10:00:00Z",
      updatedAt: null,
      mediaId: null,
      repostOfId: null,
      parentId: null,
      viewCount: 5,
      likeCount: 1,
      dislikeCount: 0,
      commentCount: 0,
    })),
  ])
  await page.setViewportSize({ width: 390, height: 700 })
  await page.goto("/")

  const latestTab = page.getByRole("tab", { name: "Latest" })
  await page.evaluate(() => window.scrollTo(0, 1400))
  await expect(latestTab).toBeVisible()
  const box = await latestTab.boundingBox()
  expect(box?.y).toBeGreaterThanOrEqual(0)
  expect(box?.y).toBeLessThan(100)
})
