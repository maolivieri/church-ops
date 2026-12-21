import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const alertVariants = cva("my-3 rounded-md border px-3 py-2 text-sm", {
  variants: {
    variant: {
      info: "border-border bg-secondary text-secondary-foreground",
      warning: "border-warning/30 bg-warning-bg text-warning",
      error: "border-destructive/30 bg-error-bg text-destructive",
    },
  },
  defaultVariants: { variant: "info" },
});

function Alert({ className, variant, ...props }: React.ComponentProps<"p"> & VariantProps<typeof alertVariants>) {
  return <p data-slot="alert" className={cn(alertVariants({ variant }), className)} {...props} />;
}

export { Alert };
