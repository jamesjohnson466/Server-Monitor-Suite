import { cn } from "@/lib/utils";

interface StatusIndicatorProps {
  status: "up" | "down" | "paused" | "pending" | "open" | "resolved";
  className?: string;
}

export function StatusIndicator({ status, className }: StatusIndicatorProps) {
  const getStatusColor = () => {
    switch (status) {
      case "up": return "bg-success shadow-[0_0_8px_rgba(34,197,94,0.6)]";
      case "down": return "bg-destructive shadow-[0_0_8px_rgba(239,68,68,0.6)] animate-pulse";
      case "open": return "bg-destructive shadow-[0_0_8px_rgba(239,68,68,0.6)] animate-pulse";
      case "paused": return "bg-warning shadow-[0_0_8px_rgba(245,158,11,0.4)]";
      case "resolved": return "bg-success";
      case "pending": return "bg-muted-foreground";
      default: return "bg-muted-foreground";
    }
  };

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className={cn("h-2.5 w-2.5 rounded-full", getStatusColor())} />
      <span className="text-xs uppercase tracking-wider font-semibold text-muted-foreground">
        {status}
      </span>
    </div>
  );
}
