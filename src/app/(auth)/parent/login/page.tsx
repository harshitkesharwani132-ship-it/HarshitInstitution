import type { Metadata } from "next";
import { LoginLayout } from "@/components/auth/LoginLayout";

export const metadata: Metadata = { title: "Parent sign in" };

export default function ParentLoginPage() {
  return <LoginLayout roleId="parent" />;
}
