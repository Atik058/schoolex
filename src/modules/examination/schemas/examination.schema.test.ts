import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  createExaminationSchema,
  saveExaminationMarksSchema,
} from "./examination.schema";

const academicYearId = "550e8400-e29b-41d4-a716-446655440000";
const classId = "550e8400-e29b-41d4-a716-446655440001";
const subjectId = "550e8400-e29b-41d4-a716-446655440002";
const enrollmentIds = [
  "550e8400-e29b-41d4-a716-446655440003",
  "550e8400-e29b-41d4-a716-446655440004",
  "550e8400-e29b-41d4-a716-446655440005",
  "550e8400-e29b-41d4-a716-446655440008",
];
const examinationSubjectId = "550e8400-e29b-41d4-a716-446655440006";
const sectionId = "550e8400-e29b-41d4-a716-446655440007";

describe("createExaminationSchema", () => {
  it("accepts a valid class and subject setup with an optional date range", () => {
    const result = createExaminationSchema.safeParse({
      academicYearId,
      name: "Midterm",
      startDate: "2026-03-01",
      endDate: "2026-03-10",
      classes: [{ classId, subjectIds: [subjectId] }],
    });

    assert.equal(result.success, true);
  });

  it("rejects reversed dates and duplicate class selections", () => {
    const result = createExaminationSchema.safeParse({
      academicYearId,
      name: "Midterm",
      startDate: "2026-03-10",
      endDate: "2026-03-01",
      classes: [
        { classId, subjectIds: [subjectId] },
        { classId, subjectIds: [subjectId] },
      ],
    });

    assert.equal(result.success, false);
  });
});

describe("saveExaminationMarksSchema", () => {
  it("accepts boundary percentages and explicit absent/exempt outcomes", () => {
    const result = saveExaminationMarksSchema.safeParse({
      examinationSubjectId,
      sectionId,
      entries: [
        {
          enrollmentId: enrollmentIds[0],
          outcome: "PERCENTAGE",
          percentage: 0,
        },
        {
          enrollmentId: enrollmentIds[1],
          outcome: "PERCENTAGE",
          percentage: 100,
        },
        { enrollmentId: enrollmentIds[2], outcome: "ABSENT" },
        { enrollmentId: enrollmentIds[3], outcome: "EXEMPT" },
      ],
    });

    assert.equal(result.success, true);
  });

  it("rejects percentages outside 0-100 and values with more than two decimals", () => {
    for (const percentage of [-0.01, 100.01, 12.345]) {
      const result = saveExaminationMarksSchema.safeParse({
        examinationSubjectId,
        sectionId,
        entries: [
          {
            enrollmentId: enrollmentIds[0],
            outcome: "PERCENTAGE",
            percentage,
          },
        ],
      });

      assert.equal(result.success, false);
    }
  });

  it("rejects duplicate enrollment entries", () => {
    const result = saveExaminationMarksSchema.safeParse({
      examinationSubjectId,
      sectionId,
      entries: [
        {
          enrollmentId: enrollmentIds[0],
          outcome: "PERCENTAGE",
          percentage: 85,
        },
        { enrollmentId: enrollmentIds[0], outcome: "EXEMPT" },
      ],
    });

    assert.equal(result.success, false);
  });
});
