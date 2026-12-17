export * from "./client"

export { createClient, createConfig } from "./client/client"
export type {
  Client,
  Config,
  RequestOptions,
  RequestResult,
} from "./client/client"

export type { CreateClientConfig } from "./client/client.gen"

export { client } from "./client/client.gen"

export { createCommerceExtensionsClient } from "./runtime"
export type { CommerceExtensionsClientOptions } from "./runtime"

// Re-exported so a consumer who assembles the stack by hand installs this
// package alone. Everything here comes from "@epcc-sdk/sdks-runtime".
export {
  ListReadError,
  TokenRequestError,
  clientCredentialsProvider,
  createAuthCallback,
  createAuthenticatedFetch,
  createConfiguredClient,
  createRetryFetch,
  createTokenSource,
  implicitProvider,
  iteratePages,
  iterateRecords,
  localStorageAdapter,
  memoryStorage,
  staticTokenProvider,
} from "@epcc-sdk/sdks-runtime"
export type {
  AuthenticatedFetchOptions,
  ClientCredentialsOptions,
  GrantOptions,
  ImplicitOptions,
  ListReadReason,
  RetryFetchOptions,
  StorageAdapter,
  TokenProvider,
  TokenRequestFailure,
  TokenRequestReason,
  TokenResponse,
  TokenSource,
  TokenSourceOptions,
} from "@epcc-sdk/sdks-runtime"
