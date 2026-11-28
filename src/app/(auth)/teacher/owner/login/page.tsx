import type { Metadata } from "next";
import { LoginLayout } from "@/components/auth/LoginLayout";

export const metadata: Metadata = { title: "Owner sign in" };

export default function OwnerLoginPage() {
  return <LoginLayout roleId="owner" />;
}
