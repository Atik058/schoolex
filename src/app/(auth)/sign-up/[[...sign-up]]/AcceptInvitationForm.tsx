"use client";

import { useSignUp } from "@clerk/nextjs";
import { useRouter } from "next/navigation";
import { FormEvent, useState } from "react";

type AcceptInvitationFormProps = {
  ticket: string | null;
};

export default function AcceptInvitationForm({
  ticket,
}: AcceptInvitationFormProps) {
  const { signUp, errors, fetchStatus } = useSignUp();
  const router = useRouter();

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage("");

    if (!ticket) {
      setErrorMessage("This invitation link is invalid or missing its ticket.");
      return;
    }

    if (password !== confirmPassword) {
      setErrorMessage("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);

    try {
      // 1. Start the application invitation flow.
      const ticketResult = await signUp.ticket({ ticket });

      if (ticketResult.error) {
        console.error("Clerk ticket error:", ticketResult.error);
        setErrorMessage(ticketResult.error.message);
        return;
      }

      // 2. Set the invited user's password.
      const passwordResult = await signUp.password({ password });

      if (passwordResult.error) {
        console.error("Clerk password error:", passwordResult.error);
        setErrorMessage(passwordResult.error.message);
        return;
      }

      // 3. Check whether Clerk completed account creation.
      if (signUp.status !== "complete") {
        console.error("Sign-up not complete:", {
          status: signUp.status,
          missingFields: signUp.missingFields,
        });

        setErrorMessage(
          "Account setup is incomplete. Please check the required account information.",
        );
        return;
      }

      // 4. Activate the session and redirect.
      const finalizeResult = await signUp.finalize({
        navigate: ({ decorateUrl }) => {
          const url = decorateUrl("/dashboard");

          if (url.startsWith("http")) {
            window.location.href = url;
          } else {
            router.replace(url);
          }
        },
      });

      if (finalizeResult.error) {
        console.error("Clerk finalize error:", finalizeResult.error);
        setErrorMessage(finalizeResult.error.message);
      }
    } catch (error) {
      console.error("Account activation error:", error);

      setErrorMessage(
        "Unable to activate your account. Please use a valid, unused invitation.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  if (!ticket) {
    return (
      <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6">
        <h1 className="text-xl font-semibold text-foreground">
          Invitation link invalid
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This page requires a valid Schoolex invitation. Please use the
          invitation link sent to your email.
        </p>
      </div>
    );
  }

  const clerkPasswordError = errors.fields.password?.message;

  return (
    <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 shadow-xl">
      <div className="mb-6 text-center">
        <h1 className="text-2xl font-semibold text-foreground">
          Activate your Schoolex account
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Create a password to finish setting up your account.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Password
          </label>

          <input
            id="password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="w-full rounded-lg border border-border bg-muted px-3 py-2.5 text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            placeholder="Create a password"
          />

          {clerkPasswordError && (
            <p className="mt-1 text-sm text-danger">{clerkPasswordError}</p>
          )}
        </div>

        <div>
          <label
            htmlFor="confirmPassword"
            className="mb-1.5 block text-sm font-medium text-foreground"
          >
            Confirm password
          </label>

          <input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            className="w-full rounded-lg border border-border bg-muted px-3 py-2.5 text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            placeholder="Confirm your password"
          />
        </div>

        {errorMessage && (
          <div
            role="alert"
            className="rounded-lg border border-danger/30 bg-danger/10 p-3 text-sm text-danger"
          >
            {errorMessage}
          </div>
        )}

        <button
          type="submit"
          disabled={isSubmitting}
          className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isSubmitting ? "Activating account..." : "Activate account"}
        </button>
      </form>

      <p className="mt-4 text-center text-xs text-muted-foreground">
        Your invitation verifies your email address bbbla.
      </p>
    </div>
  );
}
