"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { getFormString } from "@/src/lib/form";
import { requireAdmin } from "../../auth/services/authorization.service";
import {
  createExaminationSchema,
  examinationStatusTransitionSchema,
  updateExaminationSchema,
} from "../schemas/examination.schema";
import {
  changeExaminationStatusService,
  createExaminationService,
  ExaminationServiceError,
  updateDraftExaminationService,
} from "../services/examination.service";

export type ExaminationActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};

const EXAMINATION_LIST_PATH = "/management/exam";

function getFieldErrors(error: z.ZodError): Record<string, string[]> {
  const fieldErrors: Record<string, string[]> = {};

  for (const issue of error.issues) {
    const field = String(issue.path[0] ?? "form");
    fieldErrors[field] ??= [];
    fieldErrors[field].push(issue.message);
  }

  return fieldErrors;
}

function getValidationState(error: z.ZodError): ExaminationActionState {
  return {
    success: false,
    message:
      error.issues[0]?.message ?? "Please check the examination information.",
    fieldErrors: getFieldErrors(error),
  };
}

function parseJsonField(value: string): unknown {
  try {
    return JSON.parse(value) as unknown;
  } catch {
    return undefined;
  }
}

function getSetupInput(formData: FormData) {
  return {
    academicYearId: getFormString(formData, "academicYearId"),
    name: getFormString(formData, "name"),
    startDate: getFormString(formData, "startDate") || null,
    endDate: getFormString(formData, "endDate") || null,
    classes: parseJsonField(getFormString(formData, "classes")),
  };
}

function getServiceErrorState(
  error: unknown,
  actionName: string,
): ExaminationActionState {
  if (error instanceof ExaminationServiceError) {
    return {
      success: false,
      message: error.message,
      ...(error.code === "EXAMINATION_ALREADY_EXISTS" && {
        fieldErrors: {
          name: ["An examination with this name already exists for the selected academic year."],
        },
      }),
    };
  }

  console.error(`[${actionName}]`, error);

  return {
    success: false,
    message: "Something went wrong. Please try again.",
  };
}

export async function createExaminationAction(
  _previousState: ExaminationActionState,
  formData: FormData,
): Promise<ExaminationActionState> {
  await requireAdmin();

  const validation = createExaminationSchema.safeParse(getSetupInput(formData));

  if (!validation.success) {
    return getValidationState(validation.error);
  }

  try {
    await createExaminationService(validation.data);
  } catch (error) {
    return getServiceErrorState(error, "createExaminationAction");
  }

  revalidatePath(EXAMINATION_LIST_PATH);
  redirect(EXAMINATION_LIST_PATH);
}

export async function updateDraftExaminationAction(
  _previousState: ExaminationActionState,
  formData: FormData,
): Promise<ExaminationActionState> {
  await requireAdmin();

  const validation = updateExaminationSchema.safeParse({
    ...getSetupInput(formData),
    examinationId: getFormString(formData, "examinationId"),
  });

  if (!validation.success) {
    return getValidationState(validation.error);
  }

  try {
    await updateDraftExaminationService(validation.data);
  } catch (error) {
    return getServiceErrorState(error, "updateDraftExaminationAction");
  }

  revalidatePath(EXAMINATION_LIST_PATH);
  revalidatePath(`${EXAMINATION_LIST_PATH}/${validation.data.examinationId}/edit`);
  redirect(EXAMINATION_LIST_PATH);
}

export async function changeExaminationStatusAction(
  _previousState: ExaminationActionState,
  formData: FormData,
): Promise<ExaminationActionState> {
  await requireAdmin();

  const validation = examinationStatusTransitionSchema.safeParse({
    examinationId: getFormString(formData, "examinationId"),
    targetStatus: getFormString(formData, "targetStatus"),
  });

  if (!validation.success) {
    return getValidationState(validation.error);
  }

  try {
    await changeExaminationStatusService(validation.data);
  } catch (error) {
    return getServiceErrorState(error, "changeExaminationStatusAction");
  }

  revalidatePath(EXAMINATION_LIST_PATH);

  return {
    success: true,
    message:
      validation.data.targetStatus === "OPEN"
        ? "Mark entry is now open."
        : "The examination is complete and mark entry is locked.",
  };
}
