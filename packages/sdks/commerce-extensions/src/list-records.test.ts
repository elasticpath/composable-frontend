import { describe, expect, it } from "vitest"
import {
  ListReadError,
  createCommerceExtensionsClient,
  iteratePages,
  iterateRecords,
  listCustomApiEntries,
} from "./index"
import type { CommerceExtensionsClientOptions } from "./index"

type Answer = (request: Request) => Response

const path = { "custom-api-id": "wishlists" }
const entries = Array.from({ length: 5 }, (_, index) => ({
  id: `entry-${index + 1}`,
  type: "wishlist_ext",
}))

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

const answerWithPage: Answer = (request) => {
  const query = new URL(request.url).searchParams
  const offset = Number(query.get("page[offset]"))
  const limit = Number(query.get("page[limit]"))
  return json(200, {
    data: entries.slice(offset, offset + limit),
    meta: { results: { total: entries.length, total_method: "exact" } },
  })
}

function clientThatAnswers(
  answers: Answer[],
  options: Partial<CommerceExtensionsClientOptions> = {},
) {
  const requests: string[] = []
  let minted = 0
  const client = createCommerceExtensionsClient({
    baseUrl: "https://useast.api.elasticpath.com",
    provider: async () => {
      minted += 1
      return { access_token: `token-${minted}` }
    },
    retry: { sleep: async () => {} },
    fetch: async (input, init) => {
      const request = new Request(input, init)
      const offset = new URL(request.url).searchParams.get("page[offset]")
      requests.push(`${request.headers.get("Authorization")} at ${offset}`)
      return answers[requests.length - 1]!(request)
    },
    ...options,
  })
  return { client, requests }
}

async function readError(source: AsyncIterable<unknown>) {
  try {
    for await (const _ of source);
  } catch (error) {
    return error
  }
}

describe("a list that is read with a generated function and client", () => {
  it("retries a page and renews the token between pages without losing a record", async () => {
    const { client, requests } = clientThatAnswers([
      answerWithPage,
      () => json(429, {}),
      answerWithPage,
      () => json(401, {}),
      answerWithPage,
    ])
    const ids: Array<string | undefined> = []

    for await (const entry of iterateRecords(listCustomApiEntries, {
      client,
      path,
      query: { "page[limit]": 2 },
    })) {
      ids.push(entry.id)
    }

    expect(ids).toEqual(["entry-1", "entry-2", "entry-3", "entry-4", "entry-5"])
    expect(requests).toEqual([
      "Bearer token-1 at 0",
      "Bearer token-1 at 2",
      "Bearer token-1 at 2",
      "Bearer token-1 at 4",
      "Bearer token-2 at 4",
    ])
  })

  it("throws a ListReadError with the status and body when the client is set to throw and to return only data", async () => {
    const body = { errors: [{ status: "400", title: "Invalid page offset" }] }
    const { client } = clientThatAnswers(
      [answerWithPage, () => json(400, body)],
      { config: { throwOnError: true, responseStyle: "data" } },
    )

    const error = await readError(
      iteratePages(listCustomApiEntries, {
        client,
        path,
        query: { "page[limit]": 2 },
      }),
    )

    expect(error).toBeInstanceOf(ListReadError)
    expect(error).toMatchObject({
      reason: "offset_limit",
      status: 400,
      body,
      offset: 2,
    })
  })

  it("throws a ListReadError with the cause when the network fails", async () => {
    const cause = new TypeError("fetch failed")
    const { client } = clientThatAnswers(
      [
        () => {
          throw cause
        },
      ],
      { retry: false },
    )

    const error = await readError(
      iterateRecords(listCustomApiEntries, { client, path }),
    )

    expect(error).toBeInstanceOf(ListReadError)
    expect(error).toMatchObject({
      reason: "request_failed",
      status: 0,
      offset: 0,
      cause,
    })
  })
})
