import { Layout } from "@/components/layout/layout";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Cpu, Save, RefreshCw } from "lucide-react";

export default function Settings() {
  return (
    <Layout>
      <div className="space-y-6 max-w-4xl mx-auto">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">System Configuration</h1>
          <p className="text-muted-foreground font-mono text-sm">AI MODEL & INFERENCE SETTINGS</p>
        </div>

        <div className="grid grid-cols-1 gap-6">
          {/* AI Model Settings */}
          <Card className="bg-card border-white/5">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Cpu className="w-5 h-5 text-primary" />
                Model Architecture
              </CardTitle>
              <CardDescription>Configure the underlying computer vision models.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <Label>Object Detection Model</Label>
                  <Select defaultValue="yolov8x">
                    <SelectTrigger className="bg-black/20 border-white/10">
                      <SelectValue placeholder="Select Model" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="yolov8n">YOLOv8 Nano (Fastest)</SelectItem>
                      <SelectItem value="yolov8s">YOLOv8 Small</SelectItem>
                      <SelectItem value="yolov8m">YOLOv8 Medium</SelectItem>
                      <SelectItem value="yolov8x">YOLOv8 X-Large (Most Accurate)</SelectItem>
                      <SelectItem value="yolov9">YOLOv9 (Experimental)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-2">
                  <Label>Tracking Algorithm</Label>
                  <Select defaultValue="bytetrack">
                    <SelectTrigger className="bg-black/20 border-white/10">
                      <SelectValue placeholder="Select Tracker" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="sort">SORT</SelectItem>
                      <SelectItem value="deepsort">DeepSORT</SelectItem>
                      <SelectItem value="bytetrack">ByteTrack (Recommended)</SelectItem>
                      <SelectItem value="ocsort">OC-SORT</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-white/5">
                <div className="space-y-2">
                   <div className="flex justify-between">
                      <Label>Confidence Threshold</Label>
                      <span className="text-xs font-mono text-primary">0.65</span>
                   </div>
                   <Slider defaultValue={[65]} max={100} step={1} className="[&>.relative>.bg-primary]:bg-primary" />
                </div>
                
                <div className="space-y-2">
                   <div className="flex justify-between">
                      <Label>IoU Threshold</Label>
                      <span className="text-xs font-mono text-primary">0.45</span>
                   </div>
                   <Slider defaultValue={[45]} max={100} step={1} />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Hardware Acceleration */}
          <Card className="bg-card border-white/5">
            <CardHeader>
              <CardTitle>Hardware Acceleration</CardTitle>
              <CardDescription>Manage GPU resources and inference precision.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-base">CUDA Acceleration</Label>
                  <div className="text-sm text-muted-foreground">Enable NVIDIA GPU processing</div>
                </div>
                <Switch defaultChecked />
              </div>
              
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-base">TensorRT Optimization</Label>
                  <div className="text-sm text-muted-foreground">Compile models for faster inference (requires restart)</div>
                </div>
                <Switch />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className="text-base">FP16 Precision</Label>
                  <div className="text-sm text-muted-foreground">Use half-precision floating point (faster, slightly less accurate)</div>
                </div>
                <Switch defaultChecked />
              </div>
            </CardContent>
          </Card>

          <div className="flex justify-end gap-4">
             <Button variant="outline" className="border-white/10 hover:bg-white/5">
               <RefreshCw className="w-4 h-4 mr-2" />
               Reset Defaults
             </Button>
             <Button className="bg-primary text-primary-foreground hover:bg-primary/90">
               <Save className="w-4 h-4 mr-2" />
               Save Configuration
             </Button>
          </div>
        </div>
      </div>
    </Layout>
  );
}
