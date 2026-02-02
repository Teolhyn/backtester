import { useState, useRef, useEffect } from "react";
import { signOut, useSession } from "../lib/auth-client";

const STRIPE_URL = import.meta.env.PUBLIC_STRIPE_URL || "http://localhost:3000/api/stripe";

export function ProfileMenu() {
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const { data: session, isPending } = useSession();

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isOpen]);

  const handleSignOut = async () => {
    try {
      await signOut();
      window.location.href = "/login";
    } catch (error) {
      console.error("Sign out failed:", error);
    }
  };

  const handleManageSubscription = async () => {
    const user = session?.user;
    if (!user?.stripeCustomerId) {
      alert('No active subscription found');
      return;
    }

    try {
      const response = await fetch(`${STRIPE_URL}/create-portal-session`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          stripe_customer_id: user.stripeCustomerId,
        }),
      });

      const data = await response.json();

      if (data.url) {
        window.location.href = data.url;
      }
    } catch (error) {
      console.error('Failed to open billing portal:', error);
      alert('Failed to open billing portal. Please try again.');
    }
  };

  if (isPending) {
    return (
      <div className="w-10 h-10 bg-slate-800 rounded-full animate-pulse" />
    );
  }

  if (!session?.user) {
    return null;
  }

  const userEmail = session.user.email || "User";
  const userInitial = userEmail[0]?.toUpperCase() || "U";

  return (
    <div className="relative" ref={dropdownRef}>
      {/* Profile Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-slate-800 transition-colors"
        aria-label="User menu"
        aria-expanded={isOpen}
      >
        <div className="w-10 h-10 bg-emerald-500 rounded-full flex items-center justify-center text-black font-semibold">
          {userInitial}
        </div>
        <div className="hidden sm:block text-left">
          <div className="text-sm text-slate-300">{userEmail}</div>
        </div>
        <svg
          className={`w-4 h-4 text-slate-400 transition-transform ${isOpen ? "rotate-180" : ""}`}
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </button>

      {/* Dropdown Menu */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-64 bg-slate-900 border border-slate-800 rounded-xl shadow-2xl shadow-black/50 overflow-hidden z-50">
          {/* User Info Section */}
          <div className="px-4 py-3 border-b border-slate-800">
            <div className="text-sm text-slate-400">Signed in as</div>
            <div className="text-sm font-medium text-white mt-1 truncate">
              {userEmail}
            </div>
            {session.user.subscriptionTier && session.user.subscriptionTier !== 'free' && (
              <div className="mt-2">
                <span className="inline-flex items-center px-2 py-1 text-xs font-medium bg-emerald-500/20 text-emerald-400 rounded">
                  {session.user.subscriptionTier.charAt(0).toUpperCase() + session.user.subscriptionTier.slice(1)} Plan
                </span>
              </div>
            )}
          </div>

          {/* Menu Items */}
          <div className="py-2">
            {session.user.stripeCustomerId && (
              <button
                onClick={handleManageSubscription}
                className="w-full px-4 py-2 text-left text-sm text-slate-300 hover:bg-slate-800 hover:text-white transition-colors flex items-center gap-2"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z"
                  />
                </svg>
                Manage Subscription
              </button>
            )}
            <button
              onClick={handleSignOut}
              className="w-full px-4 py-2 text-left text-sm text-slate-300 hover:bg-slate-800 hover:text-white transition-colors flex items-center gap-2"
            >
              <svg
                className="w-4 h-4"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                />
              </svg>
              Sign out
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
