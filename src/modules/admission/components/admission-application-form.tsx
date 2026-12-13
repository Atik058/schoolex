"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import type { z } from "zod";

import { supabase } from "@/src/lib/supabase/client";

import {
  admissionApplicationSchema,
  type AdmissionApplicationInput,
} from "@/src/modules/admission/schemas/admission-application.schema";

import {
  admissionUploadRequestSchema,
  type AdmissionFileCategory,
} from "@/src/modules/admission/schemas/admission-file.schema";

// -----------------------------------------------------------------------------
// Types
// -----------------------------------------------------------------------------

type AdmissionClassOption = {
  id: string;
  name: string;
};

type Props = {
  classes: AdmissionClassOption[];
};

type SelectedDocument = {
  file: File;
  category: AdmissionFileCategory;
};

type AuthorizedUploadFile = {
  category: AdmissionFileCategory;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  storagePath: string;
  token: string;
};

type UploadAuthorizationResponse = {
  data: {
    batchId: string;
    expiresAt: number;
    manifestToken: string;
    files: AuthorizedUploadFile[];
  };
};

const steps = [
  "Student",
  "Education",
  "Guardian",
  "Documents",
  "Review",
] as const;

// -----------------------------------------------------------------------------
// Component
// -----------------------------------------------------------------------------

