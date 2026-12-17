
"use client";

import { useActionState, type FormEvent } from "react";
import Link from "next/link";

import {
  createTeacherAction,
} from "../actions/create-teacher-action";

import type { TeacherFormState } from "../types/teacher-form-state";

const initialState: TeacherFormState = {
  success: false,
  message: "",
};

export default function CreateTeacherForm() {
  const [state, formAction, isPending] = useActionState(
    createTeacherAction,
    initialState,
  );

  const fieldError = (name: string) => state.errors?.[name]?.[0];

  const inputClass =
    "w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

  const labelClass =
    "mb-1.5 block text-sm font-medium text-foreground";

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    const form = event.currentTarget;

    const password = form.elements.namedItem(
      "password",
    ) as HTMLInputElement;

    const confirmPassword = form.elements.namedItem(
      "confirmPassword",
    ) as HTMLInputElement;

    confirmPassword.setCustomValidity("");

    if (password.value !== confirmPassword.value) {
      confirmPassword.setCustomValidity("Passwords do not match.");
      confirmPassword.reportValidity();
      event.preventDefault();
    }
  }

  function clearPasswordMismatch(
    event: FormEvent<HTMLInputElement>,
  ) {
    event.currentTarget.setCustomValidity("");
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">
            Create teacher account
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create the teacher profile and login account directly.
          </p>
        </div>

        <Link
          href="/management/teachers"
          className="rounded-lg border border-border px-4 py-2 text-sm hover:bg-muted"
        >
          Cancel
        </Link>
      </div>

      {state.message && (
        <div
          role={state.success ? "status" : "alert"}
          className={`rounded-lg border p-3 text-sm ${
            state.success
              ? "border-success/30 bg-success/10 text-foreground"
              : "border-danger/30 bg-danger/10 text-foreground"
          }`}
        >
          {state.message}
        </div>
      )}

      <form
        action={formAction}
        onSubmit={handleSubmit}
        className="space-y-6 rounded-xl border border-border bg-surface p-5 sm:p-6"
      >
        {/* Personal information */}
        <section className="space-y-4">
          <h2 className="font-semibold text-foreground">
            Personal information
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="firstName" className={labelClass}>
                First name *
              </label>
              <input
                id="firstName"
                name="firstName"
                required
                maxLength={100}
                className={inputClass}
                placeholder="First name"
              />
              {fieldError("firstName") && (
                <p className="mt-1 text-sm text-danger">
                  {fieldError("firstName")}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="lastName" className={labelClass}>
                Last name
              </label>
              <input
                id="lastName"
                name="lastName"
                maxLength={100}
                className={inputClass}
                placeholder="Last name"
              />
              {fieldError("lastName") && (
                <p className="mt-1 text-sm text-danger">
                  {fieldError("lastName")}
                </p>
              )}
            </div>
          </div>

          <div>
            <label htmlFor="email" className={labelClass}>
              Email address *
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              maxLength={255}
              className={inputClass}
              placeholder="teacher@example.com"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              This email address will be used to sign in.
            </p>
            {fieldError("email") && (
              <p className="mt-1 text-sm text-danger">
                {fieldError("email")}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="phone" className={labelClass}>
              Phone number
            </label>
            <input
              id="phone"
              name="phone"
              type="tel"
              maxLength={20}
              className={inputClass}
              placeholder="Phone number"
            />
            {fieldError("phone") && (
              <p className="mt-1 text-sm text-danger">
                {fieldError("phone")}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="address" className={labelClass}>
              Address
            </label>
            <textarea
              id="address"
              name="address"
              rows={3}
              className={inputClass}
              placeholder="Teacher's address"
            />
            {fieldError("address") && (
              <p className="mt-1 text-sm text-danger">
                {fieldError("address")}
              </p>
            )}
          </div>
        </section>

        {/* Login credentials */}
        <section className="space-y-4 border-t border-border pt-5">
          <h2 className="font-semibold text-foreground">
            Login credentials
          </h2>

          <div>
            <label htmlFor="password" className={labelClass}>
              Initial password *
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className={inputClass}
              placeholder="Set an initial password"
              onInput={clearPasswordMismatch}
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Use a strong password. The server will also validate it.
            </p>
            {fieldError("password") && (
              <p className="mt-1 text-sm text-danger">
                {fieldError("password")}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="confirmPassword" className={labelClass}>
              Confirm password *
            </label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              className={inputClass}
              placeholder="Enter the password again"
              onInput={clearPasswordMismatch}
            />
            {fieldError("confirmPassword") && (
              <p className="mt-1 text-sm text-danger">
                {fieldError("confirmPassword")}
              </p>
            )}
          </div>
        </section>

        {/* Employment information */}
        <section className="space-y-4 border-t border-border pt-5">
          <h2 className="font-semibold text-foreground">
            Employment information
          </h2>

          <div>
            <label htmlFor="employeeNo" className={labelClass}>
              Employee number *
            </label>
            <input
              id="employeeNo"
              name="employeeNo"
              required
              maxLength={50}
              className={inputClass}
              placeholder="e.g. TCH-001"
            />
            {fieldError("employeeNo") && (
              <p className="mt-1 text-sm text-danger">
                {fieldError("employeeNo")}
              </p>
            )}
          </div>

          <div>
            <label htmlFor="joiningDate" className={labelClass}>
              Joining date
            </label>
            <input
              id="joiningDate"
              name="joiningDate"
              type="date"
              className={inputClass}
            />
            {fieldError("joiningDate") && (
              <p className="mt-1 text-sm text-danger">
                {fieldError("joiningDate")}
              </p>
            )}
          </div>
        </section>

        {/* Actions */}
        <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
          <Link
            href="/management/teachers"
            className="rounded-lg border border-border px-5 py-2.5 text-center text-sm font-medium hover:bg-muted"
          >
            Cancel
          </Link>

          <button
            type="submit"
            disabled={isPending}
            className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? "Creating account..." : "Create teacher account"}
          </button>
        </div>
      </form>
    </div>
  );
}
