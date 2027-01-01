import pg from "pg";

// Runs before every test run: points the backend to a separate test database.
// The tests delete everything in it, so its name must end with "_test".
const url =
  process.env.TEST_DATABASE_URL ??
  "postgresql://spacetodo:spacetodo@localhost:5433/spacetodo_test";
const database = new URL(url).pathname.slice(1);
if (!/^\w+_test$/.test(database)) {
  throw new Error('The name of the test database must end with "_test"');
}

Object.assign(process.env, {
  DATABASE_URL: url,
  SESSION_SECRET: "test-secret",
  FRONTEND_URL: "http://localhost:5173",
  OIDC_ISSUER_URL: "http://localhost:1/unused",
  OIDC_CLIENT_ID: "test",
  OIDC_CLIENT_SECRET: "test",
  OIDC_REDIRECT_URI: "http://localhost:5173/auth/callback",
});

const adminUrl = new URL(url);
adminUrl.pathname = "/postgres";
const admin = new pg.Client({ connectionString: adminUrl.href });
await admin.connect();
const { rowCount } = await admin.query(
  "SELECT 1 FROM pg_database WHERE datname = $1",
  [database],
);
if (!rowCount) await admin.query(`CREATE DATABASE "${database}"`);
await admin.end();
