import { Layout } from "@/components/layout/layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line } from 'recharts';
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const shotData = [
  { name: 'Smash', value: 45 },
  { name: 'Drop', value: 30 },
  { name: 'Clear', value: 55 },
  { name: 'Drive', value: 25 },
  { name: 'Net', value: 35 },
];

const staminaData = [
  { time: '00:00', p1: 100, p2: 100 },
  { time: '05:00', p1: 95, p2: 92 },
  { time: '10:00', p1: 88, p2: 85 },
  { time: '15:00', p1: 82, p2: 75 },
  { time: '20:00', p1: 75, p2: 60 },
  { time: '25:00', p1: 68, p2: 55 },
];

export default function Analysis() {
  return (
    <Layout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-display font-bold text-white">Match Analysis</h1>
          <p className="text-muted-foreground font-mono text-sm">DEEP DIVE METRICS</p>
        </div>

        <Tabs defaultValue="performance" className="w-full">
          <TabsList className="bg-card border border-white/5">
            <TabsTrigger value="performance">Performance</TabsTrigger>
            <TabsTrigger value="shots">Shot Distribution</TabsTrigger>
            <TabsTrigger value="heatmap">Historical Heatmap</TabsTrigger>
          </TabsList>
          
          <TabsContent value="performance" className="space-y-6 mt-6">
             <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <Card className="bg-card border-white/5">
                  <CardHeader>
                    <CardTitle className="font-mono text-sm uppercase">Stamina Depletion</CardTitle>
                  </CardHeader>
                  <CardContent className="h-[300px]">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={staminaData}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#333" />
                        <XAxis dataKey="time" stroke="#666" fontSize={12} />
                        <YAxis stroke="#666" fontSize={12} />
                        <Tooltip 
                          contentStyle={{ backgroundColor: '#111', border: '1px solid #333' }}
                          itemStyle={{ color: '#fff' }}
                        />
                        <Line type="monotone" dataKey="p1" stroke="var(--color-primary)" strokeWidth={2} dot={false} name="Player 1" />
                        <Line type="monotone" dataKey="p2" stroke="#ef4444" strokeWidth={2} dot={false} name="Player 2" />
                      </LineChart>
                    </ResponsiveContainer>
                  </CardContent>
                </Card>

                <Card className="bg-card border-white/5">
                   <CardHeader>
                    <CardTitle className="font-mono text-sm uppercase">Win Probability</CardTitle>
                  </CardHeader>
                  <CardContent className="flex items-center justify-center h-[300px]">
                     <div className="text-center space-y-2">
                        <div className="text-6xl font-display font-bold text-primary">68%</div>
                        <div className="text-sm text-muted-foreground font-mono">PLAYER 1 FAVORITE</div>
                     </div>
                  </CardContent>
                </Card>
             </div>
          </TabsContent>

          <TabsContent value="shots" className="mt-6">
             <Card className="bg-card border-white/5">
                <CardHeader>
                  <CardTitle className="font-mono text-sm uppercase">Shot Type Frequency</CardTitle>
                </CardHeader>
                <CardContent className="h-[400px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={shotData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#333" vertical={false} />
                      <XAxis dataKey="name" stroke="#666" fontSize={12} />
                      <YAxis stroke="#666" fontSize={12} />
                      <Tooltip 
                          cursor={{fill: 'rgba(255,255,255,0.05)'}}
                          contentStyle={{ backgroundColor: '#111', border: '1px solid #333' }}
                          itemStyle={{ color: '#fff' }}
                      />
                      <Bar dataKey="value" fill="var(--color-primary)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </CardContent>
              </Card>
          </TabsContent>
        </Tabs>
      </div>
    </Layout>
  );
}
