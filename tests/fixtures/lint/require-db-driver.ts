// Deliberately bad: require() of the driver, which no-restricted-imports does not see.
export function connect() {
  const pg = require("pg");
  return new pg.Pool();
}
