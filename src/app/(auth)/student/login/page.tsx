import type { Metadata } from "next";
import { LoginLayout } from "@/components/auth/LoginLayout";

export const metadata: Metadata = { title: "Student sign in" };

export default function StudentLoginPage() {
  return <LoginLayout roleId="student" />;
}
