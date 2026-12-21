import * as React from "react";
import { cn } from "@/lib/utils";

function Card({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="card" className={cn("my-3 rounded-lg border bg-card px-4 py-3 text-foreground shadow-sm", className)} {...props} />;
}

/** A card that is a labelled landmark (`<section aria-label>`). */
function CardSection({ className, ...props }: React.ComponentProps<"section">) {
  return <section data-slot="card" className={cn("my-3 rounded-lg border bg-card px-4 py-3 text-foreground shadow-sm", className)} {...props} />;
}

export { Card, CardSection };
