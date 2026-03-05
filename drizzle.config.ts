import { defineConfig } from "drizzle-kit";

export default defineConfig({
  out: "./drizzle",
  schema: "./shared/schema.ts",
  dialect: "mssql",
  dbCredentials: {
    server: process.env.DATABASE_SERVER || "DESKTOP-9LSMK42\\SQLEXPRESS",
    database: process.env.DATABASE_NAME || "billing_application",
    authentication: {
      type: "default",
      options: {
        trustedConnection: true,
      },
    },
    options: {
      trustServerCertificate: true,
    },
  },
});
