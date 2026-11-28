import { SearchX } from "lucide-react";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { ButtonLink } from "@/components/ui/Button";
import { StateMessage } from "@/components/ui/StateMessage";

export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main>
        <StateMessage
          icon={SearchX}
          title="Page not found"
          description="The page you are looking for does not exist or has moved."
          action={<ButtonLink href="/">Go to home</ButtonLink>}
        />
      </main>
    </>
  );
}
