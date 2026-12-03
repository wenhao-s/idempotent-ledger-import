// Deliberately bad: the postgres.js driver outside the repository.
import postgres from "postgres";

export const sql = postgres();
