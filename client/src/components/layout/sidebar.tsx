import { Link, useLocation } from "wouter";
import { Home, BarChart2, Upload, Settings, Activity, Video } from "lucide-react";
import { cn } from "@/lib/utils";

export function Sidebar() {
  const [location] = useLocation();

  const navItems = [
    { icon: Home, label: "Live Match", href: "/" },
    { icon: BarChart2, label: "Analysis", href: "/analysis" },
    { icon: Upload, label: "Upload Video", href: "/upload" },
    { icon: Settings, label: "Settings", href: "/settings" },
  ];

  return (
    <div className="h-screen w-64 bg-sidebar border-r border-sidebar-border flex flex-col fixed left-0 top-0 z-50">
      <div className="p-6 flex items-center gap-2 border-b border-sidebar-border">
        <Activity className="w-6 h-6 text-primary animate-pulse" />
        <h1 className="font-display font-bold text-xl tracking-tight">BADMINTON<span className="text-primary">.AI</span></h1>
      </div>

      <nav className="flex-1 p-4 space-y-2">
        {navItems.map((item) => {
          const isActive = location === item.href;
          return (
            <Link key={item.href} href={item.href}>
              <a className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-md transition-all duration-200 group",
                isActive 
                  ? "bg-sidebar-primary/10 text-primary border-l-2 border-primary" 
                  : "text-muted-foreground hover:bg-sidebar-accent hover:text-foreground"
              )}>
                <item.icon className={cn("w-5 h-5", isActive ? "text-primary" : "group-hover:text-primary transition-colors")} />
                <span className="font-medium">{item.label}</span>
              </a>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-sidebar-border">
        <div className="bg-sidebar-accent/50 p-3 rounded-md">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span className="text-xs font-mono text-muted-foreground">SYSTEM ONLINE</span>
          </div>
          <div className="text-xs text-muted-foreground font-mono space-y-1">
            <div className="flex justify-between">
              <span>GPU</span>
              <span className="text-primary">RTX 4090</span>
            </div>
            <div className="flex justify-between">
              <span>MEM</span>
              <span className="text-primary">32GB</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
