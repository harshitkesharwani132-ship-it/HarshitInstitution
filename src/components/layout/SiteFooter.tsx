import { siteConfig } from "@/config/site";

export function SiteFooter() {
  return (
    <footer className="border-t-2 border-brass bg-brand text-canvas">
      <div className="mx-auto flex max-w-6xl flex-col gap-1 px-5 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <p className="text-base font-semibold">{siteConfig.name}</p>
        <p className="text-sm text-canvas/80">
          &copy; {new Date().getFullYear()} {siteConfig.name}. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
