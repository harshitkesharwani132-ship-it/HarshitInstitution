import { GraduationCap, Presentation, ShieldCheck, Users, type LucideIcon } from "lucide-react";

export type RoleId = "parent" | "student" | "teacher";
/** Account roles stored in profiles.role. The owner is not a homepage portal card. */
export type AccountRole = RoleId | "owner";

export interface RoleConfig {
  id: AccountRole;
  title: string;
  shortTitle: string;
  description: string;
  loginHref: string;
  icon: LucideIcon;
  login: {
    heading: string;
    intro: string;
    identifierLabel: string;
    identifierPlaceholder: string;
    identifierType: "text";
    autoComplete: string;
  };
}

/** Order matters: the homepage renders roles exactly in this order. */
export const ROLES: RoleConfig[] = [
  {
    id: "parent",
    title: "Parent Portal",
    shortTitle: "Parent",
    description: "Stay connected with your child's learning and institute updates.",
    loginHref: "/parent/login",
    icon: Users,
    login: {
      heading: "Parent sign in",
      intro: "Sign in to follow your child's progress at Harshit Institution.",
      identifierLabel: "Parent ID",
      identifierPlaceholder: "Enter your parent ID",
      identifierType: "text",
      autoComplete: "username",
    },
  },
  {
    id: "student",
    title: "Student Portal",
    shortTitle: "Student",
    description: "Access your classes, study material and learning progress.",
    loginHref: "/student/login",
    icon: GraduationCap,
    login: {
      heading: "Student sign in",
      intro: "Sign in to see your classes and learning progress.",
      identifierLabel: "Student ID",
      identifierPlaceholder: "Enter your student ID",
      identifierType: "text",
      autoComplete: "username",
    },
  },
  {
    id: "teacher",
    title: "Teacher Portal",
    shortTitle: "Teacher",
    description: "Manage your batches, students and teaching schedule.",
    loginHref: "/teacher/login",
    icon: Presentation,
    login: {
      heading: "Teacher sign in",
      intro: "Sign in to manage your batches and students.",
      identifierLabel: "Teacher ID",
      identifierPlaceholder: "Enter your teacher ID",
      identifierType: "text",
      autoComplete: "username",
    },
  },
];

export const OWNER_ROLE: RoleConfig = {
  id: "owner",
  title: "Owner Portal",
  shortTitle: "Owner",
  description: "Manage teacher accounts and institute access.",
  loginHref: "/teacher/owner/login",
  icon: ShieldCheck,
  login: {
    heading: "Owner sign in",
    intro: "Sign in with your owner ID to manage teacher accounts.",
    identifierLabel: "Owner ID",
    identifierPlaceholder: "Enter your owner ID",
    identifierType: "text",
    autoComplete: "username",
  },
};

export function getRole(id: AccountRole): RoleConfig {
  if (id === "owner") return OWNER_ROLE;
  return ROLES.find((role) => role.id === id) as RoleConfig;
}

export function isAccountRole(value: unknown): value is AccountRole {
  return value === "owner" || ROLES.some((role) => role.id === value);
}

export function isRoleId(value: unknown): value is RoleId {
  return ROLES.some((role) => role.id === value);
}

export function dashboardHref(id: AccountRole): string {
  return id === "owner" ? "/teacher/owner" : `/${id}/dashboard`;
}
