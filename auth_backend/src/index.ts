import express from "express";
import cors from "cors";
import { toNodeHandler } from "better-auth/node";
import { auth } from "./auth.js";
import Stripe from "stripe";
import { config } from "dotenv";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Load .env from parent directory
config({ path: resolve(__dirname, "../../.env") });

const app = express();
const port = 3001;

// Initialize Stripe
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!, {
  apiVersion: '2025-12-15.clover',
});

// Parse CORS origins from env (comma-separated)
// In production, TRUSTED_ORIGINS must be set explicitly
// In development, falls back to localhost origins
function getCorsOrigins(): string[] {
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

// Enable CORS for trusted origins
app.use(cors({
  origin: getCorsOrigins(),
  credentials: true,
}));

// IMPORTANT: Webhook route MUST come before express.json() middleware
// because Stripe needs raw body for signature verification
app.post('/api/stripe/webhook',
  express.raw({ type: 'application/json' }),
  async (req, res) => {
    const sig = req.headers['stripe-signature'];
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!sig || !webhookSecret) {
      console.error('Webhook error: Missing signature or webhook secret');
      return res.status(400).send('Webhook Error: Missing signature or secret');
    }

    let event: Stripe.Event;

    try {
      event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch (err: any) {
      console.error('Webhook signature verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    console.log('Received webhook event:', event.type);

    try {
      await handleWebhookEvent(event);
      res.json({ received: true });
    } catch (err: any) {
      console.error('Error handling webhook:', err);
      res.status(500).send(`Webhook Handler Error: ${err.message}`);
    }
  }
);

// Better Auth handler
app.all("/api/auth/{*any}", toNodeHandler(auth));

// Mount express json middleware after webhook and Better Auth handlers
app.use(express.json());

// Helper function to update user subscription
async function updateUserSubscription(
  userId: string,
  updates: {
    stripeCustomerId?: string;
    stripeSubscriptionId?: string | null;
    stripeSubscriptionStatus?: string;
    subscriptionTier?: string;
  }
) {
  const pool = auth.options.database as any;

  const setClauses: string[] = [];
  const values: any[] = [];
  let paramCount = 1;

  if (updates.stripeCustomerId !== undefined) {
    setClauses.push(`stripe_customer_id = $${paramCount++}`);
    values.push(updates.stripeCustomerId);
  }
  if (updates.stripeSubscriptionId !== undefined) {
    setClauses.push(`stripe_subscription_id = $${paramCount++}`);
    values.push(updates.stripeSubscriptionId);
  }
  if (updates.stripeSubscriptionStatus !== undefined) {
    setClauses.push(`stripe_subscription_status = $${paramCount++}`);
    values.push(updates.stripeSubscriptionStatus);
  }
  if (updates.subscriptionTier !== undefined) {
    setClauses.push(`"subscriptionTier" = $${paramCount++}`);
    values.push(updates.subscriptionTier);
  }

  if (setClauses.length === 0) {
    console.warn('No updates to apply');
    return;
  }

  values.push(userId); // Last parameter is userId for WHERE clause

  const query = `
    UPDATE "user"
    SET ${setClauses.join(', ')}, "updatedAt" = CURRENT_TIMESTAMP
    WHERE id = $${paramCount}
  `;

  console.log('Executing query:', query, 'with values:', values);

  await pool.query(query, values);
  console.log(`Updated user ${userId} with:`, updates);
}

// Helper function to get user by Stripe customer ID
async function getUserByStripeCustomerId(stripeCustomerId: string) {
  const pool = auth.options.database as any;
  const result = await pool.query(
    'SELECT id FROM "user" WHERE stripe_customer_id = $1',
    [stripeCustomerId]
  );
  return result.rows[0]?.id;
}

// Main webhook event handler
async function handleWebhookEvent(event: Stripe.Event) {
  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      console.log('Checkout session completed:', session.id);

      const userId = session.client_reference_id || session.metadata?.userId;
      const customerId = session.customer as string;
      const subscriptionId = session.subscription as string;

      if (!userId) {
        console.error('No userId found in checkout session');
        break;
      }

      // Link Stripe customer to user and set initial subscription tier
      await updateUserSubscription(userId, {
        stripeCustomerId: customerId,
        stripeSubscriptionId: subscriptionId,
        stripeSubscriptionStatus: 'active',
        subscriptionTier: 'basic', // Default to basic on successful checkout
      });

      console.log(`Linked customer ${customerId} to user ${userId}`);
      break;
    }

    case 'customer.subscription.updated': {
      const subscription = event.data.object as Stripe.Subscription;
      console.log('Subscription updated:', subscription.id, 'Status:', subscription.status);

      const customerId = subscription.customer as string;
      const userId = await getUserByStripeCustomerId(customerId);

      if (!userId) {
        console.error(`No user found for customer ${customerId}`);
        break;
      }

      // Map Stripe subscription status to tier
      let tier: string;
      switch (subscription.status) {
        case 'active':
        case 'trialing':
          tier = 'basic'; // Could be extended to check price ID for 'pro'
          break;
        case 'past_due':
        case 'unpaid':
          // Keep current tier but mark as having payment issues
          tier = 'basic'; // Or keep existing tier
          break;
        case 'canceled':
        case 'incomplete_expired':
          tier = 'free';
          break;
        default:
          tier = 'free';
      }

      await updateUserSubscription(userId, {
        stripeSubscriptionId: subscription.id,
        stripeSubscriptionStatus: subscription.status,
        subscriptionTier: tier,
      });

      break;
    }

    case 'customer.subscription.deleted': {
      const subscription = event.data.object as Stripe.Subscription;
      console.log('Subscription deleted:', subscription.id);

      const customerId = subscription.customer as string;
      const userId = await getUserByStripeCustomerId(customerId);

      if (!userId) {
        console.error(`No user found for customer ${customerId}`);
        break;
      }

      // Reset to free tier
      await updateUserSubscription(userId, {
        stripeSubscriptionId: null,
        stripeSubscriptionStatus: 'canceled',
        subscriptionTier: 'free',
      });

      break;
    }

    case 'customer.subscription.created': {
      const subscription = event.data.object as Stripe.Subscription;
      console.log('Subscription created:', subscription.id);
      // Usually handled by checkout.session.completed, but good to log
      break;
    }

    default:
      console.log(`Unhandled event type: ${event.type}`);
  }
}

// Create checkout session
app.post('/api/stripe/create-checkout-session', async (req, res) => {
  try {
    const { lookup_key, userId, userEmail } = req.body;

    if (!lookup_key) {
      return res.status(400).json({ error: 'lookup_key is required' });
    }
    if (!userId || !userEmail) {
      return res.status(400).json({ error: 'User information is required' });
    }

    const prices = await stripe.prices.list({
      lookup_keys: [lookup_key],
      expand: ['data.product'],
    });

    if (!prices.data.length) {
      return res.status(404).json({ error: 'Price not found' });
    }

    const domain = process.env.FRONTEND_URL || 'http://localhost:4321';

    const session = await stripe.checkout.sessions.create({
      billing_address_collection: 'auto',
      line_items: [{ price: prices.data[0].id, quantity: 1 }],
      mode: 'subscription',
      success_url: `${domain}/subscription?success=true&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${domain}/subscription?canceled=true`,
      customer_email: userEmail,
      client_reference_id: userId,
      metadata: { userId, userEmail },
      subscription_data: { metadata: { userId, userEmail } },
    });

    res.json({ url: session.url });
  } catch (error: any) {
    console.error('Error creating checkout session:', error);
    res.status(500).json({ error: error.message });
  }
});

// Create portal session
app.post('/api/stripe/create-portal-session', async (req, res) => {
  try {
    const { stripe_customer_id } = req.body;

    if (!stripe_customer_id) {
      return res.status(400).json({ error: 'stripe_customer_id is required' });
    }

    const domain = process.env.FRONTEND_URL || 'http://localhost:4321';

    const portalSession = await stripe.billingPortal.sessions.create({
      customer: stripe_customer_id,
      return_url: domain,
    });

    res.json({ url: portalSession.url });
  } catch (error: any) {
    console.error('Error creating portal session:', error);
    res.status(500).json({ error: error.message });
  }
});

app.listen(port, () => {
  console.log(`Better Auth running on http://localhost:${port}`);
});
