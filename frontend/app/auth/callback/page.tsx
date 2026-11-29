'use client';

import { useEffect, useRef, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { motion } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { setCurrentUser, setAccessToken, logout, User } from '@/lib/auth';
import { getMe, getUserRatings } from '@/lib/api';
import { BackgroundVisuals } from '@/components/background-visuals';
import OnboardingFlow from '@/components/OnboardingFlow';

function AuthCallbackContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [showOnboarding, setShowOnboarding] = useState(false);
  // The token is consumed from the URL on first run; guard against the
  // effect re-running (e.g. React StrictMode) and finding it gone.
  const handled = useRef(false);

  useEffect(() => {
    if (handled.current) return;
    handled.current = true;

    const fail = (message: string) => {
      setError(message);
      setTimeout(() => router.push('/'), 3000);
    };

    const errorMessage = searchParams.get('message');
    if (errorMessage) {
      fail(errorMessage);
      return;
    }

    // The backend puts the token in the URL fragment (never sent to servers).
    const token = new URLSearchParams(window.location.hash.slice(1)).get('token');
    // Remove it from the address bar and browser history right away.
    window.history.replaceState(null, '', window.location.pathname);

    if (!token) {
      fail('Missing authentication parameters');
      return;
    }

    // Identify the user from the token itself, never from URL parameters.
    getMe(token)
      .then(async (userData) => {
        setAccessToken(token);
        setCurrentUser(userData);
        setUser(userData);

        // Check if user needs onboarding (no ratings)
        try {
          const ratings = await getUserRatings(userData.id);
          if (ratings.ratings.length === 0) {
            setShowOnboarding(true);
          } else {
            router.push('/');
          }
        } catch {
          // If we can't check ratings, assume they need onboarding
          setShowOnboarding(true);
        }
      })
      .catch((err) => {
        logout();
        fail(err.message || 'Failed to complete authentication');
      });
  }, [searchParams, router]);

  // Show onboarding if needed (mandatory for new users)
  if (showOnboarding && user) {
    return (
      <OnboardingFlow
        userId={user.id}
        onComplete={() => {
          router.push('/');
        }}
      />
    );
  }

  return (
    <div className="relative min-h-screen overflow-hidden">
      <BackgroundVisuals />
      <div className="relative z-10 flex items-center justify-center h-screen">
        <div className="text-center">
          {error ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
            >
              <div className="text-destructive text-xl mb-4">Authentication Error</div>
              <div className="text-muted-foreground">{error}</div>
              <div className="text-muted-foreground/60 text-sm mt-4">Redirecting to home...</div>
            </motion.div>
          ) : (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center"
            >
              <Sparkles className="w-16 h-16 text-primary mx-auto mb-4 animate-pulse" />
              <h1 className="text-3xl font-bold text-foreground mb-2">Authenticating...</h1>
              <p className="text-muted-foreground">Please wait while we log you in.</p>
            </motion.div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function AuthCallbackPage() {
  return (
    <Suspense fallback={
      <div className="relative min-h-screen overflow-hidden">
        <BackgroundVisuals />
        <div className="relative z-10 flex items-center justify-center h-screen">
          <div className="text-center">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-center"
            >
              <Sparkles className="w-16 h-16 text-primary mx-auto mb-4 animate-pulse" />
              <h1 className="text-3xl font-bold text-foreground mb-2">Loading...</h1>
              <p className="text-muted-foreground">Please wait.</p>
            </motion.div>
          </div>
        </div>
      </div>
    }>
      <AuthCallbackContent />
    </Suspense>
  );
}
