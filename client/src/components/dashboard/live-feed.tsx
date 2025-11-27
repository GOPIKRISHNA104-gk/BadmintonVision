import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Maximize2, Target } from "lucide-react";
import stockImage from "@assets/stock_images/top_down_view_of_a_b_32e2c63d.jpg";

export function LiveFeed() {
  const [shuttlePos, setShuttlePos] = useState({ x: 50, y: 50 });

  // Simulate shuttle movement
  useEffect(() => {
    const interval = setInterval(() => {
      setShuttlePos({
        x: 30 + Math.random() * 40,
        y: 20 + Math.random() * 60,
      });
    }, 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="relative w-full aspect-video bg-black rounded-lg overflow-hidden border border-white/10 shadow-2xl group">
      {/* Video Feed (Image) */}
      <img 
        src={stockImage} 
        alt="Live Feed" 
        className="w-full h-full object-cover opacity-80 group-hover:opacity-60 transition-opacity duration-500"
      />

      {/* Scanlines */}
      <div className="scanline" />

      {/* Overlay UI */}
      <div className="absolute top-4 left-4 flex gap-2">
        <div className="bg-black/70 backdrop-blur-md border border-primary/30 px-2 py-1 rounded text-xs font-mono text-primary flex items-center gap-2">
          <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
          LIVE FEED
        </div>
        <div className="bg-black/70 backdrop-blur-md border border-white/10 px-2 py-1 rounded text-xs font-mono text-white">
          CAM-01
        </div>
      </div>

      <div className="absolute top-4 right-4 flex flex-col items-end gap-1 text-xs font-mono text-green-400">
        <span>FPS: 60.0</span>
        <span>CONF: 0.98</span>
        <span>LATENCY: 12ms</span>
      </div>

      {/* Bounding Boxes (Simulated) */}
      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, x: [0, 5, 0], y: [0, 2, 0] }}
        transition={{ repeat: Infinity, duration: 2 }}
        className="absolute top-[30%] left-[20%] w-[10%] h-[15%] border-2 border-primary/70 rounded-sm"
      >
        <div className="absolute -top-5 left-0 bg-primary/80 text-black text-[10px] font-bold px-1">P1 (A. AXELSEN)</div>
      </motion.div>

      <motion.div 
        initial={{ opacity: 0 }}
        animate={{ opacity: 1, x: [0, -5, 0], y: [0, 3, 0] }}
        transition={{ repeat: Infinity, duration: 2.5 }}
        className="absolute bottom-[30%] right-[20%] w-[10%] h-[15%] border-2 border-primary/70 rounded-sm"
      >
        <div className="absolute -top-5 right-0 bg-primary/80 text-black text-[10px] font-bold px-1">P2 (L. KEAN YEW)</div>
      </motion.div>

      {/* Shuttle Tracker */}
      <motion.div
        animate={{ left: `${shuttlePos.x}%`, top: `${shuttlePos.y}%` }}
        transition={{ type: "spring", stiffness: 50 }}
        className="absolute w-4 h-4 border border-yellow-400 rounded-full -translate-x-1/2 -translate-y-1/2 flex items-center justify-center"
      >
        <div className="w-1 h-1 bg-yellow-400 rounded-full" />
      </motion.div>

      {/* Bottom Stats Overlay */}
      <div className="absolute bottom-0 left-0 w-full bg-gradient-to-t from-black/90 to-transparent p-6 pt-12 flex justify-between items-end">
        <div>
            <h3 className="text-white font-display text-lg font-bold">MATCH 24: FINALS</h3>
            <p className="text-muted-foreground text-sm font-mono">ARENA 1 • 14:02 PM</p>
        </div>
        <button className="bg-white/10 hover:bg-white/20 text-white p-2 rounded-full backdrop-blur-md transition-colors">
            <Maximize2 className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
