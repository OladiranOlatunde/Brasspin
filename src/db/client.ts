import "server-only";

// Server-side entry to the database (node-postgres pool, ADR-041). The code is in ./connect so the middleware can
// share it without the server-only guard.
export { createDatabase, createPool, getDatabase, getSystemDatabase, MissingDatabaseUrlError, MissingSystemDatabaseUrlError, type Database } from "./connect";
