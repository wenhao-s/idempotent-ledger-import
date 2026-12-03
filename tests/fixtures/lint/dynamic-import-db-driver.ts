// Deliberately bad: a dynamic import of the driver.
export async function connect() {
  const pg = await import("pg");
  return new pg.default.Pool();
}
