import { useState } from "react";
import { Layout } from "@/components/layout/layout";
import { Card, CardContent } from "@/components/ui/card";
import { UploadCloud, FileVideo, CheckCircle2, Loader2 } from "lucide-react";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";

export default function UploadPage() {
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [completed, setCompleted] = useState(false);

  const handleSimulateUpload = () => {
    setUploading(true);
    setProgress(0);
    
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) {
          clearInterval(interval);
          setCompleted(true);
          setUploading(false);
          return 100;
        }
        return prev + 5;
      });
    }, 200);
  };

  return (
    <Layout>
      <div className="max-w-3xl mx-auto space-y-8 pt-12">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-display font-bold text-white">Upload Match Footage</h1>
          <p className="text-muted-foreground font-mono">SUPPORTED FORMATS: MP4, MOV, AVI (MAX 4GB)</p>
        </div>

        <Card className="bg-card border-dashed border-2 border-white/10 hover:border-primary/50 transition-colors cursor-pointer" onClick={handleSimulateUpload}>
          <CardContent className="flex flex-col items-center justify-center h-96 space-y-6">
            {!uploading && !completed && (
              <>
                <div className="w-24 h-24 rounded-full bg-white/5 flex items-center justify-center">
                  <UploadCloud className="w-10 h-10 text-muted-foreground" />
                </div>
                <div className="text-center space-y-1">
                  <h3 className="text-xl font-medium text-white">Drag and drop video files</h3>
                  <p className="text-sm text-muted-foreground">or click to browse local files</p>
                </div>
              </>
            )}

            {uploading && (
               <div className="w-full max-w-md space-y-4">
                  <div className="flex items-center justify-center mb-8">
                    <Loader2 className="w-12 h-12 text-primary animate-spin" />
                  </div>
                  <div className="flex justify-between text-sm font-mono">
                    <span>UPLOADING...</span>
                    <span>{progress}%</span>
                  </div>
                  <Progress value={progress} className="h-2 bg-white/10" />
               </div>
            )}

            {completed && (
              <div className="text-center space-y-4 animate-in zoom-in duration-300">
                <div className="w-24 h-24 rounded-full bg-green-500/20 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-12 h-12 text-green-500" />
                </div>
                <h3 className="text-xl font-medium text-white">Upload Complete</h3>
                <p className="text-muted-foreground">Processing video... AI analysis will be ready shortly.</p>
                <button 
                    onClick={() => { setCompleted(false); setProgress(0); }}
                    className="text-primary hover:underline text-sm"
                >
                    Upload another video
                </button>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="space-y-4">
          <h3 className="text-sm font-mono uppercase text-muted-foreground">Recent Uploads</h3>
          {[1, 2, 3].map((i) => (
            <div key={i} className="flex items-center justify-between p-4 bg-card border border-white/5 rounded-lg hover:bg-white/5 transition-colors">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 bg-white/10 rounded flex items-center justify-center">
                  <FileVideo className="w-5 h-5 text-white" />
                </div>
                <div>
                  <div className="font-medium text-white">Match_Recording_00{i}.mp4</div>
                  <div className="text-xs text-muted-foreground font-mono">2.4 GB • 1080p 60fps</div>
                </div>
              </div>
              <div className="px-3 py-1 bg-green-500/10 text-green-500 text-xs font-mono rounded">
                PROCESSED
              </div>
            </div>
          ))}
        </div>
      </div>
    </Layout>
  );
}
