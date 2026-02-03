import { useState, useEffect } from 'react';
import { useSession } from '../../lib/auth-client';

const STRIPE_URL = import.meta.env.PUBLIC_STRIPE_URL || "http://localhost:3000/api/stripe";

const ProductDisplay = ({ user }: { user: any }) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCheckout = async () => {
    if (!user?.id || !user?.email) {
      setError('Please log in to subscribe');
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const response = await fetch(`${STRIPE_URL}/create-checkout-session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          lookup_key: 'Backtester_Basic_Test_License-a40d0ed',
          userId: user.id,
          userEmail: user.email,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to create checkout session');
      }

      if (data.url) {
        window.location.href = data.url;
      }
    } catch (err: any) {
      console.error('Checkout error:', err);
      setError(err.message || 'Failed to start checkout');
      setLoading(false);
    }
  };

  return (
    <section className="max-w-md mx-auto">
      <div className="bg-slate-900 rounded-2xl p-8 border border-slate-800 shadow-2xl">
        <div className="flex flex-col items-center gap-4 mb-6">
          <Logo />
          <div className="text-center">
            <h3 className="text-2xl font-semibold text-white">Backtester Basic Test License</h3>
            <h5 className="text-3xl font-bold text-emerald-400 mt-2">$9.00 / month</h5>
          </div>
        </div>
      </div>

      {error && (
        <div className="mt-4 p-4 bg-red-900/50 border border-red-500 rounded-lg text-red-200">
          {error}
        </div>
      )}

      <button
        onClick={handleCheckout}
        disabled={loading}
        className="w-full mt-6 bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:cursor-not-allowed text-black font-bold py-4 px-6 rounded-xl transition-all duration-200 hover:shadow-2xl hover:shadow-emerald-500/30"
      >
        {loading ? 'Loading...' : 'Checkout'}
      </button>
    </section>
  );
};

const SuccessDisplay = ({ sessionId, user }: { sessionId: string; user: any }) => {
  return (
    <section className="max-w-md mx-auto">
      <div className="bg-slate-900 rounded-2xl p-8 border border-emerald-500/30 shadow-2xl">
        <div className="flex flex-col items-center gap-4 mb-6">
          <div className="w-16 h-16 bg-emerald-500/20 rounded-full flex items-center justify-center">
            <svg className="w-8 h-8 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
          </div>
          <Logo />
          <div className="text-center">
            <h3 className="text-2xl font-semibold text-white">Welcome to Basic!</h3>
            <p className="text-slate-400 mt-2">Your subscription is now active</p>
            <p className="text-sm text-slate-500 mt-1">You now have access to real market data and advanced features</p>
          </div>
        </div>
      </div>

      <a
        href="/app"
        className="block w-full mt-6 bg-emerald-500 hover:bg-emerald-400 text-black font-bold py-4 px-6 rounded-xl transition-all duration-200 hover:shadow-2xl hover:shadow-emerald-500/30 text-center"
      >
        Start Backtesting
      </a>

      <p className="text-center text-sm text-slate-500 mt-4">
        You can manage your subscription from your account settings
      </p>
    </section>
  );
};

const Message = ({ message }: { message: string }) => (
  <section className="max-w-md mx-auto">
    <div className="bg-slate-900 rounded-2xl p-8 border border-slate-800 shadow-2xl">
      <p className="text-slate-300 text-center">{message}</p>
    </div>
  </section>
);

export default function SubscriptionPage() {
  const { data: session, isPending } = useSession();
  const [message, setMessage] = useState<string>('');
  const [success, setSuccess] = useState<boolean>(false);
  const [sessionId, setSessionId] = useState<string>('');

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);

    if (query.get('success')) {
      setSuccess(true);
      const sessionIdValue = query.get('session_id');
      if (sessionIdValue) {
        setSessionId(sessionIdValue);
      }
    }

    if (query.get('canceled')) {
      setSuccess(false);
      setMessage(
        "Order canceled -- continue to shop around and checkout when you're ready."
      );
    }
  }, []);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isPending && !session) {
      window.location.href = '/login?redirect=/subscription';
    }
  }, [isPending, session]);

  if (isPending) {
    return (
      <div className="min-h-screen bg-slate-950 p-8 flex items-center justify-center">
        <div className="text-white">Loading...</div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="min-h-screen bg-slate-950 p-8 flex items-center justify-center">
        <div className="text-white">Redirecting to login...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 p-8 flex items-center justify-center">
      <div className="w-full">
        {!success && message === '' ? (
          <ProductDisplay user={session?.user} />
        ) : success && sessionId !== '' ? (
          <SuccessDisplay sessionId={sessionId} user={session?.user} />
        ) : (
          <Message message={message} />
        )}
      </div>
    </div>
  );
}

const Logo = () => (
  <div className='flex items-center gap-3 group'>
    <div className="w-7 h-7 bg-emerald-400 rounded"></div>
    <span className="-ml-8 mt-0.5 text-2xl font-semibold text-white font-gloria tracking-tighter">B    acktester</span>
  </div>
);
