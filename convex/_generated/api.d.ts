/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as capture from "../capture.js";
import type * as dispatch from "../dispatch.js";
import type * as http from "../http.js";
import type * as inbox from "../inbox.js";
import type * as ingest from "../ingest.js";
import type * as notes from "../notes.js";
import type * as router from "../router.js";
import type * as seed from "../seed.js";
import type * as triage from "../triage.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  capture: typeof capture;
  dispatch: typeof dispatch;
  http: typeof http;
  inbox: typeof inbox;
  ingest: typeof ingest;
  notes: typeof notes;
  router: typeof router;
  seed: typeof seed;
  triage: typeof triage;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
