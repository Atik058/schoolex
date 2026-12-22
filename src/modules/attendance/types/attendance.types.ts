export type AttendanceActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};
