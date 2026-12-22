"use client";

import { useActionState, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

import {
  createInitialEnrollmentAction,
  type InitialEnrollmentActionState,
} from "../../actions/initial-enrollment.actions";
import { getInitialEnrollmentSectionsAction } from "../../actions/initial-enrollment-read.actions";
import type { InitialEnrollmentSectionsResult } from "../../actions/initial-enrollment-read.actions";

type AcademicYearOption = {
  id: string;
  name: string;
};

type ClassOption = {
  id: string;
  name: string;
};

type Props = {
  applicationId: string;
  requestedClassId: string;
  academicYears: AcademicYearOption[];
  classes: ClassOption[];
  defaultAcademicYearId: string | null;
  enrolledAcademicYearIds: string[];
};

const initialState: InitialEnrollmentActionState = {
  success: false,
  message: "",
};

function InitialStudentEnrollmentModal({
  applicationId,
  requestedClassId,
  academicYears,
  classes,
  defaultAcademicYearId,
  enrolledAcademicYearIds,
  onClose,
}: Props & { onClose: () => void }) {
  const router = useRouter();
  const [state, formAction, isPending] = useActionState(
    createInitialEnrollmentAction,
    initialState,
  );
  const [academicYearId, setAcademicYearId] = useState(
    defaultAcademicYearId ?? "",
  );
  const [classId, setClassId] = useState(requestedClassId);
  const [sectionId, setSectionId] = useState("");
  const [sectionLoad, setSectionLoad] = useState<{
    queryKey: string;
    result: InitialEnrollmentSectionsResult;
  } | null>(null);
  const queryKey =
    academicYearId && classId ? `${academicYearId}:${classId}` : null;
  const sectionResult =
    sectionLoad?.queryKey === queryKey ? sectionLoad.result : null;
  const sections =
    sectionResult?.success === true ? sectionResult.sections : [];
  const sectionsLoading = Boolean(queryKey && !sectionResult);
  const sectionsError =
    sectionResult && !sectionResult.success ? sectionResult.message : "";

  useEffect(() => {
    if (!queryKey) return;

    let active = true;

    getInitialEnrollmentSectionsAction({ academicYearId, classId })
      .then((result) => {
        if (!active) return;
        setSectionLoad({ queryKey, result });
      })
      .catch((error: unknown) => {
        console.error("[InitialStudentEnrollmentModal]", error);

        if (active) {
          setSectionLoad({
            queryKey,
            result: {
              success: false,
              message:
                "Unable to load section availability. Please try again.",
            },
          });
        }
      });

    return () => {
      active = false;
    };
  }, [academicYearId, classId, queryKey]);

  useEffect(() => {
    if (!state.message) return;

    if (state.success) {
      toast.success(state.message);
      onClose();
      router.refresh();
    } else {
      toast.error(state.message);
    }
  }, [state.success, state.message, onClose, router]);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isPending) {
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isPending, onClose]);

  const fieldError = (name: string) => state.fieldErrors?.[name]?.[0];
  const inputClass =
    "w-full rounded-lg border border-border bg-surface px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-60";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !isPending) {
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="initial-enrollment-title"
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-card border border-border bg-surface p-6 shadow-xl"
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <div>
            <h2
              id="initial-enrollment-title"
              className="text-section-heading font-semibold text-foreground"
            >
              Enroll Student
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Choose the academic year, class, and section for this student.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isPending}
            aria-label="Close modal"
            className="rounded-button px-3 py-2 text-muted-foreground hover:bg-muted disabled:opacity-50"
          >
            ✕
          </button>
        </div>

        {academicYears.length === 0 ? (
          <div
            role="alert"
            className="rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm text-foreground"
          >
            No active academic year is available. Activate an academic year
            before enrolling students.
          </div>
        ) : classes.length === 0 ? (
          <div
            role="alert"
            className="rounded-lg border border-danger/30 bg-danger/10 p-4 text-sm text-foreground"
          >
            No classes are available for enrollment.
          </div>
        ) : (
          <form action={formAction} className="space-y-5">
            <input
              type="hidden"
              name="applicationId"
              value={applicationId}
            />

            <div>
              <label
                htmlFor="enrollment-academic-year"
                className="mb-1.5 block text-sm font-medium text-foreground"
              >
                Academic Year
              </label>
              <select
                id="enrollment-academic-year"
                name="academicYearId"
                value={academicYearId}
                onChange={(event) => {
                  setAcademicYearId(event.target.value);
                  setSectionId("");
                }}
                disabled={isPending}
                required
                className={inputClass}
                aria-invalid={Boolean(fieldError("academicYearId"))}
              >
                <option value="" disabled>
                  Select an academic year
                </option>
                {academicYears.map((year) => {
                  const alreadyEnrolled = enrolledAcademicYearIds.includes(
                    year.id,
                  );

                  return (
                    <option
                      key={year.id}
                      value={year.id}
                      disabled={alreadyEnrolled}
                    >
                      {year.name}
                      {alreadyEnrolled ? " — Already enrolled" : ""}
                    </option>
                  );
                })}
              </select>
              {fieldError("academicYearId") && (
                <p className="mt-1 text-xs text-danger">
                  {fieldError("academicYearId")}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="enrollment-class"
                className="mb-1.5 block text-sm font-medium text-foreground"
              >
                Class
              </label>
              <select
                id="enrollment-class"
                name="classId"
                value={classId}
                onChange={(event) => {
                  setClassId(event.target.value);
                  setSectionId("");
                }}
                disabled={isPending}
                required
                className={inputClass}
                aria-invalid={Boolean(fieldError("classId"))}
              >
                <option value="" disabled>
                  Select a class
                </option>
                {classes.map((classOption) => (
                  <option key={classOption.id} value={classOption.id}>
                    {classOption.name}
                  </option>
                ))}
              </select>
              {fieldError("classId") && (
                <p className="mt-1 text-xs text-danger">
                  {fieldError("classId")}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="enrollment-section"
                className="mb-1.5 block text-sm font-medium text-foreground"
              >
                Section
              </label>
              <select
                id="enrollment-section"
                name="sectionId"
                value={sectionId}
                onChange={(event) => setSectionId(event.target.value)}
                disabled={
                  isPending ||
                  sectionsLoading ||
                  !academicYearId ||
                  !classId ||
                  sections.length === 0
                }
                required
                className={inputClass}
                aria-invalid={Boolean(fieldError("sectionId"))}
              >
                <option value="" disabled>
                  {sectionsLoading
                    ? "Loading sections..."
                    : "Select a section"}
                </option>
                {sections.map((section) => (
                  <option key={section.id} value={section.id}>
                    {section.capacity === null
                      ? `${section.name} — Unlimited (${section.enrolledCount} enrolled)`
                      : `${section.name} — ${section.availableSeats} of ${section.capacity} seats available`}
                  </option>
                ))}
              </select>
              {sectionsLoading && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Loading section availability…
                </p>
              )}
              {sectionsError ? (
                <p role="alert" className="mt-1 text-xs text-danger">
                  {sectionsError}
                </p>
              ) : (
                !sectionsLoading &&
                academicYearId &&
                classId &&
                sections.length === 0 && (
                  <p className="mt-1 text-xs text-muted-foreground">
                    No sections are available for this class.
                  </p>
                )
              )}
              {fieldError("sectionId") && (
                <p className="mt-1 text-xs text-danger">
                  {fieldError("sectionId")}
                </p>
              )}
              {sections.some((section) => section.isFull) && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Full sections remain selectable, but enrollment will be
                  rejected if capacity is reached.
                </p>
              )}
            </div>

            {state.message && !state.success && (
              <p role="alert" className="text-sm text-danger">
                {state.message}
              </p>
            )}

            <div className="flex justify-end gap-3 border-t border-border pt-5">
              <button
                type="button"
                onClick={onClose}
                disabled={isPending}
                className="rounded-button border border-border px-4 py-2 text-sm font-medium text-foreground hover:bg-muted disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  isPending ||
                  sectionsLoading ||
                  !academicYearId ||
                  !classId ||
                  !sectionId ||
                  sectionsError.length > 0
                }
                className="rounded-button bg-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isPending ? "Enrolling..." : "Confirm Enrollment"}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

export default function InitialStudentEnrollmentControl({
  applicationId,
  requestedClassId,
  academicYears,
  classes,
  defaultAcademicYearId,
  enrolledAcademicYearIds,
}: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  const allActiveYearsAlreadyUsed =
    academicYears.length > 0 &&
    academicYears.every((year) =>
      enrolledAcademicYearIds.includes(year.id),
    );

  if (allActiveYearsAlreadyUsed) {
    return (
      <p className="mt-4 text-sm text-muted-foreground">
        The student is already enrolled in all active academic years.
      </p>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="mt-4 inline-flex items-center rounded-button bg-primary px-4 py-2.5 text-sm font-medium text-white transition hover:opacity-90"
      >
        Enroll Student
      </button>

      {isOpen && (
        <InitialStudentEnrollmentModal
          applicationId={applicationId}
          requestedClassId={requestedClassId}
          academicYears={academicYears}
          classes={classes}
          defaultAcademicYearId={defaultAcademicYearId}
          enrolledAcademicYearIds={enrolledAcademicYearIds}
          onClose={close}
        />
      )}
    </>
  );
}
