export const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"] as const;
export type Weekday = (typeof WEEKDAYS)[number];
export const BATCH_STATUSES = ["active", "inactive", "completed", "archived"] as const;
export type BatchStatus = (typeof BATCH_STATUSES)[number];

export interface BatchRow {
  id: string;
  name: string;
  classGrade: string | null;
  subjectId: string | null;
  subjectName: string | null;
  scheduleDays: string[];
  startTime: string | null; // HH:MM:SS from Postgres
  endTime: string | null;
  scheduleNotes: string | null;
  status: string;
  teacherIds: string[]; // active assignments
  enrolledCount: number; // active enrolments
}

export interface SubjectOption {
  id: string;
  name: string;
}

export interface TeacherOption {
  id: string;
  loginId: string;
  fullName: string;
  active: boolean;
}

export interface EnrolledStudent {
  enrollmentId: string;
  studentId: string;
  studentCode: string;
  fullName: string;
  enrolledOn: string;
}

export interface AvailableStudent {
  id: string;
  studentCode: string;
  fullName: string;
  classGrade: string | null;
}
