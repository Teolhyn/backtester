import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth.js";

const app = express();
const port = 3001;

// Enable CORS for frontend
app.use(cors({
  origin: "http://localhost:4321", // Your Astro frontend URL
  credentials: true, // Allow cookies
}));

// Express v5 wildcard syntax
app.all("/api/auth/{*any}", toNodeHandler(auth));

// Mount express json middleware after Better Auth handler
app.use(express.json());

app.listen(port, () => {
  console.log(`Better Auth running on http://localhost:${port}`);
});
