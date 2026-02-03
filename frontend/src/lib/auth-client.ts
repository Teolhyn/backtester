import { createAuthClient } from "better-auth/react";

interface CustomUser {
  id: string;
  email: string;
  name: string;
  image?: string | null;
  stripeCustomerId?: string | null;
  subscriptionTier?: string | null;
}

export const authClient = createAuthClient({
  baseURL: import.meta.env.PUBLIC_AUTH_URL || "http://localhost:3000",
});

export const { signIn, signOut, signUp, useSession } = authClient;

// Re-export with extended type
export type { CustomUser };
