Object.assign(process.env, { NODE_ENV: "test" });

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "DATABASE_URL is required for integration tests and must explicitly target localhost:5433/schoolex_test.",
  );
}

const url = new URL(connectionString);

if (
  url.hostname !== "localhost" ||
  url.port !== "5433" ||
  url.pathname.replace(/^\/+/, "") !== "schoolex_test" ||
  url.username !== "schoolex_test"
) {
  throw new Error(
    "Refusing integration tests: DATABASE_URL must target localhost:5433/schoolex_test with user schoolex_test.",
  );
}
