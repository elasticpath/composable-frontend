import {
  createACart,
  createAccountCartAssociation,
  deleteACart,
  deleteAccountCartAssociation,
  getACart,
  getCarts,
  iterateRecords,
  ListReadError,
  manageCarts,
  updateACart,
} from "@epcc-sdk/sdks-shopper"
import type { CartsPort, ListedCart } from "./cart-service"
import {
  associateCartRequest,
  cartHeaders,
  createCartRequest,
  deleteCartRequest,
  disassociateCartRequest,
  mergeCartRequest,
  renameCartRequest,
} from "./cart-requests"
import { toListedCart, toCartView } from "./cart-view"
import { createStoreClient } from "./store-client"

export const QUANTITY_PER_ADD = 1

export class CartsUnavailableError extends Error {
  constructor(action: string, options?: ErrorOptions) {
    super(`Elastic Path did not complete: ${action}`, options)
    this.name = "CartsUnavailableError"
  }
}

export type CartsSdk = {
  getCarts: typeof getCarts
  createACart: typeof createACart
  createAccountCartAssociation: typeof createAccountCartAssociation
  updateACart: typeof updateACart
  getACart: typeof getACart
  manageCarts: typeof manageCarts
  deleteACart: typeof deleteACart
  deleteAccountCartAssociation: typeof deleteAccountCartAssociation
}

export const liveCartsSdk: CartsSdk = {
  getCarts,
  createACart,
  createAccountCartAssociation,
  updateACart,
  getACart,
  manageCarts,
  deleteACart,
  deleteAccountCartAssociation,
}

type SdkResponse = { error?: unknown }

async function requireSuccess<T extends SdkResponse>(
  action: string,
  request: () => Promise<T>,
): Promise<T> {
  let response: T
  try {
    response = await request()
  } catch (cause) {
    throw new CartsUnavailableError(action, { cause })
  }

  if (response.error) {
    throw new CartsUnavailableError(action, { cause: response.error })
  }

  return response
}

function unwrapListReadError(error: unknown): unknown {
  if (!(error instanceof ListReadError)) return error
  return error.cause ?? error.body ?? error
}

export function createCartsPort({
  accountId,
  accountToken,
  implicitToken,
  sdk = liveCartsSdk,
}: {
  accountId: string
  accountToken: string
  implicitToken: () => Promise<string>
  sdk?: CartsSdk
}): CartsPort {
  const client = createStoreClient()

  async function headers() {
    return cartHeaders({ implicitToken: await implicitToken(), accountToken })
  }

  return {
    async listCarts() {
      const action = "listing the account's carts"
      const listed: ListedCart[] = []

      try {
        for await (const cart of iterateRecords(sdk.getCarts, {
          client,
          headers: await headers(),
        })) {
          const listedCart = toListedCart(cart)
          if (listedCart) listed.push(listedCart)
        }
      } catch (cause) {
        throw new CartsUnavailableError(action, {
          cause: unwrapListReadError(cause),
        })
      }

      return listed
    },

    async createCart() {
      const created = await requireSuccess("creating a cart", async () =>
        sdk.createACart({
          client,
          ...createCartRequest({ headers: await headers() }),
        }),
      )

      const cartId = created.data?.data?.id
      if (!cartId) {
        throw new CartsUnavailableError("creating a cart")
      }

      await requireSuccess("associating the cart with the account", async () =>
        sdk.createAccountCartAssociation({
          client,
          ...associateCartRequest({
            headers: await headers(),
            cartId,
            accountId,
          }),
        }),
      )

      return cartId
    },

    async renameCart(cartId, name) {
      await requireSuccess("renaming the cart", async () =>
        sdk.updateACart({
          client,
          ...renameCartRequest({ headers: await headers(), cartId, name }),
        }),
      )
    },

    async deleteCart(cartId) {
      await requireSuccess("deleting the cart", async () =>
        sdk.deleteACart({
          client,
          ...deleteCartRequest({ headers: await headers(), cartId }),
        }),
      )
    },

    async disassociateCart(cartId) {
      await requireSuccess("removing the cart from the account", async () =>
        sdk.deleteAccountCartAssociation({
          client,
          ...disassociateCartRequest({
            headers: await headers(),
            cartId,
            accountId,
          }),
        }),
      )
    },

    async mergeCart(targetCartId, sourceCartId) {
      await requireSuccess("merging the shared cart", async () =>
        sdk.manageCarts({
          client,
          ...mergeCartRequest({
            headers: await headers(),
            targetCartId,
            sourceCartId,
          }),
        }),
      )
    },

    async addProduct(cartId, productId) {
      await requireSuccess("adding the product to the cart", async () =>
        sdk.manageCarts({
          client,
          headers: await headers(),
          path: { cartID: cartId },
          body: {
            data: {
              type: "cart_item",
              id: productId,
              quantity: QUANTITY_PER_ADD,
            },
          },
        }),
      )
    },

    async readCart(cartId) {
      const response = await requireSuccess("reading the cart", async () =>
        sdk.getACart({
          client,
          headers: await headers(),
          path: { cartID: cartId },
          query: { include: ["items"] },
        }),
      )

      if (!response.data) {
        throw new CartsUnavailableError("reading the cart")
      }

      return toCartView(response.data)
    },
  }
}
