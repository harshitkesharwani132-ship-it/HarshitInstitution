"use client";

import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { StateMessage } from "@/components/ui/StateMessage";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="flex min-h-screen items-center justify-center">
      <StateMessage
        icon={TriangleAlert}
        title="Something went wrong"
        description="This page could not be loaded. Try again, and if it keeps happening, contact the institute."
        action={<Button onClick={reset}>Try again</Button>}
      />
    </main>
  );
}
