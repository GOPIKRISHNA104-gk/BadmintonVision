import { motion } from "framer-motion";

export function CourtHeatmap() {
  return (
    <div className="relative w-full aspect-[3/4] bg-green-900/20 border-2 border-white/10 rounded-lg p-4 flex items-center justify-center">
      {/* Court Lines */}
      <div className="relative w-[80%] h-[90%] border-2 border-white/30">
        {/* Net */}
        <div className="absolute top-1/2 left-0 w-full h-0 border-t-2 border-dashed border-white/50 -translate-y-1/2" />
        
        {/* Service Lines */}
        <div className="absolute top-0 left-0 w-full h-[15%] border-b border-white/20" />
        <div className="absolute bottom-0 left-0 w-full h-[15%] border-t border-white/20" />
        
        {/* Center Line */}
        <div className="absolute top-0 left-1/2 h-full w-0 border-l border-white/20 -translate-x-1/2" />

        {/* Heatmap Blobs */}
        <motion.div 
            className="absolute top-[60%] left-[30%] w-24 h-24 bg-red-500/30 blur-2xl rounded-full"
            animate={{ scale: [1, 1.2, 1], opacity: [0.3, 0.5, 0.3] }}
            transition={{ duration: 3, repeat: Infinity }}
        />
        <motion.div 
            className="absolute top-[20%] right-[30%] w-32 h-32 bg-primary/30 blur-2xl rounded-full"
            animate={{ scale: [1, 1.1, 1], opacity: [0.2, 0.4, 0.2] }}
            transition={{ duration: 4, repeat: Infinity }}
        />
      </div>

      {/* Labels */}
      <div className="absolute top-2 left-1/2 -translate-x-1/2 text-[10px] font-mono text-muted-foreground">NET AREA</div>
    </div>
  );
}
