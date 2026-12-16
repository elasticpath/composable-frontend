import { describe, expect, test, vi } from "vitest"

const NOT_FOUND = new Error("NEXT_NOT_FOUND")

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw NOT_FOUND
  },
}))
vi.mock("../../styles/globals.css", () => ({}))

import RootLayout from "./layout"

const renderWithLocale = (lang: string) =>
  RootLayout({ children: "page", params: Promise.resolve({ lang }) })

describe("RootLayout", () => {
  test.each(["api", "_next", "favicon"])(
    "treats /%s as not found, because it is not a locale",
    async (segment) => {
      await expect(renderWithLocale(segment)).rejects.toBe(NOT_FOUND)
    },
  )

  test("renders the page under a supported locale", async () => {
    await expect(renderWithLocale("en-GB")).resolves.toBeDefined()
  })
})
