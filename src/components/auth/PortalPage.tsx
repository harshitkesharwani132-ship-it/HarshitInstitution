import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ButtonLink } from "@/components/ui/Button";
import { StateMessage } from "@/components/ui/StateMessage";
import { dashboardHref, getRole, type AccountRole } from "@/config/roles";
import { siteConfig } from "@/config/site";
import { getPortalAccess } from "@/lib/auth/access";

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8 sm:py-12">{children}</main>
      <SiteFooter />
    </div>
  );
}

/**
 * Protected placeholder used by /parent|student|teacher/dashboard.
 * Access is decided on the server from the trusted profile record.
 */
export async function PortalPage({ roleId, children }: { roleId: AccountRole; children?: React.ReactNode }) {
  const access = await getPortalAccess(roleId);
  if (access.status === "must-change-password") redirect("/change-password");
  const role = getRole(roleId);

  if (access.status === "ok") {
    const RoleIcon = role.icon;
    return (
      <Shell>
        <div className="relative overflow-hidden rounded-3xl border border-line bg-surface p-7 shadow-card sm:p-10">
          <span aria-hidden="true" className="absolute left-7 top-0 h-1 w-12 rounded-b-full bg-brass sm:left-10" />
          <div className="flex items-center gap-4">
            <span
              aria-hidden="true"
              className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand text-brand-soft shadow-lift"
            >
              <RoleIcon className="h-7 w-7" strokeWidth={1.75} />
            </span>
            <div>
              <p className="text-sm font-medium text-muted">{siteConfig.name}</p>
              <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{role.title}</h1>
            </div>
          </div>
          <p className="mt-6 text-lg text-ink">Welcome, {access.profile.full_name}.</p>
          {children ?? (
            <p className="mt-2 max-w-xl text-base leading-relaxed text-muted">
              You are signed in. Your dashboard is being prepared and will appear here in a later update.
            </p>
          )}
          <div className="mt-8">
            <SignOutButton />
          </div>
        </div>
      </Shell>
    );
  }

  if (access.status === "wrong-role") {
    const own = getRole(access.profile.role);
    return (
      <Shell>
        <StateMessage
          icon={ShieldAlert}
          title="This area is not for your account"
          description={`You are signed in with a ${own.shortTitle.toLowerCase()} account, which cannot open the ${role.shortTitle.toLowerCase()} portal.`}
          action={
            <div className="flex flex-col items-center gap-3 sm:flex-row">
              <ButtonLink href={dashboardHref(access.profile.role)}>Go to {own.shortTitle} portal</ButtonLink>
              <SignOutButton />
            </div>
          }
        />
      </Shell>
    );
  }

  return (
    <Shell>
      <StateMessage
        icon={ShieldAlert}
        title={access.status === "inactive" ? "Your account is not active" : "Account not set up"}
        description={
          access.status === "inactive"
            ? "This account has been deactivated. Please contact Harshit Institution."
            : "We couldn't find a portal profile for this account. Please contact Harshit Institution."
        }
        action={<SignOutButton />}
      />
    </Shell>
  );
}
