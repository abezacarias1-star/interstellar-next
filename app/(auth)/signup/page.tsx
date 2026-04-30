"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";

import { signUp } from "@/app/(auth)/actions";
import Button from "@/components/ui/Button";
import { initStarfield } from "@/lib/starfield";

export default function SignUpPage() {
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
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

    if (password !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    startTransition(async () => {
      const result = await signUp({ email, password, username });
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
            Welcome to <span>InternStellar</span>
          </div>
          <h1 className="auth-title">Create Your Account</h1>
          <p className="auth-subtitle">
            Sign up to explore internships and start building your constellation.
          </p>

          <form id="signupForm" className="auth-form" onSubmit={handleSubmit}>
            <input
              type="text"
              id="username"
              placeholder="Username"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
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
            <input
              type="password"
              id="confirmPassword"
              placeholder="Confirm Password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              isLoading={isPending}
              loadingText="Creating account…"
              className="mt-1"
            >
              Sign Up
            </Button>
          </form>

          <div id="authMessage" className="auth-message">
            {message}
          </div>

          <div className="auth-footer">
            Already have an account? <Link href="/signin">Log In</Link>
          </div>
        </div>
      </div>
    </>
  );
}
