import postgres from "postgres";

const g = globalThis;
export const sql =
  g.__sql ?? postgres(process.env.DATABASE_URL, { prepare: false, max: 5, ssl: "require" });
if (process.env.NODE_ENV !== "production") g.__sql = sql;
