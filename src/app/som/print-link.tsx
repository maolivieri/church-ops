import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** Opens a PDF, in exact millimetres, ready to print. */
export function PrintLink({ href, outline = false, children }: { href: string; outline?: boolean; children: ReactNode }) {
  return (
    <Button asChild variant={outline ? "outline" : "default"} className={outline ? "no-underline" : "text-primary-foreground no-underline"}>
      <a href={href} target="_blank" rel="noreferrer">{children}</a>
    </Button>
  );
}
