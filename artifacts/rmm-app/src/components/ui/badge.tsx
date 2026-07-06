import * as React from "react"
import { cn } from "@/lib/utils"

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "secondary" | "destructive" | "outline" | "success" | "warning" | "https" | "tcp" | "icmp" | "udp" | "smtp" | "imap";
}

function Badge({ className, variant = "default", ...props }: BadgeProps) {
  return (
    <div
      className={cn(
        "inline-flex items-center rounded-sm border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 uppercase tracking-wider",
        {
          "border-transparent bg-primary text-primary-foreground": variant === "default",
          "border-transparent bg-secondary text-secondary-foreground": variant === "secondary",
          "border-transparent bg-destructive text-destructive-foreground": variant === "destructive",
          "text-foreground": variant === "outline",
          "border-transparent bg-success text-success-foreground": variant === "success",
          "border-transparent bg-warning text-warning-foreground": variant === "warning",
          "border-transparent bg-blue-500/20 text-blue-400": variant === "https",
          "border-transparent bg-purple-500/20 text-purple-400": variant === "tcp",
          "border-transparent bg-cyan-500/20 text-cyan-400": variant === "icmp",
          "border-transparent bg-orange-500/20 text-orange-400": variant === "udp",
          "border-transparent bg-green-500/20 text-green-400": variant === "smtp",
          "border-transparent bg-teal-500/20 text-teal-400": variant === "imap",
        },
        className
      )}
      {...props}
    />
  )
}

export { Badge }
