import { betterAuth } from "better-auth";
import { Pool } from "pg";
import { config } from "dotenv";
import { resolve } from "path";

// Load .env from parent directory
config({ path: resolve(__dirname, "../../.env") });

export const auth = betterAuth({
  database: new Pool({
    connectionString: process.env.DATABASE_URL,
  }),
  emailAndPassword: {
    enabled: true,
  },
})
