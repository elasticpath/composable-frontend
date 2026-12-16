import { $, defineConfig } from "@hey-api/openapi-ts"
import { int64AsNumber } from "../specs/heyapi/int64-as-number"
import { mcpTools } from "../specs/heyapi/mcp-tools"
import { normaliseForReadWriteSplit } from "../specs/heyapi/read-write-split"

export default defineConfig({
  input: "../specs/bundled/catalog_search_standalone.yaml",
  output: { path: "src/client", postProcess: ["prettier"] },
  parser: {
    patch: {
      schemas: (_name, schema) => normaliseForReadWriteSplit(schema),
    },
  },
  plugins: [
    {
      baseUrl: "https://euwest.api.elasticpath.com",
      name: "@hey-api/client-fetch",
    },
    { name: "@hey-api/typescript" },
    { name: "@hey-api/sdk" },
    {
      $resolvers: { number: int64AsNumber },
      metadata: true,
      name: "zod",
    },
    mcpTools($, { api: "catalog_search" }),
  ],
})
