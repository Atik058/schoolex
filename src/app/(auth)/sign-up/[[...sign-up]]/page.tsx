
"use client";

import { useState, type FormEvent } from "react";
import { useSignUp } from "@clerk/nextjs/legacy";
import Link from "next/link";
import {
  ArrowLeft,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
  User,
  ShieldCheck,
} from "lucide-react";

type ClerkError = {
  errors?: {
    longMessage?: string;
    message?: string;
  }[];
};

function getErrorMessage(error: unknown, fallback: string) {
  const clerkError = error as ClerkError;

  return (
    clerkError.errors?.[0]?.longMessage ||
    clerkError.errors?.[0]?.message ||
    fallback
  );
}

export default function SignUpPage() {
  const { isLoaded, signUp, setActive } = useSignUp();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [code, setCode] = useState("");

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [pendingVerification, setPendingVerification] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSignUp(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!isLoaded || loading) return;

    setError("");
    setSuccess("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const result = await signUp.create({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        emailAddress: email.trim(),
        password,
      });

      // Registration may complete immediately if verification
      // is not required by the Clerk instance.
      if (result.status === "complete") {
        if (!result.createdSessionId) {
          throw new Error("Unable to create your account session.");
        }

        await setActive({
          session: result.createdSessionId,
        });

        window.location.replace("/admission/guidelines");
        return;
      }

      // Send email verification code.
      await signUp.prepareEmailAddressVerification({
        strategy: "email_code",
      });

      setPendingVerification(true);
      setSuccess("A verification code has been sent to your email address.");
    } catch (err: unknown) {
      setError(
        getErrorMessage(
          err,
          "Unable to create your account. Please try again.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifyEmail(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    if (!isLoaded || loading) return;

    setError("");
    setSuccess("");

    if (!code.trim()) {
      setError("Please enter the verification code.");
      return;
    }

    setLoading(true);

    try {
      const result = await signUp.attemptEmailAddressVerification({
        code: code.trim(),
      });

      if (result.status === "complete") {
        if (!result.createdSessionId) {
          throw new Error("Unable to create your account session.");
        }

        await setActive({
          session: result.createdSessionId,
        });

        window.location.replace("/admission/guidelines");
        return;
      }

      setError(
        "Email verification is incomplete. Please complete the required verification.",
      );
    } catch (err: unknown) {
      setError(
        getErrorMessage(
          err,
          "Invalid or expired verification code. Please try again.",
        ),
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleResendCode() {
    if (!isLoaded || resending) return;

    setError("");
    setSuccess("");
    setResending(true);

    try {
      await signUp.prepareEmailAddressVerification({
        strategy: "email_code",
      });

      setSuccess("A new verification code has been sent.");
    } catch (err: unknown) {
      setError(
        getErrorMessage(
          err,
          "Unable to resend the verification code. Please try again.",
        ),
      );
    } finally {
      setResending(false);
    }
  }

  const inputClass =
    "h-12 w-full rounded-button border border-border bg-background px-4 text-sm text-foreground outline-none transition placeholder:text-foreground/40 focus:border-primary focus:ring-2 focus:ring-primary/15";

  const iconInputClass =
    "h-12 w-full rounded-button border border-border bg-background pl-11 pr-4 text-sm text-foreground outline-none transition placeholder:text-foreground/40 focus:border-primary focus:ring-2 focus:ring-primary/15";

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-md">
        {/* Heading */}
        <div className="mb-8 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-white shadow-lg shadow-primary/20">
            {pendingVerification ? (
              <ShieldCheck size={26} />
            ) : (
              <User size={26} />
            )}
          </div>

          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {pendingVerification
              ? "Verify your email"
              : "Create your account"}
          </h1>

          <p className="mt-2 text-sm text-foreground/60">
            {pendingVerification
              ? "Enter the verification code sent to your email address."
              : "Create a Schoolex account to apply for admission."}
          </p>
        </div>

        {/* Form Card */}
        <div className="rounded-card border border-border bg-surface p-6 shadow-sm sm:p-8">
          {!pendingVerification ? (
            <form onSubmit={handleSignUp} className="space-y-5">
              {/* First Name */}
              <div>
                <label
                  htmlFor="firstName"
                  className="mb-2 block text-label font-medium text-foreground"
                >
                  First name
                </label>

                <div className="relative">
                  <User
                    size={18}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/40"
                  />

                  <input
                    id="firstName"
                    type="text"
                    autoComplete="given-name"
                    required
                    maxLength={100}
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="Enter your first name"
                    className={iconInputClass}
                  />
                </div>
              </div>

              {/* Last Name */}
              <div>
                <label
                  htmlFor="lastName"
                  className="mb-2 block text-label font-medium text-foreground"
                >
                  Last name
                </label>

                <input
                  id="lastName"
                  type="text"
                  autoComplete="family-name"
                  maxLength={100}
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Enter your last name"
                  className={inputClass}
                />
              </div>

              {/* Email */}
              <div>
                <label
                  htmlFor="email"
                  className="mb-2 block text-label font-medium text-foreground"
                >
                  Email address
                </label>

                <div className="relative">
                  <Mail
                    size={18}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/40"
                  />

                  <input
                    id="email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Enter your email address"
                    className={iconInputClass}
                  />
                </div>
              </div>

              {/* Password */}
              <div>
                <label
                  htmlFor="password"
                  className="mb-2 block text-label font-medium text-foreground"
                >
                  Password
                </label>

                <div className="relative">
                  <LockKeyhole
                    size={18}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/40"
                  />

                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create a password"
                    className="h-12 w-full rounded-button border border-border bg-background pl-11 pr-12 text-sm text-foreground outline-none transition placeholder:text-foreground/40 focus:border-primary focus:ring-2 focus:ring-primary/15"
                  />

                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-foreground/40 transition hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </div>

              {/* Confirm Password */}
              <div>
                <label
                  htmlFor="confirmPassword"
                  className="mb-2 block text-label font-medium text-foreground"
                >
                  Confirm password
                </label>

                <div className="relative">
                  <LockKeyhole
                    size={18}
                    className="absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground/40"
                  />

                  <input
                    id="confirmPassword"
                    type={showConfirmPassword ? "text" : "password"}
                    autoComplete="new-password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm your password"
                    className="h-12 w-full rounded-button border border-border bg-background pl-11 pr-12 text-sm text-foreground outline-none transition placeholder:text-foreground/40 focus:border-primary focus:ring-2 focus:ring-primary/15"
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setShowConfirmPassword(!showConfirmPassword)
                    }
                    aria-label={
                      showConfirmPassword ? "Hide password" : "Show password"
                    }
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-foreground/40 transition hover:text-foreground"
                  >
                    {showConfirmPassword ? (
                      <EyeOff size={18} />
                    ) : (
                      <Eye size={18} />
                    )}
                  </button>
                </div>
              </div>

              {/* Error */}
              {error && (
                <div
                  role="alert"
                  className="rounded-button border border-danger/20 bg-danger/10 px-4 py-3 text-sm text-danger"
                >
                  {error}
                </div>
              )}

              {/* Success */}
              {success && (
                <div
                  role="status"
                  className="rounded-button border border-success/20 bg-success/10 px-4 py-3 text-sm text-success"
                >
                  {success}
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={!isLoaded || loading}
                className="flex h-12 w-full items-center justify-center rounded-button bg-primary px-4 text-sm font-semibold text-white transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60"
              >
                {!isLoaded
                  ? "Loading..."
                  : loading
                    ? "Creating account..."
                    : "Create account"}
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyEmail} className="space-y-5">
              <div>
                <label
                  htmlFor="verificationCode"
                  className="mb-2 block text-label font-medium text-foreground"
                >
                  Verification code
                </label>

                <input
                  id="verificationCode"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="Enter your verification code"
                  className={`${inputClass} text-center text-lg tracking-[0.3em]`}
                />

                <p className="mt-2 text-xs text-foreground/50">
                  Verification code sent to {email}.
                </p>
              </div>

              {/* Error */}
              {error && (
                <div
                  role="alert"
                  className="rounded-button border border-danger/20 bg-danger/10 px-4 py-3 text-sm text-danger"
                >
                  {error}
                </div>
              )}

              {/* Success */}
              {success && (
                <div
                  role="status"
                  className="rounded-button border border-success/20 bg-success/10 px-4 py-3 text-sm text-success"
                >
                  {success}
                </div>
              )}

              <button
                type="submit"
                disabled={!isLoaded || loading}
                className="flex h-12 w-full items-center justify-center rounded-button bg-primary px-4 text-sm font-semibold text-white transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-60"
              >
                {!isLoaded
                  ? "Loading..."
                  : loading
                    ? "Verifying..."
                    : "Verify email"}
              </button>

              <div className="text-center">
                <button
                  type="button"
                  onClick={handleResendCode}
                  disabled={!isLoaded || resending || loading}
                  className="text-sm font-semibold text-primary transition hover:text-secondary disabled:opacity-50"
                >
                  {resending ? "Sending..." : "Resend verification code"}
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setPendingVerification(false);
                  setCode("");
                  setError("");
                  setSuccess("");
                }}
                className="flex w-full items-center justify-center gap-2 text-sm text-foreground/60 transition hover:text-primary"
              >
                <ArrowLeft size={15} />
                Back to registration
              </button>
            </form>
          )}
        </div>

        {/* Sign In */}
        {!pendingVerification && (
          <p className="mt-6 text-center text-sm text-foreground/60">
            Already have an account?{" "}
            <Link
              href="/sign-in"
              className="font-semibold text-primary transition hover:text-secondary"
            >
              Sign in
            </Link>
          </p>
        )}

        {/* Footer */}
        <p className="mt-6 text-center text-xs text-foreground/50">
          Secure account registration powered by Schoolex
        </p>

        <div className="mt-5 text-center">
          <Link
            href="/"
            className="text-sm font-medium text-primary transition hover:text-secondary"
          >
            Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}
