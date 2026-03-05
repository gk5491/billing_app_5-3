import { drizzle } from "drizzle-orm/node-mssql";
import { connect } from "mssql";
import * as schema from "../shared/schema.js";

const databaseServer = process.env.DATABASE_SERVER || "DESKTOP-9LSMK42\\SQLEXPRESS";
const databaseName = process.env.DATABASE_NAME || "billing_application";
const windowsAuth = (process.env.DATABASE_WINDOWS_AUTH || "true").toLowerCase() === "true";

const config: any = {
  server: databaseServer,
  database: databaseName,
  options: {
    trustServerCertificate: true,
    enableArithAbort: true,
    trustedConnection: windowsAuth,
  },
};

if (!windowsAuth) {
  config.user = process.env.DATABASE_USER || "";
  config.password = process.env.DATABASE_PASSWORD || "";
}

let pool: any;

export async function getPool() {
  if (!pool) {
    pool = await connect(config as any);
  }
  return pool;
}

export function getDb() {
  if (!pool) {
    throw new Error("MSSQL pool is not initialized yet");
  }
  return drizzle(pool, { schema });
}

(async () => {
  try {
    pool = await connect(config as any);
    console.log("Connected to MSSQL database:", databaseName);
  } catch (err) {
    console.error("Failed to connect to MSSQL database:", err);
    process.exit(1);
  }
})();

export const db = new Proxy({} as ReturnType<typeof getDb>, {
  get(_target, prop) {
    return getDb()[prop as keyof ReturnType<typeof getDb>];
  },
});
