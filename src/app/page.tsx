import { ChevronDown, BookOpen } from "lucide-react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { RoleCard } from "@/components/home/RoleCard";
import { ButtonLink } from "@/components/ui/Button";
import { ROLES } from "@/config/roles";
import { siteConfig } from "@/config/site";

/** Positions on the outer ring (percent), clockwise from the top: Parent, Student, Teacher. */
const ringPositions = [
  "left-1/2 top-0",
  "left-[93.3%] top-[75%]",
  "left-[6.7%] top-[75%]",
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />

      <main className="flex-1">
        <section className="border-b border-line">
          <div className="mx-auto grid max-w-6xl items-center gap-12 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-[1.15fr_0.85fr] lg:gap-16 lg:py-24">
            <div>
              <h1 className="max-w-2xl text-4xl font-bold leading-[1.08] tracking-tight text-ink sm:text-5xl lg:text-6xl">
                Welcome to {siteConfig.name}
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-muted">
                Our digital learning and management portal brings parents, students and teachers together in
                one calm, organised place. Choose your portal to continue.
              </p>
              <div className="mt-9 flex flex-wrap items-center gap-4">
                <ButtonLink href="#portals" size="lg">
                  Choose your portal
                  <ChevronDown className="h-4 w-4" aria-hidden="true" />
                </ButtonLink>
              </div>
            </div>

            <div
              aria-hidden="true"
              className="bg-ruled relative hidden overflow-hidden rounded-[2rem] border border-line bg-brand-soft p-12 lg:block"
            >
              <div className="relative mx-auto aspect-square w-full">
                <div className="absolute inset-0 rounded-full border border-brass/60" />
                <div className="absolute inset-[15%] rounded-full border border-brass/60" />
                <div className="absolute inset-[30%] flex items-center justify-center rounded-full bg-brand shadow-lift">
                  <BookOpen className="h-14 w-14 text-brand-soft" strokeWidth={1.5} />
                </div>
                {ROLES.map((role, index) => {
                  const Icon = role.icon;
                  return (
                    <span
                      key={role.id}
                      className={`absolute flex h-14 w-14 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-line bg-surface text-brand shadow-card ${ringPositions[index]}`}
                    >
                      <Icon className="h-6 w-6" strokeWidth={1.75} />
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section id="portals" aria-labelledby="portals-heading" className="mx-auto max-w-6xl scroll-mt-20 px-5 py-16 sm:px-8 sm:py-20">
          <div className="max-w-xl">
            <h2 id="portals-heading" className="text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              Choose your portal
            </h2>
            <p className="mt-3 text-base leading-relaxed text-muted sm:text-lg">
              Select how you use {siteConfig.name} to go to the sign in page.
            </p>
          </div>
          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {ROLES.map((role) => (
              <RoleCard key={role.id} role={role} />
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
