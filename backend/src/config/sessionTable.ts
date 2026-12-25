import { sequelize } from "@/config/db.ts";

/**
 * Creates the table for login sessions if it is missing. connect-pg-simple can
 * do this itself, but reads the SQL from a file in its package folder, which
 * does not exist next to the bundled backend in the Docker image.
 */
export async function ensureSessionTable(): Promise<void> {
  await sequelize.query(`
    CREATE TABLE IF NOT EXISTS "session" (
      "sid" varchar NOT NULL COLLATE "default" PRIMARY KEY,
      "sess" json NOT NULL,
      "expire" timestamp(6) NOT NULL
    )
  `);
  await sequelize.query(
    `CREATE INDEX IF NOT EXISTS "IDX_session_expire" ON "session" ("expire")`,
  );
}
