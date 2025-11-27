import { Sidebar } from "./sidebar";

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background text-foreground font-sans flex">
      {/* Sidebar - hidden on mobile, fixed on desktop */}
      <div className="hidden md:block fixed left-0 top-0 h-screen z-50">
        <Sidebar />
      </div>
      
      {/* Main Content - full width on mobile, padded on desktop */}
      <main className="flex-1 w-full md:pl-64 min-h-screen transition-all duration-300">
        <div className="container mx-auto p-4 md:p-6 max-w-7xl animate-in fade-in slide-in-from-bottom-4 duration-500">
          {children}
        </div>
      </main>
    </div>
  );
}
