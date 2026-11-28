import { ProfileMenu } from "@/components/teacher/ProfileMenu";
import { TeacherNav } from "@/components/teacher/TeacherNav";
import type { PortalProfile } from "@/lib/auth/access";

/** Layout for every verified teacher page. Callers must have confirmed access with resolvePortalAccess("teacher"). */
export function TeacherShell({ profile, children }: { profile: PortalProfile; children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-canvas lg:flex-row">
      <TeacherNav />
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 items-center justify-end border-b border-line bg-surface/80 px-5 sm:px-8">
          <ProfileMenu name={profile.full_name} loginId={profile.login_id} />
        </header>
        <main className="mx-auto w-full max-w-5xl flex-1 px-5 py-8 sm:px-8 sm:py-10">{children}</main>
      </div>
    </div>
  );
}
