import { useEffect, useState } from "react";
import { authClient } from "../lib/auth-client";
import StrategyBuilder from "./StrategyBuilder";

export default function ProtectedApp() {
  const [loading, setLoading] = useState(true);
  const [session, setSession] = useState<any>(null);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const sessionData = await authClient.getSession();

        if (!sessionData?.data?.user) {
          // Not authenticated, redirect to login
          window.location.replace("/login");
          return;
        }

        setSession(sessionData.data);
      } catch (error) {
        // Error getting session, redirect to login
        window.location.replace("/login");
      } finally {
        setLoading(false);
      }
    };

    checkSession();
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="text-white">Loading...</div>
      </div>
    );
  }

  if (!session) {
    return null; // Will redirect in useEffect
  }

  return <StrategyBuilder />;
}
