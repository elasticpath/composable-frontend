import "server-only"

import {
  client,
  createACustomApiEntry,
  deleteACustomEntry,
  getACustomEntry,
  iterateRecords,
  listCustomApiEntries,
  listCustomApis,
} from "@epcc-sdk/commerce-extensions"
import { SHARES_API_TYPE, SHARES_SLUG } from "../app/constants"
import { getServerAccessToken } from "./server-credentials"
import { serverKeyEnv } from "./server-key-env"
import { storeEndpoint } from "./store-client"
import type { ShareUnavailableReason } from "./messages"
import { missingServerKeyRequirements } from "./store-requirements"
import {
  SHARE_TOKEN_PATTERN,
  findShareByToken,
  type ShareEntry,
  type ShareStore,
} from "./shares"

export class SharesUnavailableError extends Error {
  constructor(readonly reason: ShareUnavailableReason) {
    super(`Shares are unavailable: ${reason}`)
    this.name = "SharesUnavailableError"
  }
}

let configured = false

function configureClient() {
  if (configured) return

  client.setConfig({ baseUrl: storeEndpoint() })
  client.interceptors.request.use(async (request) => {
    request.headers.set(
      "Authorization",
      `Bearer ${await getServerAccessToken()}`,
    )
    return request
  })

  configured = true
}

const ENTRY_ID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

let customApiId: string | undefined

async function resolveSharesCustomApiId(): Promise<string | undefined> {
  if (customApiId) return customApiId

  configureClient()

  const response = await listCustomApis({
    query: { filter: `eq(slug,${SHARES_SLUG})` },
  })

  if (response.error) {
    throw new SharesUnavailableError("unreachable")
  }

  customApiId = response.data?.data?.find(
    (customApi) => customApi.slug === SHARES_SLUG,
  )?.id

  return customApiId
}

export async function sharesCustomApiStatus(): Promise<
  "provisioned" | "missing" | "unreadable"
> {
  try {
    return (await resolveSharesCustomApiId()) ? "provisioned" : "missing"
  } catch {
    return "unreadable"
  }
}

function toShareEntry(entry: Record<string, unknown>): ShareEntry {
  return {
    id: String(entry.id),
    share_token: String(entry.share_token ?? ""),
    cart_id: String(entry.cart_id ?? ""),
    account_id: String(entry.account_id ?? ""),
    shared_at: String(entry.shared_at ?? ""),
  }
}

function createShareStore(customApiIdForStore: string): ShareStore {
  const path = { "custom-api-id": customApiIdForStore }

  return {
    async list(filter) {
      try {
        const entries: ShareEntry[] = []
        for await (const entry of iterateRecords(listCustomApiEntries, {
          path,
          query: { filter, sort: "created_at" },
        })) {
          entries.push(toShareEntry(entry))
        }
        return entries
      } catch (cause) {
        throw new Error("Failed to read share entries", { cause })
      }
    },

    async get(entryId) {
      if (!ENTRY_ID_PATTERN.test(entryId)) return null

      const response = await getACustomEntry({
        path: { ...path, "custom-api-entry-id": entryId },
      })

      if (response.error) {
        if (response.response?.status === 404) return null
        throw new Error("Failed to read a share entry")
      }

      return response.data?.data ? toShareEntry(response.data.data) : null
    },

    async create(values) {
      const response = await createACustomApiEntry({
        path,
        body: { data: { type: SHARES_API_TYPE, ...values } },
      })

      if (response.error || !response.data?.data) {
        throw new Error("Failed to create a share entry")
      }

      return toShareEntry(response.data.data)
    },

    async remove(entryId) {
      const response = await deleteACustomEntry({
        path: { ...path, "custom-api-entry-id": entryId },
      })

      if (response.error) {
        throw new Error("Failed to delete a share entry")
      }
    },
  }
}

export async function openShareStore(): Promise<ShareStore> {
  if (missingServerKeyRequirements(serverKeyEnv()).length > 0) {
    throw new SharesUnavailableError("no-server-key")
  }

  const id = await resolveSharesCustomApiId()

  if (!id) {
    throw new SharesUnavailableError("not-provisioned")
  }

  return createShareStore(id)
}

export async function lookupShareByToken(
  token: string,
): Promise<ShareEntry | null> {
  if (!SHARE_TOKEN_PATTERN.test(token)) {
    return null
  }

  return findShareByToken(await openShareStore(), token)
}
