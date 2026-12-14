import { describe, expect, test, vi } from "vitest"

const NOT_FOUND = new Error("NEXT_NOT_FOUND")
const notFound = vi.fn(() => {
  throw NOT_FOUND
})

vi.mock("next/navigation", () => ({
  notFound: () => notFound(),
}))

import UnmatchedPath from "./page"

describe("UnmatchedPath", () => {
  test("renders the store not-found page for any unmatched path", () => {
    expect(() => UnmatchedPath()).toThrow(NOT_FOUND)
    expect(notFound).toHaveBeenCalledTimes(1)
  })
})
