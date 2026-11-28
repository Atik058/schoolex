import { z } from "zod";

export const createAccountInvitationSchema = z.object({
  email: z.email(),
  role: z.enum(["TEACHER", "STUDENT", "GUARDIAN"]),
  profileType: z.enum(["TEACHER", "STUDENT", "GUARDIAN"]),
  profileId: z.uuid(),
});

export type CreateAccountInvitationInput = z.infer<
  typeof createAccountInvitationSchema
>;