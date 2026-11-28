import { ArrowRight } from "lucide-react";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { IconTile } from "@/components/ui/IconTile";
import type { RoleConfig } from "@/config/roles";

export function RoleCard({ role }: { role: RoleConfig }) {
  return (
    <Card className="relative flex flex-col overflow-hidden p-7 transition-[border-color,box-shadow] duration-200 hover:border-brand/40 hover:shadow-lift sm:p-8">
      <span aria-hidden="true" className="absolute left-7 top-0 h-1 w-12 rounded-b-full bg-brass sm:left-8" />
      <IconTile icon={role.icon} className="h-14 w-14" />
      <h3 className="mt-7 text-xl font-semibold tracking-tight text-ink">{role.title}</h3>
      <p className="mt-2 flex-1 text-base leading-relaxed text-muted">{role.description}</p>
      <ButtonLink href={role.loginHref} size="lg" fullWidth className="mt-8">
        Continue
        <span className="sr-only"> to {role.title}</span>
        <ArrowRight className="h-4 w-4" aria-hidden="true" />
      </ButtonLink>
    </Card>
  );
}
