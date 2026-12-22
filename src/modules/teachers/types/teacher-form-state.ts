
export type TeacherFormState = {
  success: boolean;
  message: string;
  errors?: Record<string, string[]>;
};

export type TeacherManagementActionState = {
  success: boolean;
  message: string;
  fieldErrors?: Record<string, string[]>;
};
