import { AsyncLocalStorage } from "node:async_hooks";

export interface DatabaseQueryContext {
  operation: string;
}

export const databaseQueryContext = new AsyncLocalStorage<DatabaseQueryContext>();
