import React, { useState } from "react";
import { Sprout, Eye, EyeOff } from "lucide-react";
import { supabase } from "./supabase.js";

export default function Auth() {
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    try {
      if (signup) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            emailRedirectTo: window.location.origin,
          },
        });

        if (error) throw error;

        if (!data.session) {
          setMessage(
            "Check your email to verify your account."
          );
        }
      } else {
        const { error } =
          await supabase.auth.signInWithPassword({
            email,
            password,
          });

        if (error) throw error;
      }
    } catch (error) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="auth-card" onSubmit={submit}>
        <div className="auth-brand">
          <Sprout size={32} />
          KisaanSetu
        </div>

        <h1>
          {signup ? "Create your account" : "Welcome back"}
        </h1>

        <p>Fresh from farms. Fair for everyone.</p>

        <label>
          Email address
          <input
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            autoComplete="email"
            required
          />
        </label>

        <label>
          Password
          <div className="password-field">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Minimum 8 characters"
              value={password}
              onChange={(e) =>
                setPassword(e.target.value)
              }
              autoComplete={
                signup ? "new-password" : "current-password"
              }
              minLength={8}
              required
            />

            <button
              type="button"
              aria-label={
                showPassword
                  ? "Hide password"
                  : "Show password"
              }
              onClick={() =>
                setShowPassword(!showPassword)
              }
            >
              {showPassword ? <EyeOff /> : <Eye />}
            </button>
          </div>
        </label>

        {message && (
          <p role="status">{message}</p>
        )}

        <button
          type="submit"
          className="primary"
          disabled={loading}
        >
          {loading
            ? "Please wait…"
            : signup
              ? "Create account"
              : "Sign in"}
        </button>

        <button
          type="button"
          onClick={() => {
            setSignup(!signup);
            setMessage("");
          }}
        >
          {signup
            ? "Already registered? Sign in"
            : "New here? Create account"}
        </button>
      </form>
    </div>
  );
}