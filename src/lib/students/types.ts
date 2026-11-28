export interface StudentParent {
  id: string;
  loginId: string;
  fullName: string;
  active: boolean;
  relationship: string | null;
}
export interface StudentBatch {
  id: string;
  name: string;
}
export interface StudentRow {
  id: string;
  studentCode: string;
  fullName: string;
  classGrade: string | null;
  status: string;
  hasLogin: boolean;
  loginActive: boolean;
  parents: StudentParent[];
  batches: StudentBatch[];
}
export interface ParentOption {
  id: string;
  loginId: string;
  fullName: string;
  active: boolean;
}
export interface BatchOption {
  id: string;
  name: string;
  classGrade: string | null;
}
export interface Credential {
  role: "student" | "parent";
  loginId: string;
  fullName: string;
  temporaryPassword: string;
}
