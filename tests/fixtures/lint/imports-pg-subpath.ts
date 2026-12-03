// Deliberately bad: a subpath import of the driver.
import Client from "pg/lib/client";

export const client = new Client();
