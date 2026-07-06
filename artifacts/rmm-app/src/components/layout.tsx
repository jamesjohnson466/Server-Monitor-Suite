import { Link, useLocation } from "wouter";
import { Activity, LayoutDashboard, Settings, Users, AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useHealthCheck } from "@workspace/api-client-react";

interface LayoutProps {
  children: React.ReactNode;
}

export function Layout({ children }: LayoutProps) {
  const [location] = useLocation();
  const { data: health, isError } = useHealthCheck(undefined, { query: { refetchInterval: 30000 } });

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { href: "/monitors", label: "Monitors", icon: Activity },
    { href: "/incidents", label: "Incidents", icon: AlertTriangle },
    { href: "/alert-contacts", label: "Alert Contacts", icon: Users },
    { href: "/settings", label: "Settings", icon: Settings },
  ];

  return (
    <div className="flex min-h-screen flex-col md:flex-row bg-background text-foreground">
      <aside className="w-full md:w-64 flex-shrink-0 border-r border-border bg-card flex flex-col">
        <div className="p-6">
          <Link href="/" className="flex items-center gap-2 font-mono font-bold text-lg tracking-tighter text-primary hover:opacity-80 transition-opacity">
            <Activity className="h-6 w-6" />
            <span>NEXUS_RMM</span>
          </Link>
        </div>
        <nav className="space-y-1 px-3 flex-1">
          {navItems.map((item) => {
            const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="p-4 mt-auto border-t border-border">
          <div className="flex items-center justify-between text-xs font-mono text-muted-foreground">
            <span>API Status</span>
            {isError ? (
              <span className="flex items-center gap-1 text-destructive"><XCircle className="h-3 w-3" /> Error</span>
            ) : health ? (
              <span className="flex items-center gap-1 text-success"><CheckCircle2 className="h-3 w-3" /> {health.status}</span>
            ) : (
              <span className="flex items-center gap-1"><span className="h-2 w-2 rounded-full bg-muted-foreground animate-pulse" /> Ping...</span>
            )}
          </div>
        </div>
      </aside>
      <main className="flex-1 overflow-auto bg-background">
        <div className="container mx-auto p-6 md:p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
