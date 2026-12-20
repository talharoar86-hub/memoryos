import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import Link from "next/link";

const buttonVariants = cva(
  "inline-flex items-center justify-center rounded-full font-semibold transition-all duration-300 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-accent focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        primary:
          "bg-primary-accent text-ink hover:bg-primary hover:text-white hover:shadow-medium",
        secondary:
          "border-2 border-primary text-primary hover:bg-primary hover:text-white",
        ghost:
          "text-ink hover:bg-primary/5",
      },
      size: {
        default: "h-12 px-8 text-base",
        sm: "h-10 px-5 text-sm",
        lg: "h-14 px-10 text-lg",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
);

interface BaseButtonProps
  extends VariantProps<typeof buttonVariants> {
  children: React.ReactNode;
  className?: string;
}

interface ButtonAsAnchor extends BaseButtonProps {
  href: string;
  onClick?: never;
}

interface ButtonAsButton extends BaseButtonProps {
  href?: never;
  onClick?: React.ButtonHTMLAttributes<HTMLButtonElement>["onClick"];
}

type ButtonProps = ButtonAsAnchor | ButtonAsButton;

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, href, children, ...props }, ref) => {
    if (href) {
      return (
        <Link
          href={href}
          className={cn(buttonVariants({ variant, size, className }))}
          ref={ref as any}
        >
          {children}
        </Link>
      );
    }

    return (
      <button
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...(props as React.ButtonHTMLAttributes<HTMLButtonElement>)}
      >
        {children}
      </button>
    );
  }
);
Button.displayName = "Button";

export { Button, buttonVariants };
