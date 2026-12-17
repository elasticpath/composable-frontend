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
import { SAVED_LIST_API_TYPE, SAVED_LIST_SLUG } from "../app/constants"
import { getServerAccessToken } from "./server-credentials"
import type { SavedListEntry, SavedListEntryStore } from "./saved-list"

let configured = false

function configureClient() {
  if (configured) return

  client.setConfig({ baseUrl: process.env.NEXT_PUBLIC_EPCC_ENDPOINT_URL! })
  client.interceptors.request.use(async (request) => {
    request.headers.set(
      "Authorization",
      `Bearer ${await getServerAccessToken()}`,
    )
    return request
  })

  configured = true
}

let customApiId: string | undefined

export async function resolveSavedListCustomApiId(): Promise<
  string | undefined
> {
  if (customApiId) return customApiId

  configureClient()

  const response = await listCustomApis({
    query: { filter: `eq(slug,${SAVED_LIST_SLUG})` },
  })

  if (response.error) {
    throw new Error("Failed to look up the saved list Custom API")
  }

  customApiId = response.data?.data?.find(
    (customApi) => customApi.slug === SAVED_LIST_SLUG,
  )?.id
  return customApiId
}

function toSavedListEntry(entry: Record<string, unknown>): SavedListEntry {
  return {
    id: String(entry.id),
    account_id: String(entry.account_id ?? ""),
    product_id: String(entry.product_id ?? ""),
  }
}

export function createSavedListEntryStore(
  customApiIdForStore: string,
): SavedListEntryStore {
  configureClient()

  const path = { "custom-api-id": customApiIdForStore }

  return {
    async list(filter) {
      try {
        const entries: SavedListEntry[] = []
        for await (const entry of iterateRecords(listCustomApiEntries, {
          path,
          query: { filter, sort: "created_at" },
        })) {
          entries.push(toSavedListEntry(entry))
        }
        return entries.reverse()
      } catch (cause) {
        throw new Error("Failed to read saved list entries", { cause })
      }
    },

    async get(entryId) {
      const response = await getACustomEntry({
        path: { ...path, "custom-api-entry-id": entryId },
      })

      if (response.error) {
        if (response.response?.status === 404) return null
        throw new Error("Failed to read a saved list entry")
      }

      if (!response.data?.data) {
        return null
      }

      return toSavedListEntry(response.data.data)
    },

    async create(values) {
      const response = await createACustomApiEntry({
        path,
        body: { data: { type: SAVED_LIST_API_TYPE, ...values } },
      })

      if (!response.data?.data) {
        throw new Error("Failed to create a saved list entry")
      }

      return toSavedListEntry(response.data.data)
    },

    async remove(entryId) {
      const response = await deleteACustomEntry({
        path: { ...path, "custom-api-entry-id": entryId },
      })

      if (response.error) {
        throw new Error("Failed to delete a saved list entry")
      }
    },
  }
}