export function AdmissionApplicationForm({ classes }: Props) {
  const [currentStep, setCurrentStep] = useState(0);
  const [studentPhoto, setStudentPhoto] = useState<File | null>(null);
  const [supportingDocuments, setSupportingDocuments] = useState<File[]>([]);
  const [fileError, setFileError] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [uploadMessage, setUploadMessage] = useState("");

  const {
    register,
    handleSubmit,
    trigger,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<
    z.input<typeof admissionApplicationSchema>,
    unknown,
    AdmissionApplicationInput
  >({
    resolver: zodResolver(admissionApplicationSchema),
    defaultValues: {
      requestedClassId: "",
      studentFirstName: "",
      studentLastName: "",
      dateOfBirth: "",
      gender: undefined,
      studentPhone: "",
      presentAddress: "",
      permanentAddress: "",
      previousSchool: "",
      previousClass: "",
      guardianFirstName: "",
      guardianLastName: "",
      relationship: "",
      guardianPhone: "",
      guardianOccupation: "",
      guardianAddress: "",
    },
  });

  const values = watch();

  // ---------------------------------------------------------------------------
  // Helpers
  // ---------------------------------------------------------------------------

  function getSelectedDocuments(): SelectedDocument[] {
    return [
      ...(studentPhoto
        ? [{ file: studentPhoto, category: "STUDENT_PHOTO" as const }]
        : []),
      ...supportingDocuments.map((file) => ({
        file,
        category: "SUPPORTING_DOCUMENT" as const,
      })),
    ];
  }

  function validateSelectedFiles(): boolean {
    const selectedDocuments = getSelectedDocuments();

    const validation = admissionUploadRequestSchema.safeParse({
      files: selectedDocuments.map(({ file, category }) => ({
        category,
        originalName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
      })),
    });

    if (!validation.success) {
      setFileError(validation.error.issues[0]?.message ?? "Invalid files.");
      return false;
    }

    setFileError("");
    return true;
  }

  async function goToNextStep() {
    setSubmitError("");

    if (currentStep === 0) {
      const valid = await trigger([
        "studentFirstName",
        "studentLastName",
        "dateOfBirth",
        "gender",
        "studentPhone",
        "presentAddress",
        "permanentAddress",
      ]);

      if (!valid) return;
    }

    if (currentStep === 1) {
      const valid = await trigger([
        "previousSchool",
        "previousClass",
        "requestedClassId",
      ]);

      if (!valid) return;
    }

    if (currentStep === 2) {
      const valid = await trigger([
        "guardianFirstName",
        "guardianLastName",
        "relationship",
        "guardianPhone",
        "guardianOccupation",
        "guardianAddress",
      ]);

      if (!valid) return;
    }

    if (currentStep === 3 && !validateSelectedFiles()) {
      return;
    }

    setCurrentStep((step) => Math.min(step + 1, steps.length - 1));
  }

  function goToPreviousStep() {
    setSubmitError("");
    setCurrentStep((step) => Math.max(step - 1, 0));
  }

  function handlePhotoChange(file: File | undefined) {
    setStudentPhoto(file ?? null);
    setFileError("");
  }

  function handleSupportingDocumentsChange(files: FileList | null) {
    setSupportingDocuments(files ? Array.from(files) : []);
    setFileError("");
  }

  // ---------------------------------------------------------------------------
  // Upload and submission
  // ---------------------------------------------------------------------------

  async function onSubmit(application: AdmissionApplicationInput) {
    if (currentStep !== steps.length - 1) {
      console.warn(
        "Form submission blocked: applicant is not on the Review step.",
      );
      return;
    }
    setSubmitError("");
    setSuccessMessage("");
    setUploadMessage("");

    if (!validateSelectedFiles()) {
      setCurrentStep(3);
      return;
    }

    const selectedDocuments = getSelectedDocuments();

    try {
      // 1. Request upload authorization.
      setUploadMessage("Preparing secure file uploads...");

      const authorizationResponse = await fetch(
        "/api/admission/upload/authorize",
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            files: selectedDocuments.map(({ file, category }) => ({
              category,
              originalName: file.name,
              mimeType: file.type,
              sizeBytes: file.size,
            })),
          }),
        },
      );

      const authorizationResult = await authorizationResponse.json();

      if (!authorizationResponse.ok) {
        throw new Error(
          authorizationResult.error ?? "Could not authorize file uploads.",
        );
      }

      const authorization = authorizationResult as UploadAuthorizationResponse;

      // 2. Upload files using their server-generated signed credentials.
      setUploadMessage("Uploading your documents...");

      if (authorization.data.files.length !== selectedDocuments.length) {
        throw new Error("The upload authorization response is invalid.");
      }

      for (const authorizedFile of authorization.data.files) {
        const selectedFile = selectedDocuments.find(
          ({ file, category }) =>
            category === authorizedFile.category &&
            file.name === authorizedFile.originalName &&
            file.type === authorizedFile.mimeType &&
            file.size === authorizedFile.sizeBytes,
        );

        if (!selectedFile) {
          throw new Error("An authorized file could not be matched.");
        }

        const { error } = await supabase.storage
          .from("admission-files")
          .uploadToSignedUrl(
            authorizedFile.storagePath,
            authorizedFile.token,
            selectedFile.file,
            {
              contentType: selectedFile.file.type,
              upsert: false,
            },
          );

        if (error) {
          throw new Error(
            `Could not upload "${selectedFile.file.name}". ${error.message}`,
          );
        }
      }

      // 3. Submit the application with the signed manifest.
      setUploadMessage("Submitting your admission application...");

      const submissionResponse = await fetch("/api/admission/submit", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          manifestToken: authorization.data.manifestToken,
          application,
        }),
      });

      const submissionResult = await submissionResponse.json();

      if (!submissionResponse.ok) {
        throw new Error(
          submissionResult.error ??
            "Could not submit your admission application.",
        );
      }

      setSuccessMessage(
        "Your admission application has been submitted successfully.",
      );

      setUploadMessage("");
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again.",
      );

      setUploadMessage("");
    }
  }

  // ---------------------------------------------------------------------------
  // UI
  // ---------------------------------------------------------------------------

  return (
    <div className="rounded-xl border border-border bg-surface p-5 shadow-sm sm:p-8">
      {/* Step indicator */}
      <div className="mb-8">
        <div className="flex items-center justify-between gap-2">
          {steps.map((step, index) => (
            <div key={step} className="flex flex-1 flex-col items-center gap-2">
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-semibold ${
                  index <= currentStep
                    ? "bg-primary text-white"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {index + 1}
              </div>

              <span
                className={`text-center text-xs ${
                  index === currentStep
                    ? "font-semibold text-primary"
                    : "text-muted-foreground"
                }`}
              >
                {step}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{
              width: `${(currentStep / (steps.length - 1)) * 100}%`,
            }}
          />
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        {/* ----------------------------------------------------------------- */}
        {/* Step 1: Student information */}
        {/* ----------------------------------------------------------------- */}

        {currentStep === 0 && (
          <section className="space-y-5">
            <h2 className="text-lg font-semibold text-foreground">
              Student Information
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="First Name"
                error={errors.studentFirstName?.message}
              >
                <input
                  {...register("studentFirstName")}
                  className={inputClass}
                  placeholder="Student first name"
                />
              </FormField>

              <FormField
                label="Last Name"
                error={errors.studentLastName?.message}
              >
                <input
                  {...register("studentLastName")}
                  className={inputClass}
                  placeholder="Student last name"
                />
              </FormField>

              <FormField
                label="Date of Birth"
                error={errors.dateOfBirth?.message}
              >
                <input
                  type="date"
                  {...register("dateOfBirth")}
                  className={inputClass}
                />
              </FormField>

              <FormField label="Gender" error={errors.gender?.message}>
                <select {...register("gender")} className={inputClass}>
                  <option value="">Select gender</option>
                  <option value="MALE">Male</option>
                  <option value="FEMALE">Female</option>
                  <option value="OTHER">Other</option>
                </select>
              </FormField>

              <FormField
                label="Student Phone (Optional)"
                error={errors.studentPhone?.message}
              >
                <input
                  {...register("studentPhone")}
                  className={inputClass}
                  placeholder="Student phone number"
                />
              </FormField>
            </div>

            <FormField
              label="Present Address"
              error={errors.presentAddress?.message}
            >
              <textarea
                {...register("presentAddress")}
                className={inputClass}
                rows={3}
                placeholder="Enter present address"
              />
            </FormField>

            <FormField
              label="Permanent Address (Optional)"
              error={errors.permanentAddress?.message}
            >
              <textarea
                {...register("permanentAddress")}
                className={inputClass}
                rows={3}
                placeholder="Enter permanent address"
              />
            </FormField>
          </section>
        )}

        {/* ----------------------------------------------------------------- */}
        {/* Step 2: Previous education */}
        {/* ----------------------------------------------------------------- */}

        {currentStep === 1 && (
          <section className="space-y-5">
            <h2 className="text-lg font-semibold text-foreground">
              Previous Education
            </h2>

            <FormField
              label="Previous School (Optional)"
              error={errors.previousSchool?.message}
            >
              <input
                {...register("previousSchool")}
                className={inputClass}
                placeholder="Previous school name"
              />
            </FormField>

            <FormField
              label="Previous Class (Optional)"
              error={errors.previousClass?.message}
            >
              <input
                {...register("previousClass")}
                className={inputClass}
                placeholder="Previous class"
              />
            </FormField>

            <FormField
              label="Applying for Class"
              error={errors.requestedClassId?.message}
            >
              <select {...register("requestedClassId")} className={inputClass}>
                <option value="">Select class</option>

                {classes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </FormField>

            {classes.length === 0 && (
              <p className="text-sm text-danger">
                No classes are currently available for admission.
              </p>
            )}
          </section>
        )}

        {/* ----------------------------------------------------------------- */}
        {/* Step 3: Guardian information */}
        {/* ----------------------------------------------------------------- */}

        {currentStep === 2 && (
          <section className="space-y-5">
            <h2 className="text-lg font-semibold text-foreground">
              Guardian Information
            </h2>

            <div className="grid gap-4 sm:grid-cols-2">
              <FormField
                label="First Name"
                error={errors.guardianFirstName?.message}
              >
                <input
                  {...register("guardianFirstName")}
                  className={inputClass}
                  placeholder="Guardian first name"
                />
              </FormField>

              <FormField
                label="Last Name"
                error={errors.guardianLastName?.message}
              >
                <input
                  {...register("guardianLastName")}
                  className={inputClass}
                  placeholder="Guardian last name"
                />
              </FormField>

              <FormField
                label="Relationship with Student"
                error={errors.relationship?.message}
              >
                <input
                  {...register("relationship")}
                  className={inputClass}
                  placeholder="e.g. Father, Mother"
                />
              </FormField>

              <FormField
                label="Phone Number"
                error={errors.guardianPhone?.message}
              >
                <input
                  {...register("guardianPhone")}
                  className={inputClass}
                  placeholder="Guardian phone number"
                />
              </FormField>

              <FormField
                label="Occupation (Optional)"
                error={errors.guardianOccupation?.message}
              >
                <input
                  {...register("guardianOccupation")}
                  className={inputClass}
                  placeholder="Guardian occupation"
                />
              </FormField>
            </div>

            <FormField
              label="Guardian Address (Optional)"
              error={errors.guardianAddress?.message}
            >
              <textarea
                {...register("guardianAddress")}
                className={inputClass}
                rows={3}
                placeholder="Guardian address"
              />
            </FormField>
          </section>
        )}

        {/* ----------------------------------------------------------------- */}
        {/* Step 4: Documents */}
        {/* ----------------------------------------------------------------- */}

        {currentStep === 3 && (
          <section className="space-y-6">
            <h2 className="text-lg font-semibold text-foreground">
              Required Documents
            </h2>

            <p className="text-sm text-muted-foreground">
              Upload one student photograph and at least one supporting
              document. Maximum 10 files in total.
            </p>

            <FormField label="Student Photograph">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(event) => handlePhotoChange(event.target.files?.[0])}
                className={fileInputClass}
              />

              <p className="mt-1 text-xs text-muted-foreground">
                JPEG, PNG or WebP. Maximum 5 MB.
              </p>

              {studentPhoto && (
                <p className="mt-2 text-sm text-foreground">
                  Selected: {studentPhoto.name}
                </p>
              )}
            </FormField>

            <FormField label="Supporting Documents">
              <input
                type="file"
                multiple
                accept="application/pdf,image/jpeg,image/png,image/webp"
                onChange={(event) =>
                  handleSupportingDocumentsChange(event.target.files)
                }
                className={fileInputClass}
              />

              <p className="mt-1 text-xs text-muted-foreground">
                PDF, JPEG, PNG or WebP. Maximum 10 MB per file.
              </p>

              {supportingDocuments.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {supportingDocuments.map((file, index) => (
                    <li
                      key={`${file.name}-${index}`}
                      className="rounded-md bg-muted px-3 py-2 text-sm text-foreground"
                    >
                      {file.name}
                    </li>
                  ))}
                </ul>
              )}
            </FormField>

            {fileError && <p className="text-sm text-danger">{fileError}</p>}

            <button
              type="button"
              onClick={validateSelectedFiles}
              className="text-sm font-medium text-primary hover:underline"
            >
              Validate selected files
            </button>
          </section>
        )}

        {/* ----------------------------------------------------------------- */}
        {/* Step 5: Review */}
        {/* ----------------------------------------------------------------- */}

        {currentStep === 4 && (
          <section className="space-y-6">
            <h2 className="text-lg font-semibold text-foreground">
              Review Your Application
            </h2>

            <ReviewSection title="Student Information">
              <ReviewItem
                label="Name"
                value={`${values.studentFirstName ?? ""} ${values.studentLastName ?? ""}`}
              />
              <ReviewItem label="Date of Birth" value={values.dateOfBirth} />
              <ReviewItem label="Gender" value={values.gender} />
              <ReviewItem
                label="Phone"
                value={
                  typeof values.studentPhone === "string"
                    ? values.studentPhone
                    : undefined
                }
              />
              <ReviewItem
                label="Present Address"
                value={values.presentAddress}
              />
              <ReviewItem
                label="Permanent Address"
                value={
                  typeof values.permanentAddress === "string"
                    ? values.permanentAddress
                    : undefined
                }
              />
            </ReviewSection>

            <ReviewSection title="Education">
              <ReviewItem
                label="Previous School"
                value={
                  typeof values.previousSchool === "string"
                    ? values.previousSchool
                    : undefined
                }
              />
              <ReviewItem
                label="Previous Class"
                value={
                  typeof values.previousClass === "string"
                    ? values.previousClass
                    : undefined
                }
              />
              <ReviewItem
                label="Applying for"
                value={
                  classes.find((item) => item.id === values.requestedClassId)
                    ?.name
                }
              />
            </ReviewSection>

            <ReviewSection title="Guardian Information">
              <ReviewItem
                label="Name"
                value={`${values.guardianFirstName ?? ""} ${values.guardianLastName ?? ""}`}
              />
              <ReviewItem label="Relationship" value={values.relationship} />
              <ReviewItem label="Phone" value={values.guardianPhone} />
              <ReviewItem
                label="Occupation"
                value={
                  typeof values.guardianOccupation === "string"
                    ? values.guardianOccupation
                    : undefined
                }
              />
              <ReviewItem
                label="Address"
                value={
                  typeof values.guardianAddress === "string"
                    ? values.guardianAddress
                    : undefined
                }
              />
            </ReviewSection>

            <ReviewSection title="Documents">
              <ReviewItem
                label="Student Photograph"
                value={studentPhoto?.name}
              />
              <ReviewItem
                label="Supporting Documents"
                value={`${supportingDocuments.length} file(s)`}
              />
            </ReviewSection>

            <div className="rounded-lg border border-border bg-muted p-4">
              <p className="text-sm font-medium text-foreground">
                Admission Fee: BDT 600
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Payment will be required after the school approves your
                application. Do not make any payment at this stage.
              </p>
            </div>
          </section>
        )}

        {/* ----------------------------------------------------------------- */}
        {/* Feedback */}
        {/* ----------------------------------------------------------------- */}

        {submitError && (
          <div className="mt-6 rounded-lg border border-danger/30 bg-danger/5 p-3 text-sm text-danger">
            {submitError}
          </div>
        )}

        {uploadMessage && (
          <p className="mt-4 text-sm text-muted-foreground">{uploadMessage}</p>
        )}

        {successMessage && (
          <div className="mt-6 rounded-lg border border-success/30 bg-success/5 p-4">
            <p className="font-medium text-success">{successMessage}</p>
            <p className="mt-1 text-sm text-foreground">
              The school will review your application. You will be able to
              proceed with payment if it is approved.
            </p>
          </div>
        )}

        {/* ----------------------------------------------------------------- */}
        {/* Navigation */}
        {/* ----------------------------------------------------------------- */}

        {!successMessage && (
          <div className="mt-8 flex items-center justify-between border-t border-border pt-5">
            <button
              type="button"
              onClick={goToPreviousStep}
              disabled={currentStep === 0 || isSubmitting}
              className="rounded-lg border border-border px-5 py-2.5 text-sm font-medium text-foreground disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>

            {currentStep < steps.length - 1 ? (
              <button
                key="continue-btn"
                type="button"
                onClick={goToNextStep}
                disabled={isSubmitting}
                className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
              >
                Continue
              </button>
            ) : (
              <button
                key="submit-btn"
                type="submit"
                disabled={isSubmitting}
                className="rounded-lg bg-primary px-5 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? "Submitting..." : "Submit Application"}
              </button>
            )}
          </div>
        )}
      </form>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Small reusable UI components
// -----------------------------------------------------------------------------

const inputClass =
  "w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

const fileInputClass =
  "block w-full rounded-lg border border-border bg-background p-3 text-sm text-foreground file:mr-3 file:rounded-md file:border-0 file:bg-muted file:px-3 file:py-2 file:text-sm file:font-medium file:text-foreground";

function FormField({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label className="block text-sm font-medium text-foreground">
        {label}
      </label>

      {children}

      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

function ReviewSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded-lg border border-border p-4">
      <h3 className="mb-3 font-medium text-foreground">{title}</h3>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function ReviewItem({
  label,
  value,
}: {
  label: string;
  value?: string | null;
}) {
  return (
    <div className="flex flex-col justify-between gap-1 text-sm sm:flex-row">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium text-foreground sm:text-right">
        {value?.trim() || "—"}
      </span>
    </div>
  );
}
