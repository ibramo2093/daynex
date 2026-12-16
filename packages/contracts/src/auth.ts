import { z } from 'zod';

export const StudyWindowSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6), // 0 = Sunday .. 6 = Saturday
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});

export type StudyWindow = z.infer<typeof StudyWindowSchema>;

export const TrackBalanceSchema = z.object({
  programmingPercent: z.number().int().min(0).max(100),
  institutePercent: z.number().int().min(0).max(100),
}).refine((v) => v.programmingPercent + v.institutePercent === 100, {
  message: 'Track balance percentages must sum to 100',
});

export type TrackBalance = z.infer<typeof TrackBalanceSchema>;

export const UserPreferencesUpdateSchema = z.object({
  dailyStudyMinutes: z.number().int().min(15).max(720).optional(),
  preferredWindows: z.array(StudyWindowSchema).optional(),
  trackBalance: TrackBalanceSchema.optional(),
  timezone: z.string().min(1).max(64).optional(),
});

export type UserPreferencesUpdate = z.infer<typeof UserPreferencesUpdateSchema>;

export interface UserProfileDto {
  id: string;
  email: string;
  name: string;
  timezone: string;
  createdAt: string;
  preferences: {
    dailyStudyMinutes: number;
    preferredWindows: StudyWindow[];
    trackBalance: TrackBalance;
    reminderSettings: Record<string, unknown>;
  } | null;
}
