// Deliberately bad: a route talking to Postgres directly instead of via the repository.
import pg from "pg";

export const pool = new pg.Pool();
