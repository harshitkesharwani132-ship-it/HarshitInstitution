import type { Metadata } from "next";
import { AuthCard } from "@/components/auth/AuthCard";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";
import { getRole, isAccountRole } from "@/config/roles";

export const metadata: Metadata = { title: "Forgot password" };

export default function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: { role?: string; error?: string };
}) {
  const backHref = isAccountRole(searchParams.role) ? getRole(searchParams.role).loginHref : "/";
  return (
    <AuthCard title="Reset your password" intro="Enter your institute ID. If your account has a recovery email, we'll send a reset link there.">
      <ForgotPasswordForm backHref={backHref} linkExpired={searchParams.error === "link"} />
    </AuthCard>
  );
}
