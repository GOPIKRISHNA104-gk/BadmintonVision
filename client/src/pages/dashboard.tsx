import { Layout } from "@/components/layout/layout";
import { LiveFeed } from "@/components/dashboard/live-feed";
import { StatsCard } from "@/components/dashboard/stats-card";
import { CourtHeatmap } from "@/components/dashboard/court-heatmap";
import { Activity, Zap, Move, Trophy, Clock, AlertCircle } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function Dashboard() {
  return (
    <Layout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex justify-between items-end">
          <div>
            <h1 className="text-3xl font-display font-bold text-white">Match Dashboard</h1>
            <p className="text-muted-foreground font-mono text-sm">SESSION ID: #882-A2 • LIVE ANALYSIS</p>
          </div>
          <div className="flex gap-2">
            <div className="px-3 py-1 bg-red-500/10 border border-red-500/20 text-red-500 text-xs font-mono rounded flex items-center gap-2">
              <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse" />
              RECORDING
            </div>
          </div>
        </div>

        {/* Stats Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatsCard 
            title="Current Score" 
            value="18 - 16" 
            icon={<Trophy className="w-8 h-8" />} 
            className="border-primary/20"
          />
          <StatsCard 
            title="Smash Speed" 
            value="342 km/h" 
            icon={<Zap className="w-8 h-8" />} 
            trend="12%"
            trendUp={true}
          />
          <StatsCard 
            title="Rally Length" 
            value="24 shots" 
            icon={<Activity className="w-8 h-8" />} 
            trend="3%"
            trendUp={true}
          />
          <StatsCard 
            title="Distance" 
            value="1.2 km" 
            icon={<Move className="w-8 h-8" />} 
          />
        </div>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Video Feed Section */}
          <div className="lg:col-span-2 space-y-6">
            <Card className="bg-card border-white/5 overflow-hidden">
              <CardHeader className="border-b border-white/5 pb-3">
                <div className="flex justify-between items-center">
                  <CardTitle className="text-sm font-mono uppercase flex items-center gap-2">
                    <VideoIcon /> Live Feed
                  </CardTitle>
                  <div className="text-xs font-mono text-muted-foreground">SOURCE: CAM_A</div>
                </div>
              </CardHeader>
              <CardContent className="p-0">
                <LiveFeed />
              </CardContent>
            </Card>
            
            {/* Recent Events */}
            <Card className="bg-card border-white/5">
              <CardHeader className="border-b border-white/5 pb-3">
                <CardTitle className="text-sm font-mono uppercase">Event Log</CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <div className="max-h-[200px] overflow-y-auto">
                  {[
                    { time: "14:02:32", event: "Smash Detected", player: "P1", speed: "312 km/h" },
                    { time: "14:02:28", event: "Net Drop", player: "P2", speed: "12 km/h" },
                    { time: "14:02:15", event: "Long Rally", player: "Both", speed: "24 shots" },
                    { time: "14:01:55", event: "Service Fault", player: "P2", speed: "-" },
                  ].map((log, i) => (
                    <div key={i} className="flex items-center justify-between p-3 border-b border-white/5 text-sm hover:bg-white/5 transition-colors font-mono">
                      <div className="flex items-center gap-3">
                        <span className="text-muted-foreground">{log.time}</span>
                        <span className="text-primary">{log.event}</span>
                      </div>
                      <div className="flex items-center gap-4">
                         <span className="text-white/70">{log.player}</span>
                         <span className="text-muted-foreground w-20 text-right">{log.speed}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Sidebar Stats */}
          <div className="space-y-6">
             <Card className="bg-card border-white/5 h-full">
              <CardHeader className="border-b border-white/5 pb-3">
                <CardTitle className="text-sm font-mono uppercase">Movement Heatmap</CardTitle>
              </CardHeader>
              <CardContent className="p-6 flex flex-col items-center justify-center h-[400px]">
                <CourtHeatmap />
                <div className="mt-6 w-full space-y-4">
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Court Coverage</span>
                    <span className="text-primary font-bold">82%</span>
                  </div>
                  <div className="h-2 bg-secondary rounded-full overflow-hidden">
                    <div className="h-full bg-primary w-[82%]" />
                  </div>
                  
                  <div className="flex justify-between text-sm">
                    <span className="text-muted-foreground">Explosive Moves</span>
                    <span className="text-white font-bold">143</span>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </Layout>
  );
}

function VideoIcon() {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="w-4 h-4 text-primary"
    >
      <path d="m22 8-6 4 6 4V8Z" />
      <rect width="14" height="12" x="2" y="6" rx="2" ry="2" />
    </svg>
  )
}
