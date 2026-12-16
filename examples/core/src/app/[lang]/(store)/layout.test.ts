import { createElement, Fragment, ReactNode } from "react"
import { renderToReadableStream } from "react-dom/server"
import { beforeEach, describe, expect, test, vi } from "vitest"

const NOT_FOUND = new Error("NEXT_NOT_FOUND")
const getStoreInitialState = vi.hoisted(() => vi.fn(async () => ({})))

vi.mock("next/navigation", () => ({
  notFound: () => {
    throw NOT_FOUND
  },
}))
vi.mock("next/font/local", () => ({ default: () => ({ variable: "inter" }) }))
vi.mock("src/lib/get-store-initial-state", () => ({ getStoreInitialState }))
vi.mock("src/lib/create-elastic-path-client", () => ({
  createElasticPathClient: () => ({}),
}))
vi.mock("../providers", () => ({
  Providers: ({ children }: { children: ReactNode }) =>
    createElement(Fragment, null, children),
}))
vi.mock("src/components/header/Header", () => ({ default: () => "header" }))
vi.mock("src/components/footer/Footer", () => ({ default: () => "footer" }))
vi.mock("src/components/toast/toaster", () => ({ Toaster: () => null }))

import StoreLayout from "./layout"

const layoutFor = (lang: string, children: ReactNode) =>
  StoreLayout({ children, params: Promise.resolve({ lang }) })

function MissingPage(): never {
  throw NOT_FOUND
}

describe("StoreLayout", () => {
  beforeEach(() => {
    getStoreInitialState.mockClear()
  })

  test("sends nothing before a missing page is known, so the response can be a 404", async () => {
    const layout = await layoutFor("en", createElement(MissingPage))

    await expect(
      renderToReadableStream(layout, { onError: () => {} }),
    ).rejects.toBe(NOT_FOUND)
  })

  test("wraps the page in the header and footer", async () => {
    const stream = await renderToReadableStream(await layoutFor("fr", "page"))
    const html = await new Response(stream).text()

    expect(html).toContain('<html lang="fr"')
    expect(html).toMatch(/header.*<main>page<\/main>.*footer/)
  })

  test("loads no store data for a path that is not under a locale", async () => {
    await expect(layoutFor("api", "page")).rejects.toBe(NOT_FOUND)
    expect(getStoreInitialState).not.toHaveBeenCalled()
  })
})
