"use client";

import Link from "next/link";
import { useActionState } from "react";

import {
  updateStudentAction,
  type StudentActionState,
} from "../../actions/student.actions";

type StudentEditValues = {
  id: string;
  firstName: string;
  lastName: string | null;
  dateOfBirth: Date | null;
  gender: "MALE" | "FEMALE" | "OTHER" | null;
  phone: string | null;
  presentAddress: string;
  permanentAddress: string | null;
  admissionNo: string;
};

const initialState: StudentActionState = { success: false, message: "" };

function dateInputValue(value: Date | null) {
  return value ? value.toISOString().slice(0, 10) : "";
}

export default function StudentEditForm({
  student,
}: {
  student: StudentEditValues;
}) {
  const [state, formAction, isPending] = useActionState(
    updateStudentAction,
    initialState,
  );

  return (
    <form
      action={formAction}
      className="space-y-6 rounded-xl border border-border bg-surface p-6 shadow-sm"
    >
      <input type="hidden" name="id" value={student.id} />

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="space-y-2 text-sm font-medium text-foreground">
          <span>First name <span className="text-danger">*</span></span>
          <input
            name="firstName"
            required
            maxLength={100}
            defaultValue={student.firstName}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
          />
          {state.fieldErrors?.firstName?.map((error) => (
            <span key={error} className="block text-xs text-danger">{error}</span>
          ))}
        </label>

        <label className="space-y-2 text-sm font-medium text-foreground">
          <span>Last name</span>
          <input
            name="lastName"
            maxLength={100}
            defaultValue={student.lastName ?? ""}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
          />
          {state.fieldErrors?.lastName?.map((error) => (
            <span key={error} className="block text-xs text-danger">{error}</span>
          ))}
        </label>

        <label className="space-y-2 text-sm font-medium text-foreground">
          <span>Date of birth</span>
          <input
            type="date"
            name="dateOfBirth"
            defaultValue={dateInputValue(student.dateOfBirth)}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
          />
          {state.fieldErrors?.dateOfBirth?.map((error) => (
            <span key={error} className="block text-xs text-danger">{error}</span>
          ))}
        </label>

        <label className="space-y-2 text-sm font-medium text-foreground">
          <span>Gender</span>
          <select
            name="gender"
            defaultValue={student.gender ?? ""}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
          >
            <option value="">Not specified</option>
            <option value="MALE">Male</option>
            <option value="FEMALE">Female</option>
            <option value="OTHER">Other</option>
          </select>
          {state.fieldErrors?.gender?.map((error) => (
            <span key={error} className="block text-xs text-danger">{error}</span>
          ))}
        </label>

        <label className="space-y-2 text-sm font-medium text-foreground">
          <span>Phone number</span>
          <input
            name="phone"
            maxLength={20}
            defaultValue={student.phone ?? ""}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
          />
          {state.fieldErrors?.phone?.map((error) => (
            <span key={error} className="block text-xs text-danger">{error}</span>
          ))}
        </label>

        <label className="space-y-2 text-sm font-medium text-foreground">
          <span>Admission number</span>
          <input
            value={student.admissionNo}
            disabled
            className="w-full rounded-lg border border-border bg-muted px-3 py-2.5 text-muted-foreground"
          />
          <span className="block text-xs font-normal text-muted-foreground">
            Admission number cannot be changed here.
          </span>
        </label>

        <label className="space-y-2 text-sm font-medium text-foreground sm:col-span-2">
          <span>Present address <span className="text-danger">*</span></span>
          <textarea
            name="presentAddress"
            required
            defaultValue={student.presentAddress}
            rows={3}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
          />
          {state.fieldErrors?.presentAddress?.map((error) => (
            <span key={error} className="block text-xs text-danger">{error}</span>
          ))}
        </label>

        <label className="space-y-2 text-sm font-medium text-foreground sm:col-span-2">
          <span>Permanent address</span>
          <textarea
            name="permanentAddress"
            defaultValue={student.permanentAddress ?? ""}
            rows={3}
            className="w-full rounded-lg border border-border bg-surface px-3 py-2.5"
          />
          {state.fieldErrors?.permanentAddress?.map((error) => (
            <span key={error} className="block text-xs text-danger">{error}</span>
          ))}
        </label>
      </div>

      {state.message && (
        <p
          role={state.success ? "status" : "alert"}
          className={`text-sm ${state.success ? "text-success" : "text-danger"}`}
        >
          {state.message}
        </p>
      )}

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
        <Link
          href={`/management/students/${student.id}`}
          className="rounded-lg border border-border px-5 py-2.5 text-center text-sm font-medium text-foreground hover:bg-muted"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {isPending ? "Saving..." : "Save changes"}
        </button>
      </div>
    </form>
  );
}
