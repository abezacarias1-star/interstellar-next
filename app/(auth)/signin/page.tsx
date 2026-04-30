"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";

import { signIn } from "@/app/(auth)/actions";
import Button from "@/components/ui/Button";
import { initStarfield } from "@/lib/starfield";

export default function SignInPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [isPending, startTransition] = useTransition();
  const cleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    document.documentElement.classList.add("auth-page");
    document.body.classList.add("auth-page");
    cleanupRef.current = initStarfield();
    return () => {
      cleanupRef.current?.();
      cleanupRef.current = null;
      document.documentElement.classList.remove("auth-page");
      document.body.classList.remove("auth-page");
    };
  }, []);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isPending) return;
    setMessage("");

    startTransition(async () => {
      const result = await signIn({ email, password });
      if (result && "error" in result) {
        setMessage(result.error);
      }
    });
  };

  return (
    <>
      <canvas id="starfield" />

      <Link href="/" className="back-home">
        ← Back
      </Link>

      <div className="auth-overlay">
        <div className="auth-card">
          <div className="auth-brand">
            Welcome Back to <span>InternStellar</span>
          </div>
          <h1 className="auth-title">Sign In</h1>
          <p className="auth-subtitle">
            Log in to explore internships and continue building your network.
          </p>

          <form id="loginForm" className="auth-form" onSubmit={handleSubmit}>
            <input
              type="email"
              id="email"
              placeholder="Email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <input
              type="password"
              id="password"
              placeholder="Password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={isPending}
              loadingText="Signing in…"
              className="mt-1"
            >
              Log In
            </Button>
          </form>

          <div id="authMessage" className="auth-message">
            {message}
          </div>

          <div className="auth-footer">
            Don&rsquo;t have an account? <Link href="/signup">Sign Up</Link>
          </div>
        </div>
      </div>
    </>
  );
}
