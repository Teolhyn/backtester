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

// Parse trusted origins from env (comma-separated)
// In production, TRUSTED_ORIGINS must be set explicitly
// In development, falls back to localhost origins
function getTrustedOrigins(): string[] {
  if (process.env.TRUSTED_ORIGINS) {
    return process.env.TRUSTED_ORIGINS.split(",").map((o) => o.trim());
  }

  if (process.env.NODE_ENV === "production") {
    console.error("TRUSTED_ORIGINS must be set in production!");
    return [];
  }

  // Development defaults only
  return ["http://localhost:4321", "http://localhost:3000"];
}

export const auth = betterAuth({
  database: new Pool({
    connectionString: process.env.DATABASE_URL,
  }),
  baseURL: process.env.AUTH_BASE_URL || "http://localhost:3000",
  trustedOrigins: getTrustedOrigins(),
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
      stripeCustomerId: {
        type: "string",
        required: false,
        fieldName: "stripe_customer_id",
      },
      stripeSubscriptionId: {
        type: "string",
        required: false,
        fieldName: "stripe_subscription_id",
      },
      stripeSubscriptionStatus: {
        type: "string",
        required: false,
        fieldName: "stripe_subscription_status",
      },
    },
  },
})
