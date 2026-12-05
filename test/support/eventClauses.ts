import type { ListWhere } from "~/types/api";
import { must } from "./must";

/** A clause of the events filter that holds a date window: `some.date` is the look-ahead bound, `some.AND` the bounds of a range. */
export type EventClause = ListWhere & {
  dates: {
    some: {
      AND: { date: Record<string, string> }[];
      date: { lt: string; gte: string };
    };
  };
};

/**
 * The clauses of the `where` the events list sends. The list builds them as the API's JSON (`ListWhere`); the cast only
 * names the date shape the tests read, and the tests compare the values themselves.
 */
export const optionalEventClauses = (where: ListWhere | undefined) =>
  where?.AND as EventClause[] | undefined;

/** The same, for a request that must have a filter with clauses. */
export const eventClauses = (where: ListWhere | undefined) =>
  must(optionalEventClauses(where));
