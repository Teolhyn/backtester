import { betterAuth } from "better-auth";
import { Pool } from "pg";
import { config } from "dotenv";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

// Get __dirname equivalent in ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load .env from parent directory (atlas/.env)
config({ path: resolve(__dirname, "../../.env") });

export const auth = betterAuth({
  database: new Pool({
    connectionString: process.env.DATABASE_URL,
  }),
  baseURL: "http://localhost:3000", // Now accessed via Axum proxy
  trustedOrigins: ["http://localhost:4321", "http://localhost:3000"], // Trust both frontend and Axum
  emailAndPassword: {
    enabled: true,
  },
  user: {
    additionalFields: {
      subscriptionTier: {
        type: "string",
        defaultValue: "free",
        required: true,
      },
    },
  },
})
