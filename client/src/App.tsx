import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import html2canvas from 'html2canvas';
import {
  LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis, Cell,
  PieChart, Pie
} from 'recharts';
import {
  LayoutDashboard, Trophy, FileText, Box, Settings, Zap, ChevronRight,
  ArrowUpRight, ArrowDownRight, Play, Pause, RotateCcw, Download, Upload,
  Activity, User, Maximize2, Clock, Target, Mail, Lock, Eye, LogIn,
  CheckCircle2, Loader2, Camera, Cpu, Globe, Bell, Shield, FlaskConical,
  RefreshCw, Info, HelpCircle, Smartphone, Sliders, Palette, Search,
  Video, Link, MonitorPlay, StopCircle, Crosshair, TrendingUp, BarChart3,
  AlertCircle, X, CircleDot, MessageSquare, Send
} from 'lucide-react';

// --- Theme Constants ---
const COLORS = {
  bg: 'radial-gradient(circle at top left, #0B1220, #060B14)',
  accent: '#22E58A',
  secondary: '#18D2FF',
  purple: '#9B5CFF',
  card: 'rgba(255, 255, 255, 0.03)',
  border: 'rgba(255, 255, 255, 0.08)',
};

const exportToPDF = async (elementId: string, filename: string) => {
  const element = document.getElementById(elementId);
  if (!element) return;
  
  try {
    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#060B14'
    });
    
    const imgData = canvas.toDataURL('image/png');
    const pdf = new jsPDF({
      orientation: 'landscape',
      unit: 'mm',
      format: 'a4'
    });
    
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (canvas.height * pdfWidth) / canvas.width;
    
    pdf.addImage(imgData, 'PNG', 0, 0, pdfWidth, pdfHeight);
    pdf.save(filename);
  } catch (error) {
    console.error('Error generating PDF:', error);
  }
};

const generateDataDrivenPDF = (data: any, defaultFilename: string) => {
  const doc = new jsPDF() as any;
  const summary = data?.summary || {};
  const video = data?.video || {};

  doc.setFontSize(22);
  doc.setTextColor(24, 210, 255);
  doc.text('BadmintonVision - Analytical Match Report', 14, 22);

  doc.setFontSize(14);
  doc.setTextColor(34, 229, 138);
  doc.text('Video & Processing Overview', 14, 35);
  
  doc.autoTable({
    startY: 40,
    head: [['Metric', 'Value']],
    body: [
      ['Duration (s)', video.duration_s ? video.duration_s.toFixed(2) : '0'],
      ['Frames Analyzed', video.analyzed_frames || 0],
      ['Resolution', `${video.resolution?.w || 0}x${video.resolution?.h || 0}`],
      ['FPS', video.fps ? video.fps.toFixed(1) : '0'],
    ],
    theme: 'grid',
    headStyles: { fillColor: [24, 210, 255] },
  });

  const nextY = doc.lastAutoTable.finalY + 15;
  doc.setFontSize(14);
  doc.setTextColor(34, 229, 138);
  doc.text('Match Statistics & Detections', 14, nextY);

  doc.autoTable({
    startY: nextY + 5,
    head: [['Statistic', 'Value']],
    body: [
      ['Average Detection Confidence', summary.avg_confidence ? (summary.avg_confidence * 100).toFixed(1) + '%' : '0%'],
      ['Total Player Detections', summary.player_detections || 0],
      ['Total Shuttle Detections', summary.shuttle_detections || 0],
      ['Shots Classified', summary.shots_classified || 0],
      ['Maximum Speed (km/h)', summary.max_speed_kmh || 0],
    ],
    theme: 'grid',
    headStyles: { fillColor: [34, 229, 138] },
  });

  if (summary.shot_distribution) {
    const finalY = doc.lastAutoTable.finalY + 15;
    doc.setFontSize(14);
    doc.setTextColor(155, 92, 255);
    doc.text('Shot Distribution', 14, finalY);

    const shotBody = Object.entries(summary.shot_distribution).map(([shot, val]) => [shot.replace('_', ' ').toUpperCase(), `${val}%`]);
    doc.autoTable({
      startY: finalY + 5,
      head: [['Shot Type', 'Percentage']],
      body: shotBody,
      theme: 'grid',
      headStyles: { fillColor: [155, 92, 255] },
    });
  }

  doc.save(defaultFilename);
};

// --- Mock Data ---
const performanceData: Record<string, { name: string; team: number; player: number }[]> = {
  '6': [
    { name: 'M1', team: 65, player: 70 },
    { name: 'M2', team: 72, player: 68 },
    { name: 'M3', team: 68, player: 75 },
    { name: 'M4', team: 85, player: 82 },
    { name: 'M5', team: 78, player: 90 },
    { name: 'M6', team: 82, player: 92 },
  ],
  '12': [
    { name: 'M1', team: 60, player: 65 }, { name: 'M2', team: 65, player: 60 },
    { name: 'M3', team: 70, player: 72 }, { name: 'M4', team: 68, player: 70 },
    { name: 'M5', team: 75, player: 80 }, { name: 'M6', team: 80, player: 78 },
    { name: 'M7', team: 85, player: 85 }, { name: 'M8', team: 82, player: 88 },
    { name: 'M9', team: 88, player: 84 }, { name: 'M10', team: 90, player: 92 },
    { name: 'M11', team: 85, player: 95 }, { name: 'M12', team: 92, player: 98 },
  ]
};

const shotDistribution = [
  { name: 'Smash', value: 85 },
  { name: 'Drop', value: 65 },
  { name: 'Clear', value: 45 },
  { name: 'Net', value: 70 },
  { name: 'Drive', value: 55 },
];

const skillData = [
  { subject: 'Speed', A: 120, fullMark: 150 },
  { subject: 'Power', A: 98, fullMark: 150 },
  { subject: 'Endurance', A: 130, fullMark: 150 },
  { subject: 'Technique', A: 145, fullMark: 150 },
  { subject: 'Strategy', A: 110, fullMark: 150 },
  { subject: 'Mental', A: 140, fullMark: 150 },
];

// --- Shared UI Components ---

const Card = ({ children, className = "", glow = false }: { children: React.ReactNode; className?: string; glow?: boolean }) => (
  <motion.div
    whileHover={{ y: -2 }}
    className={`bg-white/[0.03] backdrop-blur-xl border border-white/[0.08] rounded-[24px] p-6 relative overflow-hidden group ${className}`}
  >
    {glow && (
      <div className="absolute -top-24 -right-24 w-48 h-48 bg-[#22E58A]/5 blur-[80px] rounded-full group-hover:bg-[#22E58A]/10 transition-colors pointer-events-none" />
    )}
    {children}
  </motion.div>
);

const SidebarItem = ({ icon: Icon, label, active, onClick }: { icon: React.ElementType; label: string; active: boolean; onClick: () => void }) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center space-x-4 px-6 py-4 transition-all relative group ${active ? 'text-white' : 'text-slate-500 hover:text-slate-300'}`}
  >
    {active && (
      <motion.div
        layoutId="activePill"
        className="absolute left-0 w-1 h-8 bg-[#22E58A] rounded-r-full shadow-[0_0_15px_#22E58A]"
      />
    )}
    <Icon className={`w-5 h-5 ${active ? 'text-[#22E58A] drop-shadow-[0_0_8px_#22E58A]' : 'group-hover:text-slate-300'}`} />
    <span className="font-bold text-sm tracking-wide">{label}</span>
  </button>
);

const Toggle = ({ label, active, onToggle }: { label: string; active: boolean; onToggle: () => void }) => (
  <div className="flex items-center justify-between py-3">
    <span className="text-sm font-medium text-slate-300">{label}</span>
    <button
      onClick={onToggle}
      className={`w-11 h-6 rounded-full transition-colors relative flex items-center px-1 ${active ? 'bg-[#22E58A]' : 'bg-white/10'}`}
    >
      <motion.div
        animate={{ x: active ? 20 : 0 }}
        className={`w-4 h-4 rounded-full bg-white shadow-sm`}
      />
    </button>
  </div>
);

const SettingSection = ({ icon: Icon, title, children }: { icon: React.ElementType; title: string; children: React.ReactNode }) => (
  <div className="space-y-4 pt-8 first:pt-0">
    <div className="flex items-center space-x-3 mb-6">
      <div className="p-2.5 rounded-xl bg-[#22E58A]/10 border border-[#22E58A]/20">
        <Icon className="w-5 h-5 text-[#22E58A]" />
      </div>
      <h3 className="text-lg font-bold text-white uppercase tracking-wider">{title}</h3>
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
      {children}
    </div>
  </div>
);

const BadmintonCourt = ({ showHeatmap = true, rotation = 0, perspective = 1000 }: { showHeatmap?: boolean; rotation?: number; perspective?: number }) => (
  <div className="relative w-full h-full flex items-center justify-center p-8 transition-all duration-700 ease-out"
    style={{ transform: `perspective(${perspective}px) rotateX(${rotation}deg)` }}>
    <svg viewBox="0 0 610 1340" className="h-full w-auto drop-shadow-[0_0_50px_rgba(34,229,138,0.1)]" preserveAspectRatio="xMidYMid meet">
      {/* Background Court Color */}
      <rect x="0" y="0" width="610" height="1340" fill="rgba(34, 229, 138, 0.02)" />

      {/* Main Boundary */}
      <rect x="0" y="0" width="610" height="1340" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="6" />

      {/* Doubles Sidelines */}
      <line x1="46" y1="0" x2="46" y2="1340" stroke="rgba(255,255,255,0.15)" strokeWidth="3" />
      <line x1="564" y1="0" x2="564" y2="1340" stroke="rgba(255,255,255,0.15)" strokeWidth="3" />

      {/* Back Boundary (Singles vs Doubles) */}
      <line x1="0" y1="76" x2="610" y2="76" stroke="rgba(255,255,255,0.15)" strokeWidth="3" />
      <line x1="0" y1="1264" x2="610" y2="1264" stroke="rgba(255,255,255,0.15)" strokeWidth="3" />

      {/* Short Service Lines */}
      <line x1="0" y1="472" x2="610" y2="472" stroke="rgba(255,255,255,0.4)" strokeWidth="4" />
      <line x1="0" y1="868" x2="610" y2="868" stroke="rgba(255,255,255,0.4)" strokeWidth="4" />

      {/* Net Line */}
      <line x1="0" y1="670" x2="610" y2="670" stroke="#22E58A" strokeWidth="6" strokeDasharray="12 6" opacity="0.8" />

      {/* Center Service Line */}
      <line x1="305" y1="0" x2="305" y2="472" stroke="rgba(255,255,255,0.2)" strokeWidth="3" />
      <line x1="305" y1="868" x2="305" y2="1340" stroke="rgba(255,255,255,0.2)" strokeWidth="3" />

      {showHeatmap && (
        <g>
          <defs>
            <radialGradient id="heatGradient" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#22E58A" stopOpacity="0.7" />
              <stop offset="100%" stopColor="#22E58A" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="playerShadow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#18D2FF" stopOpacity="0.8" />
              <stop offset="100%" stopColor="#18D2FF" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* Heatmap zones */}
          <circle cx="150" cy="1100" r="140" fill="url(#heatGradient)" className="animate-pulse" style={{ animationDuration: '3s' }} />
          <circle cx="450" cy="1150" r="160" fill="url(#heatGradient)" style={{ animationDelay: '1.5s', animationDuration: '4s' }} className="animate-pulse" />
          <circle cx="305" cy="1000" r="100" fill="url(#heatGradient)" opacity="0.3" />

          {/* Active Trajectory */}
          <motion.path
            d="M 305,670 Q 200,850 150,1100"
            fill="none"
            stroke="#18D2FF"
            strokeWidth="5"
            strokeDasharray="15 10"
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={{ duration: 1.5, repeat: Infinity, repeatDelay: 0.5 }}
          />

          {/* Impact Marker */}
          <circle cx="150" cy="1100" r="8" fill="#18D2FF" className="shadow-[0_0_20px_#18D2FF]" />
          <circle cx="150" cy="1100" r="20" fill="none" stroke="#18D2FF" strokeWidth="2" opacity="0.5">
            <animate attributeName="r" from="8" to="40" dur="1s" repeatCount="indefinite" />
            <animate attributeName="opacity" from="0.5" to="0" dur="1s" repeatCount="indefinite" />
          </circle>
        </g>
      )}
    </svg>
  </div>
);

// --- Sub Views ---

const SettingsView = () => {
  const [settings, setSettings] = useState({
    twoFactor: false,
    aiOfficiating: true,
    humanLoop: 'Auto',
    sensorSync: true,
    trajectories: true,
    debugOverlay: false,
    notifications: true,
    storage: 'Cloud'
  });

  const [videoSource, setVideoSource] = useState<'camera' | 'upload' | 'url'>('camera');
  const [videoUrl, setVideoUrl] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setUploadFile(e.target.files[0]);
    }
  };

  return (
    <div className="space-y-12 pb-24">
      <Card className="p-10 divide-y divide-white/5 space-y-12">

        {/* 1. Profile & Account */}
        <SettingSection icon={User} title="Profile & Account Settings">
          <div className="space-y-6">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest block">Coach Profile</label>
            <div className="flex items-center space-x-8">
              <div className="w-24 h-24 rounded-3xl bg-slate-800 border-2 border-[#22E58A] flex items-center justify-center relative group cursor-pointer shadow-xl">
                <User className="w-10 h-10 text-white" />
                <div className="absolute inset-0 bg-black/60 rounded-3xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <Camera className="w-5 h-5 text-white" />
                </div>
              </div>
              <div className="flex-1 space-y-4">
                <div className="relative">
                  <input type="text" placeholder="Full Name" defaultValue="John Doe" className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3.5 text-sm text-white focus:border-[#22E58A]/50 outline-none transition-all" />
                  <User className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600" />
                </div>
                <div className="relative">
                  <input type="text" placeholder="Designation" defaultValue="Head Tactical Coach" className="w-full bg-white/5 border border-white/10 rounded-xl px-4 py-3.5 text-sm text-slate-400 outline-none cursor-not-allowed" disabled />
                  <Shield className="absolute right-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-700" />
                </div>
              </div>
            </div>
          </div>
          <div className="space-y-4">
            <Toggle label="Security: Two-Factor Authentication" active={settings.twoFactor} onToggle={() => setSettings(s => ({ ...s, twoFactor: !s.twoFactor }))} />
            <button className="flex items-center space-x-2 text-[#22E58A] text-xs font-bold uppercase tracking-wider hover:opacity-80 transition-opacity">
              <Lock className="w-3.5 h-3.5" />
              <span>Reset Portal Password</span>
            </button>
          </div>
        </SettingSection>

        {/* 2. Sport & Court Configuration */}
        <SettingSection icon={Globe} title="Sport & Field Logic">
          <div className="space-y-6">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest block">Analysis Discipline</label>
            <div className="grid grid-cols-2 gap-4">
              {['Badminton', 'Tennis', 'Squash', 'Table Tennis'].map(sport => (
                <button key={sport} className={`py-4 px-6 rounded-2xl text-xs font-bold border-2 transition-all ${sport === 'Badminton' ? 'bg-[#22E58A]/10 border-[#22E58A] text-[#22E58A]' : 'bg-white/5 border-white/10 text-slate-500 hover:border-white/20'}`}>
                  {sport}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-6">
            <div className="flex space-x-4">
              <div className="flex-1">
                <label className="text-[10px] text-slate-500 font-bold uppercase block mb-3">Court Mode</label>
                <select className="w-full bg-white/5 border border-white/10 rounded-xl py-3.5 px-4 text-sm text-white outline-none focus:border-[#22E58A]/50">
                  <option>Professional Singles</option>
                  <option>Professional Doubles</option>
                  <option>Recreational Standard</option>
                </select>
              </div>
              <div className="flex-1">
                <label className="text-[10px] text-slate-500 font-bold uppercase block mb-3">Net Threshold (m)</label>
                <input type="number" step="0.01" defaultValue="1.55" className="w-full bg-white/5 border border-white/10 rounded-xl py-3.5 px-4 text-sm text-white outline-none focus:border-[#22E58A]/50" />
              </div>
            </div>
            <div className="p-5 bg-[#22E58A]/5 border border-[#22E58A]/10 rounded-2xl flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="w-2 h-2 rounded-full bg-[#22E58A] animate-ping" />
                <span className="text-xs font-bold text-[#22E58A] uppercase tracking-widest">Active Mapping Engine</span>
              </div>
              <span className="text-xs text-slate-400 font-medium">Auto-Detection V2.4</span>
            </div>
          </div>
        </SettingSection>

        {/* 3. Camera & Sensor Settings */}
        <SettingSection icon={Camera} title="Hardware Integrations">
          <div className="space-y-6">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest block">Video Source Input</label>

            <div className="flex bg-white/5 p-1 rounded-xl mb-4">
              {['camera', 'upload', 'url'].map(type => (
                <button
                  key={type}
                  onClick={() => setVideoSource(type as any)}
                  className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${videoSource === type ? 'bg-[#22E58A] text-black shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}
                >
                  {type === 'url' ? 'Link/URL' : type}
                </button>
              ))}
            </div>

            <div className="space-y-4">
              {videoSource === 'url' && (
                <div className="relative group">
                  <input
                    type="text"
                    placeholder="rtsp:// or http:// stream url..."
                    value={videoUrl}
                    onChange={e => setVideoUrl(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-4 px-5 text-sm text-white outline-none focus:border-[#22E58A]/50 transition-all font-mono"
                  />
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 px-2 py-1 bg-white/10 rounded text-[9px] font-bold text-slate-400">LIVE</div>
                </div>
              )}

              {videoSource === 'upload' && (
                <div className="relative border-2 border-dashed border-white/10 rounded-xl p-8 text-center hover:border-[#22E58A]/50 transition-all group cursor-pointer bg-white/[0.01] hover:bg-white/[0.03]">
                  <input type="file" className="absolute inset-0 opacity-0 cursor-pointer z-10" onChange={handleFileUpload} accept="video/*" />
                  <div className="pointer-events-none transition-transform group-hover:scale-105 duration-300">
                    <div className="w-12 h-12 bg-[#22E58A]/10 rounded-full flex items-center justify-center mx-auto mb-4 group-hover:bg-[#22E58A]/20">
                      <Upload className="w-6 h-6 text-[#22E58A]" />
                    </div>
                    {uploadFile ? (
                      <div>
                        <p className="text-xs text-white font-bold mb-1">{uploadFile.name}</p>
                        <p className="text-[10px] text-slate-500 uppercase">{(uploadFile.size / 1024 / 1024).toFixed(2)} MB • Ready to Process</p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-xs text-white font-bold uppercase tracking-wide mb-1">Drop Match Video</p>
                        <p className="text-[10px] text-slate-500">Supports .MP4, .MOV (Max 4GB)</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {videoSource === 'camera' && (
                <div className="relative aspect-video bg-black rounded-xl overflow-hidden border border-white/10 flex items-center justify-center group">
                  <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1517649763962-0c623066013b?q=80&w=2670&auto=format&fit=crop')] bg-cover bg-center opacity-40 blur-sm brightness-50" />
                  <div className="z-10 text-center">
                    <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse mx-auto mb-2 shadow-[0_0_10px_#EF4444]" />
                    <p className="text-[10px] font-black uppercase tracking-widest text-red-500">Camera Active</p>
                  </div>
                </div>
              )}
            </div>
            <button className="w-full py-4 bg-[#22E58A] text-black font-black uppercase text-[10px] tracking-[0.2em] rounded-2xl shadow-lg hover:brightness-110 active:scale-[0.98] transition-all">
              Manual Calibration Sync
            </button>
          </div>
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-[10px] text-slate-500 font-bold uppercase block mb-3">Angle Preset</label>
                <select className="w-full bg-white/5 border border-white/10 rounded-xl py-3.5 px-4 text-xs text-white outline-none focus:border-[#22E58A]/50"><option>Top-Down Planar</option><option>Perspective Side</option></select>
              </div>
              <div>
                <label className="text-[10px] text-slate-500 font-bold uppercase block mb-3">Capture FPS</label>
                <select className="w-full bg-white/5 border border-white/10 rounded-xl py-3.5 px-4 text-xs text-white outline-none focus:border-[#22E58A]/50"><option>60 FPS (Standard)</option><option>120 FPS (Deep Analysis)</option></select>
              </div>
            </div>
            <Toggle label="Wearable Sensor Biometric Sync" active={settings.sensorSync} onToggle={() => setSettings(s => ({ ...s, sensorSync: !s.sensorSync }))} />
          </div>
        </SettingSection>

        {/* 4. AI & Analytics Settings */}
        <SettingSection icon={Cpu} title="Intelligence Core">
          <div className="space-y-6">
            <Toggle label="Automated Match Officiating" active={settings.aiOfficiating} onToggle={() => setSettings(s => ({ ...s, aiOfficiating: !s.aiOfficiating }))} />
            <div className="space-y-3">
              <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest block">Decision Confidence Floor</label>
              <div className="flex bg-white/5 rounded-xl p-1.5 border border-white/10">
                {['Low (80%)', 'Med (92%)', 'High (98%)'].map(t => (
                  <button key={t} className={`flex-1 py-2 text-[10px] font-black uppercase rounded-lg transition-all ${t.includes('Med') ? 'bg-[#22E58A] text-black shadow-lg' : 'text-slate-500 hover:text-slate-300'}`}>{t}</button>
                ))}
              </div>
            </div>
          </div>
          <div className="space-y-6">
            <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest block mb-1">Inference Priority</label>
            <select className="w-full bg-white/5 border border-white/10 rounded-xl py-4 px-5 text-sm text-white outline-none focus:border-[#22E58A]/50">
              <option>Balanced Accuracy</option>
              <option>Ultra-Fast Real-Time</option>
              <option>Deep Frame Analysis (Lagged)</option>
            </select>
            <div className="pt-2">
              <div className="flex justify-between mb-4">
                <label className="text-[10px] text-slate-500 font-bold uppercase tracking-widest block">Heatmap Smoothness</label>
                <span className="text-xs text-[#22E58A] font-bold">Level 8</span>
              </div>
              <input type="range" className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-[#22E58A]" />
            </div>
          </div>
        </SettingSection>

        {/* 5. System Footer */}
        <div className="pt-12 flex flex-col items-center text-center space-y-6">
          <div className="p-6 bg-white/[0.02] border border-white/5 rounded-[2rem] max-w-2xl w-full">
            <p className="text-slate-500 text-xs font-medium leading-relaxed">
              SPORTTWIN Enterprise Analytics Engine is running on <span className="text-white">v4.2.0-STABLE</span>.
              All tactical decisions are powered by proprietary Computer Vision models.
            </p>
            <div className="flex justify-center space-x-6 mt-6">
              <button className="text-[10px] font-black uppercase tracking-widest text-[#22E58A] hover:underline">Privacy Charter</button>
              <button className="text-[10px] font-black uppercase tracking-widest text-[#22E58A] hover:underline">API Documentation</button>
              <button className="text-[10px] font-black uppercase tracking-widest text-red-500 hover:underline">Account Termination</button>
            </div>
          </div>
          <div className="flex space-x-4">
            <button className="px-6 py-3 bg-white/5 border border-white/10 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-300 hover:bg-white/10 transition-all">Report Bug</button>
            <button className="px-6 py-3 bg-white/5 border border-white/10 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-300 hover:bg-white/10 transition-all">Check Updates</button>
          </div>
        </div>

      </Card>
    </div>
  );
}

const CoachDashboard = () => {
  const [dataRange, setDataRange] = useState('6');
  const [isGenerating, setIsGenerating] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  const handleGenerateDrill = () => {
    setIsGenerating(true);
    setTimeout(() => {
      setIsGenerating(false);
      setShowSuccess(true);
      setTimeout(() => setShowSuccess(false), 4000);
    }, 2500);
  };

  return (
    <div className="space-y-10">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        {[
          { label: 'Victory Probability', val: '74.2%', delta: '+12.5%', icon: Trophy, color: '#22E58A' },
          { label: 'Recovery Speed', val: '2.4s', delta: '-0.3s', icon: Activity, color: '#18D2FF' },
          { label: 'Precision Rating', val: '94.8', delta: '+2.1', icon: Target, color: '#9B5CFF' },
          { label: 'Smash Intensity', val: '318 km/h', delta: '+8km/h', icon: Zap, color: '#FFD700' },
        ].map((m, i) => (
          <Card key={i} glow className="border-white/10">
            <div className="flex justify-between items-start mb-6">
              <div className={`p-3 rounded-2xl bg-opacity-10`} style={{ backgroundColor: m.color }}>
                <m.icon className="w-6 h-6" style={{ color: m.color }} />
              </div>
              <span className={`text-[11px] font-black px-3 py-1.5 rounded-full ${m.delta.includes('+') ? 'bg-[#22E58A]/10 text-[#22E58A]' : 'bg-red-500/10 text-red-400'}`}>
                {m.delta}
              </span>
            </div>
            <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em] mb-1">{m.label}</p>
            <h3 className="text-3xl font-black text-white">{m.val}</h3>
          </Card>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        <Card className="lg:col-span-2">
          <div className="flex justify-between items-center mb-10">
            <div>
              <h3 className="text-xl font-bold text-white tracking-tight">Performance Velocity</h3>
              <p className="text-slate-500 text-sm mt-1">Global Team Baseline vs. Subject Output</p>
            </div>
            <select
              value={dataRange}
              onChange={(e) => setDataRange(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-xs font-bold text-white outline-none cursor-pointer hover:bg-white/10 transition-all"
            >
              <option value="6">Last 6 Sessions</option>
              <option value="12">Last 12 Sessions</option>
            </select>
          </div>
          <div className="h-[320px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={performanceData[dataRange]}>
                <defs>
                  <linearGradient id="colorTeam" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#18D2FF" stopOpacity={0.2} /><stop offset="95%" stopColor="#18D2FF" stopOpacity={0} /></linearGradient>
                  <linearGradient id="colorPlayer" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#22E58A" stopOpacity={0.2} /><stop offset="95%" stopColor="#22E58A" stopOpacity={0} /></linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.03)" />
                <XAxis dataKey="name" stroke="#475569" fontSize={11} axisLine={false} tickLine={false} tickMargin={15} />
                <YAxis hide />
                <Tooltip
                  cursor={{ stroke: 'rgba(255,255,255,0.1)', strokeWidth: 1 }}
                  contentStyle={{ backgroundColor: '#0B1220', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '16px', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}
                  itemStyle={{ fontSize: '11px', fontWeight: 'bold', padding: '4px 0' }}
                />
                <Area type="monotone" dataKey="team" stroke="#18D2FF" strokeWidth={3} fillOpacity={1} fill="url(#colorTeam)" dot={{ r: 4, fill: '#18D2FF', strokeWidth: 2, stroke: '#0B1220' }} activeDot={{ r: 6 }} />
                <Area type="monotone" dataKey="player" stroke="#22E58A" strokeWidth={3} fillOpacity={1} fill="url(#colorPlayer)" dot={{ r: 4, fill: '#22E58A', strokeWidth: 2, stroke: '#0B1220' }} activeDot={{ r: 6 }} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card>
          <h3 className="text-xl font-bold text-white mb-10 tracking-tight">Shot Proficiency</h3>
          <div className="space-y-8">
            {shotDistribution.map((s, i) => (
              <div key={i} className="space-y-3">
                <div className="flex justify-between text-[11px] font-black uppercase tracking-[0.15em]">
                  <span className="text-slate-400">{s.name}</span>
                  <span className="text-[#22E58A]">{s.value}%</span>
                </div>
                <div className="h-2.5 bg-white/5 rounded-full overflow-hidden border border-white/5">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${s.value}%` }}
                    transition={{ duration: 1.2, delay: i * 0.1, ease: "circOut" }}
                    className="h-full bg-gradient-to-r from-[#22E58A] to-[#18D2FF] rounded-full shadow-[0_0_15px_rgba(34,229,138,0.3)]"
                  />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-12 p-5 bg-white/[0.02] border border-white/5 rounded-2xl">
            <div className="flex items-center space-x-3">
              <div className="p-2 bg-[#9B5CFF]/10 rounded-lg"><Info className="w-4 h-4 text-[#9B5CFF]" /></div>
              <p className="text-[10px] text-slate-400 font-medium leading-relaxed">Cross-court drop accuracy improved by <span className="text-white font-bold">14%</span> compared to previous session baseline.</p>
            </div>
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-10">
        <Card className="lg:col-span-2 relative h-[600px] flex flex-col p-0 overflow-hidden bg-black/60 group">
          <div className="p-8 absolute top-0 left-0 z-10 w-full flex justify-between items-start">
            <div className="bg-black/40 backdrop-blur-md p-4 rounded-2xl border border-white/10">
              <h3 className="text-xl font-bold text-white tracking-tight">Spatial Coverage</h3>
              <p className="text-[#22E58A] text-[10px] font-black uppercase tracking-[0.2em] mt-1 flex items-center">
                <span className="w-1.5 h-1.5 bg-[#22E58A] rounded-full animate-pulse mr-2.5 shadow-[0_0_5px_#22E58A]" />
                Digital Twin Live
              </p>
            </div>
            <div className="flex space-x-3">
              <button className="p-3 bg-black/40 backdrop-blur-md rounded-xl border border-white/10 hover:bg-white/10 transition-all text-white shadow-xl"><Maximize2 className="w-4 h-4" /></button>
              <button className="p-3 bg-black/40 backdrop-blur-md rounded-xl border border-white/10 hover:bg-white/10 transition-all text-white shadow-xl"><RefreshCw className="w-4 h-4" /></button>
            </div>
          </div>
          <div className="flex-1 w-full"><BadmintonCourt /></div>

          <div className="absolute bottom-8 left-8 z-10 flex space-x-3">
            {['Front', 'Mid', 'Back'].map(zone => (
              <div key={zone} className="bg-black/60 backdrop-blur-xl border border-white/10 px-4 py-2.5 rounded-xl flex items-center space-x-3">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{zone}</span>
                <span className="text-xs font-bold text-white">{zone === 'Mid' ? '92%' : '44%'}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card className="flex flex-col bg-gradient-to-b from-white/[0.04] to-transparent">
          <div className="flex items-center space-x-4 mb-8">
            <div className="w-12 h-12 bg-[#22E58A]/10 rounded-2xl flex items-center justify-center shadow-inner">
              <Zap className="w-6 h-6 text-[#22E58A] drop-shadow-[0_0_8px_#22E58A]" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white tracking-tight">AI Tactical Advice</h3>
              <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest">Real-time Optimization</p>
            </div>
          </div>

          <div className="flex-1 space-y-6">
            <div className="bg-white/[0.02] border border-white/5 p-6 rounded-2xl space-y-4">
              <p className="text-slate-300 text-sm leading-relaxed italic">
                "Subject is over-committing to backhand clears, leaving the forehand mid-court exposed to flick-net transitions. Recommend lateral agility drills with <span className="text-[#22E58A] font-bold">140ms</span> faster reaction thresholds."
              </p>
              <div className="h-[1px] bg-white/5 w-full" />
              <div className="flex justify-between items-center">
                <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Confidence Score</span>
                <span className="text-xs font-bold text-[#18D2FF]">96.4%</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="p-5 bg-white/5 rounded-2xl border border-white/10">
                <p className="text-[9px] text-slate-500 font-bold uppercase mb-2">Fatigue Risk</p>
                <p className="text-white text-sm font-bold">Low (12%)</p>
              </div>
              <div className="p-5 bg-white/5 rounded-2xl border border-white/10">
                <p className="text-[9px] text-slate-500 font-bold uppercase mb-2">Mental Focus</p>
                <p className="text-white text-sm font-bold">Optimal</p>
              </div>
            </div>

            <button
              onClick={handleGenerateDrill}
              disabled={isGenerating || showSuccess}
              className={`w-full py-5 font-black uppercase text-xs tracking-[0.2em] rounded-2xl transition-all flex items-center justify-center space-x-3 ${showSuccess ? 'bg-[#22E58A]/10 text-[#22E58A] border border-[#22E58A]/40' : 'bg-[#22E58A] text-black shadow-[0_20px_40px_rgba(34,229,138,0.2)] hover:scale-[1.02] active:scale-95'}`}
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Synthesizing Plan...</span>
                </>
              ) : showSuccess ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Plan Ready for Review</span>
                </>
              ) : (
                <>
                  <FileText className="w-4 h-4" />
                  <span>Generate Drill Plan</span>
                </>
              )}
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
};

const ARAnalysis = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [rotation, setRotation] = useState(15);
  const [speed, setSpeed] = useState(1);
  const [progress, setProgress] = useState(14.24);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>;
    if (isPlaying) {
      interval = setInterval(() => {
        setProgress(p => (p >= 150 ? 0 : p + 0.05 * speed));
      }, 16); // ~60fps
    }
    return () => clearInterval(interval);
  }, [isPlaying, speed]);

  const formatTime = (seconds: number) => {
    const min = Math.floor(seconds / 60);
    const sec = (seconds % 60).toFixed(2);
    return `${min.toString().padStart(2, '0')}:${sec.toString().padStart(5, '0')}`;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-10 h-full">
      <div className="lg:col-span-3 space-y-8">
        <div className="bg-[#040810] rounded-[3rem] overflow-hidden relative border border-white/10 aspect-video flex items-center justify-center group shadow-2xl">
          <div className="absolute inset-0 bg-gradient-to-t from-[#040810] via-transparent to-transparent z-10" />

          {/* Dynamic Grid Background */}
          <div className="absolute inset-0 opacity-10 pointer-events-none" style={{ backgroundImage: 'radial-gradient(circle, #22E58A 1px, transparent 1px)', backgroundSize: '40px 40px' }} />

          <div className="w-3/5 h-[120%] transition-all duration-500 ease-in-out">
            <BadmintonCourt showHeatmap={isPlaying} rotation={rotation} perspective={1200} />
          </div>

          <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none overflow-hidden">
            <motion.div
              initial={{ opacity: 0.1 }}
              animate={{ opacity: isPlaying ? [0.1, 0.15, 0.1] : 0.05 }}
              transition={{ duration: 3, repeat: Infinity }}
              className="text-white font-black text-[12vw] uppercase tracking-[0.3em] rotate-[-5deg] select-none"
            >
              AR CORE
            </motion.div>
          </div>

          {/* Velocity HUD */}
          <AnimatePresence>
            {isPlaying && (
              <motion.div
                initial={{ x: -100, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                exit={{ x: -100, opacity: 0 }}
                className="absolute top-12 left-12 z-30 space-y-4"
              >
                <div className="bg-black/60 backdrop-blur-xl border-l-4 border-[#22E58A] p-6 rounded-r-2xl shadow-2xl">
                  <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest mb-1">Velocity</p>
                  <p className="text-4xl font-black text-white">{(240 + Math.sin(progress) * 40).toFixed(0)} <span className="text-lg text-slate-500">km/h</span></p>
                </div>
                <div className="bg-black/60 backdrop-blur-xl border-l-4 border-[#18D2FF] p-6 rounded-r-2xl shadow-2xl">
                  <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest mb-1">Impact G</p>
                  <p className="text-2xl font-black text-white">{(8.4 + Math.cos(progress) * 2).toFixed(1)} <span className="text-sm text-slate-500">g-force</span></p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Video Controls Overlay */}
          <div className="absolute bottom-10 left-10 right-10 z-40 flex items-center space-x-8 bg-black/40 backdrop-blur-2xl border border-white/10 p-6 rounded-[2rem] shadow-2xl">
            <div className="flex space-x-3">
              <button
                onClick={() => setIsPlaying(!isPlaying)}
                className="w-14 h-14 bg-[#22E58A] rounded-full text-black flex items-center justify-center hover:scale-110 active:scale-95 transition-all shadow-[0_0_30px_rgba(34,229,138,0.5)]"
              >
                {isPlaying ? <Pause className="w-7 h-7 fill-current" /> : <Play className="w-7 h-7 fill-current translate-x-0.5" />}
              </button>
              <button
                onClick={() => setProgress(0)}
                className="w-14 h-14 bg-white/5 rounded-full text-white flex items-center justify-center hover:bg-white/10 transition-all border border-white/10"
              >
                <RotateCcw className="w-6 h-6" />
              </button>
            </div>

            <div className="flex-1 space-y-3">
              <div className="flex justify-between items-center text-[11px] font-black uppercase tracking-widest text-slate-400">
                <span>Timestamp: {formatTime(progress)}</span>
                <span className="text-white">Full Match Sequence #042</span>
              </div>
              <div className="h-2 bg-white/10 rounded-full overflow-hidden relative cursor-pointer group/progress">
                <div className="absolute inset-0 bg-white/10 opacity-0 group-hover/progress:opacity-100 transition-opacity" />
                <motion.div
                  className="h-full bg-gradient-to-r from-[#22E58A] to-[#18D2FF] shadow-[0_0_15px_rgba(34,229,138,0.5)]"
                  style={{ width: `${(progress / 150) * 100}%` }}
                />
              </div>
            </div>

            <div className="flex items-center space-x-4">
              <div className="bg-white/5 rounded-xl border border-white/10 p-1 flex">
                {[0.5, 1, 2].map(s => (
                  <button
                    key={s}
                    onClick={() => setSpeed(s)}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-black transition-all ${speed === s ? 'bg-[#22E58A] text-black' : 'text-slate-500 hover:text-white'}`}
                  >
                    {s}x
                  </button>
                ))}
              </div>
              <span className="text-white font-mono font-bold text-sm min-w-[80px] text-right">02:30.00</span>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-8">
          {[
            { label: 'Avg Clear Height', val: isPlaying ? (12 + Math.sin(progress) * 4).toFixed(1) + ' cm' : '14.2 cm', color: '#18D2FF' },
            { label: 'Out/In Confidence', val: '98.8%', color: '#22E58A' },
            { label: 'Current Rally', val: '12 Strokes', color: '#9B5CFF' },
          ].map((s, i) => (
            <Card key={i} className="py-6 text-center border-white/10">
              <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em] mb-2">{s.label}</p>
              <p className="text-3xl font-black text-white" style={{ textShadow: `0 0 20px ${s.color}40` }}>{s.val}</p>
            </Card>
          ))}
        </div>
      </div>

      <div className="space-y-8">
        <Card className="h-full bg-white/[0.02]">
          <div className="flex items-center space-x-3 mb-10 border-b border-white/5 pb-6">
            <div className="p-2.5 rounded-xl bg-[#22E58A]/10"><Settings className="w-5 h-5 text-[#22E58A]" /></div>
            <h3 className="text-lg font-bold text-white tracking-tight">Lens Controls</h3>
          </div>

          <div className="space-y-12">
            <div>
              <div className="flex justify-between mb-5">
                <label className="text-[10px] text-slate-500 font-black uppercase tracking-widest">Pitch Angle</label>
                <span className="text-xs text-[#22E58A] font-black">{rotation}°</span>
              </div>
              <input
                type="range" min="0" max="60" value={rotation}
                onChange={(e) => setRotation(parseInt(e.target.value))}
                className="w-full h-1.5 bg-white/10 rounded-lg appearance-none cursor-pointer accent-[#22E58A]"
              />
            </div>

            <div className="space-y-6 pt-6 border-t border-white/5">
              <label className="text-[10px] text-slate-500 font-black uppercase tracking-widest block">View Interpolation</label>
              <div className="grid grid-cols-1 gap-3">
                {['Tactical Top-Down', 'Player POV', 'Full Immersive 3D', 'Heatmap Topographic'].map((m, i) => (
                  <button
                    key={m}
                    className={`w-full py-4 px-5 text-left rounded-2xl text-[11px] font-bold border transition-all ${i === 2 ? 'bg-[#22E58A]/10 border-[#22E58A] text-[#22E58A]' : 'bg-white/5 border-white/10 text-slate-500 hover:border-white/20'}`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-10 space-y-4">
              <button
                onClick={() => { setIsExporting(true); setTimeout(() => setIsExporting(false), 2000); }}
                className="w-full py-5 bg-[#22E58A] text-black font-black uppercase text-xs tracking-[0.25em] rounded-2xl flex items-center justify-center space-x-3 shadow-2xl hover:brightness-110 active:scale-95 transition-all"
              >
                {isExporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                <span>{isExporting ? 'Packaging...' : 'Export AR Set'}</span>
              </button>
              <p className="text-[9px] text-slate-600 font-bold uppercase text-center tracking-widest">Supports 4K/60 H.264 HEVC</p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
};

// --- Video Analysis View ---
const API_HOST = import.meta.env.VITE_API_URL || (import.meta.env.PROD ? '' : 'http://localhost:8000');
const API_BASE = `${API_HOST}/api/v1`;
const WS_HOST = import.meta.env.VITE_WS_URL || (import.meta.env.PROD ? `wss://${window.location.host}` : 'ws://localhost:8000');

const VideoAnalysis = () => {
  const [inputMode, setInputMode] = useState<'camera' | 'upload' | 'url'>('camera');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<any>(null);
  const [liveResults, setLiveResults] = useState<any[]>([]);
  const [videoUrl, setVideoUrl] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [sessionId] = useState(() => 'session_' + Date.now());
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number>(0);

  // --- Camera ---
  const startCamera = useCallback(async () => {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720, facingMode: 'environment' },
        audio: false,
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        streamRef.current = stream;
        setCameraActive(true);
      }
    } catch (e: any) {
      setError('Camera access denied. Please allow camera permission.');
    }
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraActive(false);
    setIsAnalyzing(false);
    cancelAnimationFrame(animFrameRef.current);
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
  }, []);

  const startCameraAnalysis = useCallback(() => {
    if (!videoRef.current || !canvasRef.current) return;
    setIsAnalyzing(true);
    setLiveResults([]);
    setError(null);

    const wsUrl = `${WS_HOST}/api/v1/camera/ws/${sessionId}`;
    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      const sendFrame = () => {
        if (!videoRef.current || !canvasRef.current || ws.readyState !== WebSocket.OPEN) return;
        const canvas = canvasRef.current;
        const video = videoRef.current;
        canvas.width = video.videoWidth || 640;
        canvas.height = video.videoHeight || 480;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0);
          const b64 = canvas.toDataURL('image/jpeg', 0.7);
          ws.send(JSON.stringify({ type: 'frame', data: b64 }));
        }
        animFrameRef.current = setTimeout(() => requestAnimationFrame(sendFrame), 200) as any;
      };
      sendFrame();
    };

    ws.onmessage = (ev) => {
      try {
        const data = JSON.parse(ev.data);
        setLiveResults(prev => [...prev.slice(-50), data]);
        setAnalysisResult(data);
        
        // Draw real-time over camera
        if (overlayCanvasRef.current && videoRef.current) {
           const ctx = overlayCanvasRef.current.getContext('2d');
           if (ctx) {
             overlayCanvasRef.current.width = videoRef.current.videoWidth || 640;
             overlayCanvasRef.current.height = videoRef.current.videoHeight || 480;
             ctx.clearRect(0, 0, overlayCanvasRef.current.width, overlayCanvasRef.current.height);
             
             if (data.players) {
                data.players.forEach((p: any) => {
                  const [x, y, w, h] = p.bbox;
                  ctx.strokeStyle = '#22E58A';
                  ctx.lineWidth = 3;
                  ctx.strokeRect(x, y, w, h);
                });
             }
             if (data.shuttlecock?.position) {
                const sx = data.shuttlecock.position.x * overlayCanvasRef.current.width;
                const sy = data.shuttlecock.position.y * overlayCanvasRef.current.height;
                ctx.beginPath();
                ctx.arc(sx, sy, 8, 0, Math.PI * 2);
                ctx.fillStyle = '#FF4D6A';
                ctx.fill();
             }
           }
        }
      } catch { }
    };

    ws.onerror = () => setError('WebSocket connection failed');
    ws.onclose = () => setIsAnalyzing(false);
  }, [sessionId]);

  // --- Upload ---
  const handleUpload = useCallback(async () => {
    if (!uploadFile) return;
    setIsAnalyzing(true);
    setError(null);
    setUploadProgress(0);
    setAnalysisResult(null);

    const formData = new FormData();
    formData.append('file', uploadFile);

    try {
      // Simulate progress
      const progressInterval = setInterval(() => {
        setUploadProgress(p => Math.min(p + Math.random() * 15, 90));
      }, 500);

      const res = await fetch(`${API_BASE}/camera/analyze-video`, {
        method: 'POST',
        body: formData,
      });
      clearInterval(progressInterval);
      setUploadProgress(100);

      if (!res.ok) throw new Error(`Server error: ${res.status}`);
      const data = await res.json();
      console.log('[BadmintonVision] Analysis result:', data);
      console.log('[BadmintonVision] Frames count:', data.frames?.length);
      setAnalysisResult(data);
    } catch (e: any) {
      setError(e.message || 'Upload failed');
    } finally {
      setIsAnalyzing(false);
    }
  }, [uploadFile]);

  // --- URL ---
  const handleUrlAnalysis = useCallback(async () => {
    if (!videoUrl.trim()) return;
    setIsAnalyzing(true);
    setError(null);
    setAnalysisResult(null);
    setUploadProgress(0);

    try {
      const progressInterval = setInterval(() => {
        setUploadProgress(p => Math.min(p + Math.random() * 10, 85));
      }, 800);

      const res = await fetch(`${API_BASE}/camera/analyze-url`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: videoUrl, session_id: sessionId }),
      });
      clearInterval(progressInterval);
      setUploadProgress(100);

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || `Server error: ${res.status}`);
      }
      const data = await res.json();
      setAnalysisResult(data);
    } catch (e: any) {
      setError(e.message || 'URL analysis failed');
    } finally {
      setIsAnalyzing(false);
    }
  }, [videoUrl, sessionId]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopCamera();
      if (wsRef.current) wsRef.current.close();
    };
  }, [stopCamera]);

  const lastResult = analysisResult;
  const shotColors: Record<string, string> = {
    smash: '#FF4D6A', drop: '#FFB347', clear: '#22E58A',
    drive: '#18D2FF', net_shot: '#9B5CFF', lob: '#FFD700', cross_court: '#FF6B9D',
  };

  return (
    <div className="space-y-8">
      {/* Input Mode Selector */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {[
          { id: 'camera' as const, icon: Camera, label: 'Live Camera', desc: 'Real-time analysis from device camera', color: '#FF4D6A' },
          { id: 'upload' as const, icon: Upload, label: 'Video Upload', desc: 'Upload MP4/MOV for deep analysis', color: '#22E58A' },
          { id: 'url' as const, icon: Link, label: 'Video URL', desc: 'Analyze from YouTube or direct link', color: '#18D2FF' },
        ].map(mode => (
          <motion.button
            key={mode.id}
            onClick={() => { setInputMode(mode.id); setAnalysisResult(null); setError(null); setUploadProgress(0); }}
            whileHover={{ y: -3 }}
            whileTap={{ scale: 0.98 }}
            className={`relative p-8 rounded-[2rem] border-2 transition-all text-left group overflow-hidden ${inputMode === mode.id
              ? 'border-[' + mode.color + '] bg-white/[0.06] shadow-[0_0_40px_rgba(34,229,138,0.1)]'
              : 'border-white/10 bg-white/[0.02] hover:border-white/20'
              }`}
          >
            <div className="absolute -top-16 -right-16 w-40 h-40 rounded-full blur-[60px] opacity-20 transition-opacity group-hover:opacity-40" style={{ background: mode.color }} />
            <div className="relative z-10">
              <div className="w-14 h-14 rounded-2xl flex items-center justify-center mb-5 transition-colors" style={{ background: mode.color + '15' }}>
                <mode.icon className="w-7 h-7" style={{ color: mode.color }} />
              </div>
              <h3 className="text-xl font-black text-white mb-1">{mode.label}</h3>
              <p className="text-slate-500 text-xs font-medium">{mode.desc}</p>
            </div>
            {inputMode === mode.id && (
              <motion.div layoutId="activeInput" className="absolute bottom-0 left-0 right-0 h-1 rounded-t-full" style={{ background: mode.color }} />
            )}
          </motion.button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8" id="video-analysis-report">
        {/* Left: Input Panel */}
        <div className="lg:col-span-2 space-y-6">
          <Card className="overflow-hidden">
            {/* Camera Input */}
            {inputMode === 'camera' && (
              <div className="space-y-6">
                <div className="relative aspect-video bg-black rounded-2xl overflow-hidden border border-white/10">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-contain"
                  />
                  <canvas ref={canvasRef} className="hidden" />
                  <canvas ref={overlayCanvasRef} className="absolute inset-0 w-full h-full pointer-events-none object-contain" />

                  {!cameraActive && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-black/60 to-black/80">
                      <div className="w-24 h-24 rounded-full bg-white/5 border-2 border-dashed border-white/20 flex items-center justify-center mb-6 animate-pulse">
                        <Camera className="w-10 h-10 text-slate-500" />
                      </div>
                      <p className="text-slate-400 text-sm font-bold mb-6">No camera feed active</p>
                      <button
                        onClick={startCamera}
                        className="px-8 py-4 bg-[#FF4D6A] text-white font-black uppercase text-xs tracking-[0.2em] rounded-2xl shadow-[0_10px_40px_rgba(255,77,106,0.3)] hover:brightness-110 active:scale-95 transition-all flex items-center space-x-3"
                      >
                        <Camera className="w-4 h-4" />
                        <span>Start Camera</span>
                      </button>
                    </div>
                  )}

                  {cameraActive && (
                    <>
                      <div className="absolute top-4 left-4 z-10 flex items-center space-x-2">
                        <div className="w-3 h-3 bg-red-500 rounded-full animate-pulse shadow-[0_0_10px_#EF4444]" />
                        <span className="text-[10px] font-black text-red-400 uppercase tracking-widest">LIVE</span>
                      </div>
                      {isAnalyzing && lastResult && (
                        <div className="absolute top-4 right-4 z-10 bg-black/60 backdrop-blur-xl p-3 rounded-xl border border-white/10">
                          <div className="text-[9px] text-slate-400 font-bold uppercase">Confidence</div>
                          <div className="text-lg font-black text-[#22E58A]">{(lastResult.confidence * 100).toFixed(1)}%</div>
                        </div>
                      )}
                    </>
                  )}
                </div>

                <div className="flex space-x-4">
                  {cameraActive && !isAnalyzing && (
                    <button
                      onClick={startCameraAnalysis}
                      className="flex-1 py-4 bg-[#22E58A] text-black font-black uppercase text-xs tracking-[0.2em] rounded-2xl shadow-lg hover:brightness-110 active:scale-95 transition-all flex items-center justify-center space-x-3"
                    >
                      <Play className="w-4 h-4" />
                      <span>Start Analysis</span>
                    </button>
                  )}
                  {isAnalyzing && (
                    <button
                      onClick={() => { wsRef.current?.send(JSON.stringify({ type: 'stop' })); wsRef.current?.close(); setIsAnalyzing(false); }}
                      className="flex-1 py-4 bg-red-500/20 border border-red-500/40 text-red-400 font-black uppercase text-xs tracking-[0.2em] rounded-2xl hover:bg-red-500/30 transition-all flex items-center justify-center space-x-3"
                    >
                      <StopCircle className="w-4 h-4" />
                      <span>Stop Analysis</span>
                    </button>
                  )}
                  {cameraActive && (
                    <button
                      onClick={stopCamera}
                      className="px-6 py-4 bg-white/5 border border-white/10 text-slate-300 font-black uppercase text-xs rounded-2xl hover:bg-white/10 transition-all"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Upload Input */}
            {inputMode === 'upload' && (
              <div className="space-y-6">
                {!analysisResult?.frames ? (
                  <>
                    <div className="relative border-2 border-dashed border-white/10 rounded-2xl p-12 text-center hover:border-[#22E58A]/40 transition-all group cursor-pointer bg-white/[0.01] hover:bg-white/[0.03]">
                      <input
                        type="file"
                        className="absolute inset-0 opacity-0 cursor-pointer z-10"
                        onChange={e => { if (e.target.files?.[0]) { setUploadFile(e.target.files[0]); setAnalysisResult(null); setError(null); } }}
                        accept="video/*"
                      />
                      <div className="pointer-events-none transition-transform group-hover:scale-105 duration-300">
                        <div className="w-20 h-20 bg-[#22E58A]/10 rounded-full flex items-center justify-center mx-auto mb-6 group-hover:bg-[#22E58A]/20 transition-colors">
                          <Upload className="w-10 h-10 text-[#22E58A]" />
                        </div>
                        {uploadFile ? (
                          <div>
                            <p className="text-sm text-white font-bold mb-2">{uploadFile.name}</p>
                            <p className="text-[10px] text-slate-500 uppercase tracking-widest">{(uploadFile.size / 1024 / 1024).toFixed(2)} MB • Ready to Analyze</p>
                          </div>
                        ) : (
                          <div>
                            <p className="text-sm text-white font-bold uppercase tracking-wide mb-2">Drop Match Video Here</p>
                            <p className="text-xs text-slate-500">Supports MP4, MOV, AVI, MKV (Max 500MB)</p>
                          </div>
                        )}
                      </div>
                    </div>

                    {uploadFile && (
                      <button
                        onClick={handleUpload}
                        disabled={isAnalyzing}
                        className="w-full py-5 bg-[#22E58A] text-black font-black uppercase text-xs tracking-[0.2em] rounded-2xl shadow-[0_15px_40px_rgba(34,229,138,0.2)] hover:brightness-110 active:scale-95 transition-all flex items-center justify-center space-x-3 disabled:opacity-50"
                      >
                        {isAnalyzing ? (
                          <><Loader2 className="w-4 h-4 animate-spin" /><span>Analyzing Video...</span></>
                        ) : (
                          <><Crosshair className="w-4 h-4" /><span>Analyze Video</span></>
                        )}
                      </button>
                    )}

                    {isAnalyzing && (
                      <div className="space-y-3">
                        <div className="flex justify-between text-[10px] font-black uppercase tracking-widest">
                          <span className="text-slate-400">Processing</span>
                          <span className="text-[#22E58A]">{uploadProgress.toFixed(0)}%</span>
                        </div>
                        <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                          <motion.div
                            className="h-full bg-gradient-to-r from-[#22E58A] to-[#18D2FF] rounded-full"
                            animate={{ width: `${uploadProgress}%` }}
                            transition={{ duration: 0.3 }}
                          />
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="relative aspect-video bg-black rounded-2xl overflow-hidden border border-white/10">
                    <video
                      src={URL.createObjectURL(uploadFile!)}
                      autoPlay
                      loop
                      playsInline
                      controls
                      className="w-full h-full object-contain"
                      onTimeUpdate={(e) => {
                        if (!overlayCanvasRef.current) return;
                        const video = e.currentTarget;
                        const canvas = overlayCanvasRef.current;
                        const fps = analysisResult.video?.fps || 30;
                        const targetFrameIdx = Math.floor(video.currentTime * fps);
                        
                        let bestFrame = analysisResult.frames[0];
                        for (const f of analysisResult.frames) {
                            if (f.frame <= targetFrameIdx) bestFrame = f;
                            else break;
                        }
                        
                        const ctx = canvas.getContext('2d');
                        if (ctx && bestFrame) {
                            canvas.width = video.videoWidth || 640;
                            canvas.height = video.videoHeight || 480;
                            ctx.clearRect(0, 0, canvas.width, canvas.height);
                            
                            const playerColors = ['#22E58A', '#18D2FF', '#9B5CFF', '#FFD700'];
                            
                            // Draw players
                            if (bestFrame.players) {
                                bestFrame.players.forEach((p: any, idx: number) => {
                                    const [x, y, w, h] = p.bbox;
                                    const color = playerColors[idx % playerColors.length];
                                    const conf = p.confidence || p.pose_confidence || 0;
                                    
                                    // Bounding box with rounded corners effect
                                    ctx.strokeStyle = color;
                                    ctx.lineWidth = 2;
                                    ctx.strokeRect(x, y, w, h);
                                    
                                    // Corner accents for premium look
                                    const cornerLen = Math.min(20, w / 4, h / 4);
                                    ctx.lineWidth = 4;
                                    ctx.strokeStyle = color;
                                    // Top-left
                                    ctx.beginPath(); ctx.moveTo(x, y + cornerLen); ctx.lineTo(x, y); ctx.lineTo(x + cornerLen, y); ctx.stroke();
                                    // Top-right
                                    ctx.beginPath(); ctx.moveTo(x + w - cornerLen, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + cornerLen); ctx.stroke();
                                    // Bottom-left
                                    ctx.beginPath(); ctx.moveTo(x, y + h - cornerLen); ctx.lineTo(x, y + h); ctx.lineTo(x + cornerLen, y + h); ctx.stroke();
                                    // Bottom-right
                                    ctx.beginPath(); ctx.moveTo(x + w - cornerLen, y + h); ctx.lineTo(x + w, y + h); ctx.lineTo(x + w, y + h - cornerLen); ctx.stroke();
                                    
                                    // Label background
                                    const label = `Player ${p.id || idx + 1}  ${(conf * 100).toFixed(0)}%`;
                                    ctx.font = '600 14px Inter, system-ui, sans-serif';
                                    const textWidth = ctx.measureText(label).width;
                                    const labelY = Math.max(22, y - 6);
                                    
                                    ctx.fillStyle = color + 'CC';
                                    ctx.fillRect(x, labelY - 16, textWidth + 12, 22);
                                    
                                    ctx.fillStyle = '#000';
                                    ctx.fillText(label, x + 6, labelY);
                                    
                                    // Court position tag (small, below box)
                                    if (p.court_position) {
                                        ctx.font = '500 11px Inter, system-ui, sans-serif';
                                        const posLabel = p.court_position.replace('_', ' ');
                                        ctx.fillStyle = 'rgba(0,0,0,0.6)';
                                        ctx.fillRect(x, y + h + 2, ctx.measureText(posLabel).width + 8, 16);
                                        ctx.fillStyle = color;
                                        ctx.fillText(posLabel, x + 4, y + h + 14);
                                    }
                                    
                                    // Draw movement trail (shows where the player has moved)
                                    if (p.trail && p.trail.length > 1) {
                                        ctx.beginPath();
                                        ctx.moveTo(
                                            p.trail[0].cx * canvas.width,
                                            p.trail[0].cy * canvas.height
                                        );
                                        for (let ti = 1; ti < p.trail.length; ti++) {
                                            ctx.lineTo(
                                                p.trail[ti].cx * canvas.width,
                                                p.trail[ti].cy * canvas.height
                                            );
                                        }
                                        ctx.strokeStyle = color + '80';
                                        ctx.lineWidth = 2;
                                        ctx.setLineDash([3, 3]);
                                        ctx.stroke();
                                        ctx.setLineDash([]);
                                        
                                        // Small dots at each trail position
                                        p.trail.forEach((tp: any) => {
                                            ctx.beginPath();
                                            ctx.arc(tp.cx * canvas.width, tp.cy * canvas.height, 3, 0, Math.PI * 2);
                                            ctx.fillStyle = color + '60';
                                            ctx.fill();
                                        });
                                    }
                                });
                            }
                            // Draw shuttlecock (only if confident)
                            if (bestFrame.shuttlecock?.position && bestFrame.shuttlecock.confidence > 0.15) {
                                const sx = bestFrame.shuttlecock.position.x * canvas.width;
                                const sy = bestFrame.shuttlecock.position.y * canvas.height;
                                
                                // Glow effect
                                ctx.shadowColor = '#FF4D6A';
                                ctx.shadowBlur = 15;
                                ctx.beginPath();
                                ctx.arc(sx, sy, 7, 0, Math.PI * 2);
                                ctx.fillStyle = '#FF4D6A';
                                ctx.fill();
                                ctx.shadowBlur = 0;
                                
                                ctx.strokeStyle = '#FFF';
                                ctx.lineWidth = 2;
                                ctx.stroke();
                                
                                // Shuttle label
                                ctx.font = '600 11px Inter, system-ui, sans-serif';
                                ctx.fillStyle = 'rgba(255,77,106,0.85)';
                                ctx.fillRect(sx + 10, sy - 8, 50, 16);
                                ctx.fillStyle = '#FFF';
                                ctx.fillText('Shuttle', sx + 14, sy + 4);
                                
                                // Draw trail
                                if (bestFrame.shuttlecock.trail && bestFrame.shuttlecock.trail.length > 1) {
                                    ctx.beginPath();
                                    ctx.moveTo(bestFrame.shuttlecock.trail[0].x * canvas.width, bestFrame.shuttlecock.trail[0].y * canvas.height);
                                    bestFrame.shuttlecock.trail.forEach((t: any) => {
                                        ctx.lineTo(t.x * canvas.width, t.y * canvas.height);
                                    });
                                    ctx.strokeStyle = '#FF4D6A';
                                    ctx.lineWidth = 2;
                                    ctx.setLineDash([4, 4]);
                                    ctx.stroke();
                                    ctx.setLineDash([]);
                                }
                            }
                        }
                      }}
                    />
                    <canvas ref={overlayCanvasRef} className="absolute inset-0 w-full h-full pointer-events-none object-contain" />
                  </div>
                )}
              </div>
            )}

            {/* URL Input */}
            {inputMode === 'url' && (
              <div className="space-y-6">
                <div>
                  <label className="text-[10px] text-slate-500 font-black uppercase tracking-widest block mb-3">Video URL</label>
                  <div className="relative group">
                    <Link className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-[#18D2FF] transition-colors" />
                    <input
                      type="text"
                      value={videoUrl}
                      onChange={e => setVideoUrl(e.target.value)}
                      placeholder="https://www.youtube.com/watch?v=... or direct .mp4 link"
                      className="w-full bg-white/5 border border-white/10 rounded-2xl py-5 pl-14 pr-6 text-white focus:outline-none focus:border-[#18D2FF]/50 transition-all text-sm font-mono placeholder:text-slate-600"
                    />
                    <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center space-x-2">
                      <div className="px-2 py-1 bg-white/10 rounded text-[9px] font-bold text-slate-400">URL</div>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {['YouTube', 'Direct Link', 'RTSP Stream'].map(type => (
                    <div key={type} className="p-4 bg-white/[0.03] border border-white/10 rounded-xl text-center">
                      <Video className="w-5 h-5 text-[#18D2FF] mx-auto mb-2" />
                      <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">{type}</p>
                    </div>
                  ))}
                </div>

                <button
                  onClick={handleUrlAnalysis}
                  disabled={isAnalyzing || !videoUrl.trim()}
                  className="w-full py-5 bg-[#18D2FF] text-black font-black uppercase text-xs tracking-[0.2em] rounded-2xl shadow-[0_15px_40px_rgba(24,210,255,0.2)] hover:brightness-110 active:scale-95 transition-all flex items-center justify-center space-x-3 disabled:opacity-50"
                >
                  {isAnalyzing ? (
                    <><Loader2 className="w-4 h-4 animate-spin" /><span>Analyzing URL...</span></>
                  ) : (
                    <><MonitorPlay className="w-4 h-4" /><span>Analyze Video URL</span></>
                  )}
                </button>

                {isAnalyzing && (
                  <div className="space-y-3">
                    <div className="flex justify-between text-[10px] font-black uppercase tracking-widest">
                      <span className="text-slate-400">Fetching & Analyzing</span>
                      <span className="text-[#18D2FF]">{uploadProgress.toFixed(0)}%</span>
                    </div>
                    <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                      <motion.div
                        className="h-full bg-gradient-to-r from-[#18D2FF] to-[#9B5CFF] rounded-full"
                        animate={{ width: `${uploadProgress}%` }}
                        transition={{ duration: 0.3 }}
                      />
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>

          {/* Error */}
          {error && (
            <motion.div
              initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
              className="p-5 bg-red-500/10 border border-red-500/30 rounded-2xl flex items-center space-x-4"
            >
              <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
              <p className="text-sm text-red-300 font-medium">{error}</p>
              <button onClick={() => setError(null)} className="ml-auto text-red-400 hover:text-white"><X className="w-4 h-4" /></button>
            </motion.div>
          )}

          {/* Analysis Results — Video Summary */}
          {lastResult && lastResult.video && (
            <Card className="space-y-8">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xl font-black text-white">Analysis Complete</h3>
                  <p className="text-slate-500 text-[10px] font-bold uppercase tracking-widest mt-1">Full Match Breakdown</p>
                </div>
                <div className="flex items-center space-x-2">
                  <CheckCircle2 className="w-5 h-5 text-[#22E58A]" />
                  <span className="text-[#22E58A] text-xs font-black">{lastResult.summary?.avg_confidence ? (lastResult.summary.avg_confidence * 100).toFixed(1) + '% avg conf' : 'Done'}</span>
                </div>
              </div>

              {/* Video stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Duration', val: lastResult.video.duration_s?.toFixed(1) + 's', icon: Clock, color: '#18D2FF' },
                  { label: 'Frames Analyzed', val: lastResult.video.analyzed_frames, icon: MonitorPlay, color: '#22E58A' },
                  { label: 'Resolution', val: `${lastResult.video.resolution?.w}×${lastResult.video.resolution?.h}`, icon: Maximize2, color: '#9B5CFF' },
                  { label: 'FPS', val: lastResult.video.fps?.toFixed(0), icon: Zap, color: '#FFD700' },
                ].map((s, i) => (
                  <div key={i} className="p-5 bg-white/[0.03] border border-white/10 rounded-2xl text-center">
                    <s.icon className="w-5 h-5 mx-auto mb-3" style={{ color: s.color }} />
                    <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest mb-1">{s.label}</p>
                    <p className="text-lg font-black text-white">{s.val}</p>
                  </div>
                ))}
              </div>

              {/* Detection stats */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { label: 'Player Detections', val: lastResult.summary?.player_detections ?? 0, color: '#FF4D6A' },
                  { label: 'Shuttle Detections', val: lastResult.summary?.shuttle_detections ?? 0, color: '#22E58A' },
                  { label: 'Shots Classified', val: lastResult.summary?.shots_classified ?? 0, color: '#18D2FF' },
                  { label: 'Max Speed', val: (lastResult.summary?.max_speed_kmh ?? 0) + ' km/h', color: '#FFD700' },
                ].map((s, i) => (
                  <div key={i} className="p-5 bg-white/[0.03] border border-white/10 rounded-2xl">
                    <div className="w-2 h-2 rounded-full mb-3" style={{ background: s.color }} />
                    <p className="text-[9px] text-slate-500 font-bold uppercase tracking-widest mb-1">{s.label}</p>
                    <p className="text-xl font-black text-white">{s.val}</p>
                  </div>
                ))}
              </div>

              {/* Shot distribution chart */}
              {lastResult.summary?.shot_distribution && Object.keys(lastResult.summary.shot_distribution).length > 0 && (
                <div>
                  <h4 className="text-sm font-black text-white uppercase tracking-widest mb-6">Shot Distribution</h4>
                  <div className="space-y-4">
                    {Object.entries(lastResult.summary.shot_distribution as Record<string, number>).sort((a, b) => (b[1] as number) - (a[1] as number)).map(([shot, pct], i) => (
                      <div key={shot} className="space-y-2">
                        <div className="flex justify-between text-[11px] font-black uppercase tracking-wider">
                          <span className="text-slate-400 flex items-center space-x-2">
                            <CircleDot className="w-3 h-3" style={{ color: shotColors[shot] || '#888' }} />
                            <span>{shot.replace('_', ' ')}</span>
                          </span>
                          <span style={{ color: shotColors[shot] || '#22E58A' }}>{pct}%</span>
                        </div>
                        <div className="h-2.5 bg-white/5 rounded-full overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${pct}%` }}
                            transition={{ duration: 1, delay: i * 0.1 }}
                            className="h-full rounded-full"
                            style={{ background: `linear-gradient(90deg, ${shotColors[shot] || '#22E58A'}, ${shotColors[shot] || '#22E58A'}80)` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          )}
        </div>

        {/* Right: Live Analysis Panel */}
        <div className="space-y-6">
          {/* ML Model Status */}
          <Card className="bg-gradient-to-b from-white/[0.04] to-transparent">
            <div className="flex items-center space-x-3 mb-6">
              <div className="p-2.5 rounded-xl bg-[#9B5CFF]/10 border border-[#9B5CFF]/20">
                <Cpu className="w-5 h-5 text-[#9B5CFF]" />
              </div>
              <div>
                <h3 className="text-sm font-black text-white uppercase tracking-wider">ML Pipeline</h3>
                <p className="text-[9px] text-slate-500 font-bold">OpenCV-based • CPU Mode</p>
              </div>
            </div>
            <div className="space-y-3">
              {[
                { label: 'Player Detection', status: 'MOG2 + Contour', color: '#22E58A' },
                { label: 'Shuttle Tracking', status: 'Blob + Kalman', color: '#18D2FF' },
                { label: 'Pose Estimation', status: 'Geometric', color: '#FFD700' },
                { label: 'Shot Classification', status: 'Rule Engine', color: '#FF4D6A' },
                { label: 'Court Detection', status: 'Hough Lines', color: '#9B5CFF' },
                { label: 'Motion Analysis', status: 'Optical Flow', color: '#FF6B9D' },
              ].map(m => (
                <div key={m.label} className="flex items-center justify-between p-3 bg-white/[0.02] rounded-xl border border-white/5">
                  <div className="flex items-center space-x-3">
                    <div className="w-2 h-2 rounded-full animate-pulse" style={{ background: m.color, boxShadow: `0 0 8px ${m.color}` }} />
                    <span className="text-[10px] font-bold text-slate-300">{m.label}</span>
                  </div>
                  <span className="text-[9px] text-slate-500 font-bold uppercase">{m.status}</span>
                </div>
              ))}
            </div>
          </Card>

          {/* Live Frame Stats (when camera analyzing) */}
          {isAnalyzing && lastResult && !lastResult.video && (
            <Card className="space-y-5">
              <div className="flex items-center space-x-3 mb-4">
                <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse shadow-[0_0_8px_#EF4444]" />
                <h3 className="text-sm font-black text-white uppercase tracking-wider">Live Analysis</h3>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 bg-white/[0.03] rounded-xl">
                  <p className="text-[9px] text-slate-500 font-bold uppercase mb-1">Players</p>
                  <p className="text-2xl font-black text-white">{lastResult.players?.length ?? 0}</p>
                </div>
                <div className="p-4 bg-white/[0.03] rounded-xl">
                  <p className="text-[9px] text-slate-500 font-bold uppercase mb-1">Shuttle</p>
                  <p className="text-2xl font-black" style={{ color: lastResult.shuttlecock ? '#22E58A' : '#FF4D6A' }}>
                    {lastResult.shuttlecock ? 'TRACKED' : 'LOST'}
                  </p>
                </div>
                <div className="p-4 bg-white/[0.03] rounded-xl">
                  <p className="text-[9px] text-slate-500 font-bold uppercase mb-1">Speed</p>
                  <p className="text-2xl font-black text-[#18D2FF]">{lastResult.speed_kmh ?? 0}</p>
                </div>
                <div className="p-4 bg-white/[0.03] rounded-xl">
                  <p className="text-[9px] text-slate-500 font-bold uppercase mb-1">Shot</p>
                  <p className="text-lg font-black text-[#9B5CFF] uppercase">{lastResult.shot_type?.type ?? '—'}</p>
                </div>
              </div>

              {lastResult.motion && (
                <div className="p-4 bg-white/[0.03] rounded-xl">
                  <div className="flex justify-between mb-2">
                    <span className="text-[9px] text-slate-500 font-bold uppercase">Activity</span>
                    <span className="text-[10px] font-black uppercase" style={{ color: lastResult.motion.activity === 'high_action' ? '#FF4D6A' : lastResult.motion.activity === 'active_play' ? '#22E58A' : '#888' }}>
                      {lastResult.motion.activity?.replace('_', ' ')}
                    </span>
                  </div>
                  <div className="h-1.5 bg-white/5 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-[#22E58A] to-[#FF4D6A] rounded-full transition-all" style={{ width: `${Math.min(lastResult.motion.magnitude * 10, 100)}%` }} />
                  </div>
                </div>
              )}

              {lastResult.boundary && (
                <div className={`p-4 rounded-xl text-center font-black text-xl uppercase tracking-widest ${lastResult.boundary.decision === 'IN'
                  ? 'bg-[#22E58A]/10 text-[#22E58A] border border-[#22E58A]/30'
                  : 'bg-red-500/10 text-red-400 border border-red-500/30'
                  }`}>
                  {lastResult.boundary.decision}
                </div>
              )}

              <div className="pt-3 text-center">
                <p className="text-[9px] text-slate-600 font-bold uppercase tracking-widest">
                  Frame #{lastResult.frame} • {lastResult.fps?.toFixed(1)} FPS
                </p>
              </div>
            </Card>
          )}

          {/* Player Cards */}
          {lastResult?.players && lastResult.players.length > 0 && (
            <Card className="space-y-4">
              <h3 className="text-sm font-black text-white uppercase tracking-wider mb-4">Detected Players</h3>
              {lastResult.players.map((p: any) => (
                <div key={p.id} className="p-4 bg-white/[0.03] rounded-xl border border-white/5 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 rounded-xl bg-[#18D2FF]/10 flex items-center justify-center">
                        <User className="w-5 h-5 text-[#18D2FF]" />
                      </div>
                      <div>
                        <p className="text-xs font-black text-white">Player {p.id}</p>
                        <p className="text-[9px] text-slate-500 uppercase font-bold">{p.side} court</p>
                      </div>
                    </div>
                    <span className="text-[10px] font-black px-3 py-1 rounded-full bg-[#22E58A]/10 text-[#22E58A]">
                      {(p.confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <span className="text-[9px] bg-white/5 px-2 py-1 rounded-lg font-bold text-slate-300 uppercase">{p.pose?.replace('_', ' ')}</span>
                    <span className="text-[9px] bg-white/5 px-2 py-1 rounded-lg font-bold text-slate-300 uppercase">{p.court_position}</span>
                    {p.is_smashing && <span className="text-[9px] bg-[#FF4D6A]/10 px-2 py-1 rounded-lg font-bold text-[#FF4D6A] uppercase">Smashing!</span>}
                  </div>
                </div>
              ))}
            </Card>
          )}

          {/* Quick Actions */}
          <Card className="space-y-3">
            <h3 className="text-sm font-black text-white uppercase tracking-wider mb-4">Actions</h3>
            <button
              onClick={async () => {
                try {
                  await fetch(`${API_BASE}/camera/reset/${sessionId}`, { method: 'POST' });
                  setAnalysisResult(null);
                  setLiveResults([]);
                  setUploadProgress(0);
                } catch { }
              }}
              className="w-full py-3.5 bg-white/5 border border-white/10 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-300 hover:bg-white/10 transition-all flex items-center justify-center space-x-2"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset Session</span>
            </button>
            <button
              onClick={() => {
                if (lastResult) {
                  exportToPDF('video-analysis-report', `BadmintonVision_Analysis_${Date.now()}.pdf`);
                }
              }}
              disabled={!lastResult}
              className="w-full py-3.5 bg-[#22E58A] text-black rounded-xl text-[10px] font-black uppercase tracking-widest hover:brightness-110 active:scale-95 transition-all flex items-center justify-center space-x-2 disabled:opacity-30"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export PDF Report</span>
            </button>
            <button
              onClick={() => {
                if (lastResult) {
                  generateDataDrivenPDF(lastResult, `BadmintonVision_DataReport_${Date.now()}.pdf`);
                }
              }}
              disabled={!lastResult}
              className="w-full py-3.5 bg-white/10 border border-[#18D2FF]/30 rounded-xl text-[10px] font-black uppercase tracking-widest text-[#18D2FF] hover:bg-white/20 transition-all flex items-center justify-center space-x-2 disabled:opacity-30"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Export Old Data Report (PDF)</span>
            </button>
            <button
              onClick={() => {
                if (lastResult) {
                  const blob = new Blob([JSON.stringify(lastResult, null, 2)], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url; a.download = `analysis_${Date.now()}.json`; a.click();
                  URL.revokeObjectURL(url);
                }
              }}
              disabled={!lastResult}
              className="w-full py-3.5 bg-white/5 border border-white/10 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-300 hover:bg-white/10 transition-all flex items-center justify-center space-x-2 disabled:opacity-30"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export Raw Data (JSON)</span>
            </button>
          </Card>
        </div>
      </div>
    </div>
  );
};

const PlayerReport = () => (
  <div className="space-y-10" id="player-report">
    <div className="flex justify-end">
      <button
        onClick={() => exportToPDF('player-report', `Player_Report_${Date.now()}.pdf`)}
        className="px-6 py-3 bg-[#22E58A] text-black rounded-xl text-[10px] font-black uppercase tracking-widest hover:brightness-110 active:scale-95 transition-all flex items-center justify-center space-x-2"
      >
        <Download className="w-3.5 h-3.5" />
        <span>Export PDF Report</span>
      </button>
    </div>
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
      <Card className="flex flex-col items-center justify-center py-12 bg-white/[0.02] border-white/10 overflow-visible">
        <div className="text-center mb-10">
          <h3 className="text-2xl font-black text-white tracking-tight">Biometric Skill Matrix</h3>
          <p className="text-slate-500 text-[10px] font-bold uppercase tracking-[0.2em] mt-1">Relative to Professional Top 10</p>
        </div>
        <div className="w-full h-[450px]">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart cx="50%" cy="50%" outerRadius="80%" data={skillData}>
              <PolarGrid stroke="rgba(255,255,255,0.08)" />
              <PolarAngleAxis dataKey="subject" tick={{ fill: '#94A3B8', fontSize: 12, fontWeight: 'bold' }} />
              <PolarRadiusAxis angle={30} domain={[0, 150]} tick={false} axisLine={false} />
              <Radar
                name="Skill"
                dataKey="A"
                stroke="#22E58A"
                strokeWidth={3}
                fill="#22E58A"
                fillOpacity={0.15}
                dot={{ r: 4, fill: '#22E58A' }}
              />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-8">
        {[
          { label: 'Condition Status', val: 'PEAK', icon: Activity, color: '#22E58A' },
          { label: 'Latency Response', val: '210ms', icon: Clock, color: '#18D2FF' },
          { label: 'Match Load', val: 'Medium', icon: Shield, color: '#9B5CFF' },
          { label: 'Career Volume', val: '1,420h', icon: User, color: '#FFD700' },
        ].map((item, i) => (
          <Card key={i} className="flex flex-col items-center justify-center text-center p-8 bg-gradient-to-br from-white/[0.04] to-transparent">
            <div className={`w-16 h-16 rounded-[2rem] bg-opacity-10 flex items-center justify-center mb-6 shadow-xl`} style={{ backgroundColor: item.color }}>
              <item.icon className="w-8 h-8" style={{ color: item.color }} />
            </div>
            <p className="text-slate-500 text-[10px] font-black uppercase tracking-[0.2em] mb-1">{item.label}</p>
            <h4 className="text-3xl font-black text-white">{item.val}</h4>
          </Card>
        ))}

        <Card className="col-span-2 p-8 bg-white/[0.01]">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-lg font-bold text-white tracking-tight">Injury Risk Probability</h3>
            <span className="px-4 py-1.5 bg-[#22E58A]/10 text-[#22E58A] text-[10px] font-black rounded-full uppercase tracking-widest">Nominal</span>
          </div>
          <div className="flex items-end space-x-2 h-20">
            {[4, 2, 5, 8, 3, 2, 4, 1, 2, 3, 4, 2].map((h, i) => (
              <div key={i} className="flex-1 bg-white/5 rounded-t-lg transition-all hover:bg-[#22E58A]/40 group relative" style={{ height: `${h * 10}%` }}>
                <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-black text-[#22E58A] text-[9px] font-bold px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity">
                  Load: {h * 12}
                </div>
              </div>
            ))}
          </div>
          <p className="text-[10px] text-slate-500 font-medium mt-6 leading-relaxed">Load analysis suggests optimal performance with no immediate risk of ligament strain detected by joint-tracking CV.</p>
        </Card>
      </div>
    </div>
  </div>
);

// --- Main App Logic ---

// --- ChatBot Component ---

const ChatBot = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<{ role: 'user' | 'bot'; content: string }[]>([
    { role: 'bot', content: "Hello! I'm your AI Badminton Coach. Ask me anything about the game, tactics, or your performance!" }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim()) return;

    const userMessage = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', content: userMessage }]);
    setIsLoading(true);

    try {
      const response = await fetch(`${API_BASE}/chat/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: userMessage }),
      });

      if (!response.body) throw new Error('No response body');
      
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let botResponse = '';

      setMessages(prev => [...prev, { role: 'bot', content: '' }]);

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        botResponse += chunk;
        setMessages(prev => {
          const newMessages = [...prev];
          newMessages[newMessages.length - 1].content = botResponse;
          return newMessages;
        });
      }
    } catch (error) {
      console.error('Chat error:', error);
      setMessages(prev => [...prev, { role: 'bot', content: "Sorry, I'm having trouble connecting right now. Please try again later." }]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed bottom-8 right-8 z-[100]">
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.95 }}
            className="absolute bottom-20 right-0 w-[400px] h-[600px] bg-[#0B1220]/95 backdrop-blur-2xl border border-white/10 rounded-[32px] shadow-[0_20px_50px_rgba(0,0,0,0.5)] overflow-hidden flex flex-col"
          >
            {/* Header */}
            <div className="p-6 border-bottom border-white/5 bg-gradient-to-r from-[#22E58A]/10 to-[#18D2FF]/10 flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <div className="p-2 bg-[#22E58A]/20 rounded-xl">
                  <Zap className="w-5 h-5 text-[#22E58A]" />
                </div>
                <div>
                  <h3 className="text-sm font-black text-white uppercase tracking-widest">AI Master Coach</h3>
                  <div className="flex items-center space-x-1.5 pt-0.5">
                    <span className="w-1.5 h-1.5 bg-[#22E58A] rounded-full animate-pulse" />
                    <span className="text-[9px] font-bold text-[#22E58A] uppercase tracking-wider">Online</span>
                  </div>
                </div>
              </div>
              <button onClick={() => setIsOpen(false)} className="p-2 hover:bg-white/5 rounded-lg transition-colors">
                <X className="w-5 h-5 text-slate-500" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6 scrollbar-hide">
              {messages.map((m, i) => (
                <motion.div
                  initial={{ opacity: 0, x: m.role === 'user' ? 10 : -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  key={i}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`max-w-[85%] p-4 rounded-2xl text-sm leading-relaxed ${
                    m.role === 'user' 
                      ? 'bg-[#18D2FF] text-black font-medium rounded-tr-none' 
                      : 'bg-white/5 border border-white/10 text-slate-200 rounded-tl-none'
                  }`}>
                    {m.content}
                  </div>
                </motion.div>
              ))}
              <div ref={messagesEndRef} />
            </div>

            {/* Input */}
            <div className="p-6 border-t border-white/5 bg-black/20">
              <div className="relative">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyPress={(e) => e.key === 'Enter' && handleSend()}
                  placeholder="Ask about your game..."
                  className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-6 pr-14 text-sm text-white placeholder:text-slate-600 outline-none focus:border-[#22E58A]/50 transition-all"
                />
                <button
                  onClick={handleSend}
                  disabled={isLoading || !input.trim()}
                  className="absolute right-2 top-2 p-2.5 bg-[#22E58A] text-black rounded-xl shadow-lg hover:scale-105 active:scale-95 transition-all disabled:opacity-50 disabled:scale-100"
                >
                  {isLoading ? <Loader2 className="w-5 h-5 animate-spin" /> : <Send className="w-5 h-5" />}
                </button>
              </div>
              <p className="text-[10px] text-center text-slate-600 mt-4 font-bold uppercase tracking-widest">Powered by NVIDIA Gemma 2</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <motion.button
        whileHover={{ scale: 1.05 }}
        whileTap={{ scale: 0.95 }}
        onClick={() => setIsOpen(!isOpen)}
        className={`w-16 h-16 rounded-full flex items-center justify-center shadow-2xl transition-all ${
          isOpen ? 'bg-white/10 border border-white/20' : 'bg-[#22E58A] text-black shadow-[0_15px_30px_rgba(34,229,138,0.3)]'
        }`}
      >
        {isOpen ? <X className="w-8 h-8" /> : <MessageSquare className="w-8 h-8" />}
      </motion.button>
    </div>
  );
};

export default function App() {
  const [appState, setAppState] = useState('splash');
  const [activeTab, setActiveTab] = useState('coach');

  return (
    <div className="min-h-screen text-slate-200 selection:bg-[#22E58A] selection:text-black font-sans" style={{ background: COLORS.bg }}>
      <AnimatePresence mode="wait">
        {appState === 'splash' && (
          <SplashScreen key="splash" onFinish={() => setAppState('login')} />
        )}

        {appState === 'login' && (
          <LoginPage key="login" onLogin={() => setAppState('dashboard')} />
        )}

        {appState === 'dashboard' && (
          <motion.div key="dashboard" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="flex">
            {/* Navigation Sidebar */}
            <aside className="w-80 bg-black/40 backdrop-blur-3xl border-r border-white/5 flex flex-col fixed inset-y-0 z-50 shadow-[20px_0_40px_rgba(0,0,0,0.5)]">
              <div className="p-10">
                <div className="flex items-center space-x-4 mb-14 select-none group">
                  <div className="w-12 h-12 bg-gradient-to-br from-[#22E58A] to-[#18D2FF] rounded-[1.25rem] flex items-center justify-center shadow-[0_0_30px_rgba(34,229,138,0.4)] group-hover:scale-110 transition-transform">
                    <Activity className="text-black w-7 h-7" />
                  </div>
                  <span className="text-3xl font-black tracking-tighter text-white">SPORT<span className="text-[#22E58A]">TWIN</span></span>
                </div>

                <nav className="space-y-2">
                  <SidebarItem icon={LayoutDashboard} label="Global Dashboard" active={activeTab === 'coach'} onClick={() => setActiveTab('coach')} />
                  <SidebarItem icon={Video} label="Video Analysis" active={activeTab === 'video'} onClick={() => setActiveTab('video')} />
                  <SidebarItem icon={Activity} label="Session History" active={activeTab === 'matches'} onClick={() => setActiveTab('matches')} />
                  <SidebarItem icon={FileText} label="Player Biometrics" active={activeTab === 'reports'} onClick={() => setActiveTab('reports')} />
                  <SidebarItem icon={Box} label="AR Analysis" active={activeTab === 'ar'} onClick={() => setActiveTab('ar')} />
                  <div className="h-[1px] bg-white/5 my-6 mx-4" />
                  <SidebarItem icon={Settings} label="System Config" active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} />
                </nav>
              </div>

              <div className="mt-auto p-10 border-t border-white/5">
                <div onClick={() => setAppState('login')} className="flex items-center space-x-5 p-4 rounded-3xl hover:bg-white/5 transition-all cursor-pointer group border border-transparent hover:border-white/5 shadow-inner">
                  <div className="w-14 h-14 rounded-[1.25rem] border-2 border-[#22E58A] p-0.5 shadow-lg group-hover:rotate-6 transition-transform">
                    <div className="w-full h-full bg-slate-800 rounded-[1.1rem] flex items-center justify-center text-white font-black text-xl">JD</div>
                  </div>
                  <div className="flex-1">
                    <p className="text-sm font-black text-white group-hover:text-[#22E58A] transition-colors">John Doe</p>
                    <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest mt-0.5">Logout Session</p>
                  </div>
                </div>
              </div>
            </aside>

            {/* Main Content Area */}
            <main className="flex-1 ml-80 p-12 max-w-[1700px] mx-auto min-h-screen">
              <header className="flex justify-between items-start mb-16">
                <div className="space-y-2">
                  <h1 className="text-5xl font-black text-white tracking-tighter">
                    {activeTab === 'coach' && "Strategic Command"}
                    {activeTab === 'video' && "Video Analysis Engine"}
                    {activeTab === 'reports' && "Bio-Mechanical Analysis"}
                    {activeTab === 'ar' && "AR Digital Twin Engine"}
                    {activeTab === 'settings' && "System Parameters"}
                    {activeTab === 'matches' && "Match Archive"}
                  </h1>
                  <p className="text-slate-500 font-bold uppercase tracking-[0.3em] text-xs">
                    {activeTab === 'video' ? 'Camera • Upload • URL Analysis' : activeTab === 'ar' ? 'Live LIDAR + CV Inference' : 'Multisport Intelligence Framework'}
                  </p>
                </div>

                <div className="flex items-center space-x-6">
                  <div className="relative group">
                    <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                    <input
                      type="text"
                      placeholder="Search Session ID..."
                      className="bg-white/5 border border-white/10 rounded-2xl py-3.5 pl-12 pr-6 text-xs text-white outline-none focus:border-[#22E58A]/40 transition-all w-64"
                    />
                  </div>
                  <div className="bg-white/5 border border-white/10 rounded-2xl px-6 py-3.5 flex items-center space-x-4 shadow-xl">
                    <div className="w-2.5 h-2.5 bg-[#22E58A] rounded-full animate-pulse shadow-[0_0_15px_#22E58A]" />
                    <span className="text-[11px] font-black text-slate-300 uppercase tracking-widest">Engine Online</span>
                  </div>
                  <button className="p-3.5 bg-[#22E58A] rounded-2xl text-black shadow-lg hover:scale-110 active:scale-95 transition-all">
                    <Bell className="w-5 h-5" />
                  </button>
                </div>
              </header>

              <AnimatePresence mode="wait">
                <motion.div
                  key={activeTab}
                  initial={{ opacity: 0, y: 30 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -30 }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                >
                  {activeTab === 'coach' && <CoachDashboard />}
                  {activeTab === 'video' && <VideoAnalysis />}
                  {activeTab === 'reports' && <PlayerReport />}
                  {activeTab === 'ar' && <ARAnalysis />}
                  {activeTab === 'settings' && <SettingsView />}
                  {activeTab === 'matches' && (
                    <Card className="flex flex-col items-center justify-center min-h-[600px] bg-white/[0.01]">
                      <div className="w-24 h-24 rounded-[2rem] bg-white/5 flex items-center justify-center mb-8"><Trophy className="w-10 h-10 text-slate-700" /></div>
                      <h3 className="text-2xl font-black text-white tracking-tight">Archive Empty</h3>
                      <p className="text-slate-500 mt-4 max-w-sm text-center leading-relaxed">Incoming tactical data streams will appear here once the session tracking commences.</p>
                      <button className="mt-10 px-10 py-4 bg-white/5 border border-white/10 rounded-2xl text-[11px] font-black uppercase tracking-[0.3em] text-white hover:bg-[#22E58A] hover:text-black transition-all">Initiate Stream</button>
                    </Card>
                  )}
                </motion.div>
              </AnimatePresence>
            </main>
          </motion.div>
        )}
      </AnimatePresence>
      <ChatBot />
    </div>
  );
}

const SplashScreen = ({ onFinish }: { onFinish: () => void }) => {
  useEffect(() => {
    const timer = setTimeout(onFinish, 3500);
    return () => clearTimeout(timer);
  }, [onFinish]);

  return (
    <motion.div exit={{ opacity: 0 }} className="fixed inset-0 z-[100] flex flex-col items-center justify-center bg-[#060B14]">
      <motion.div
        initial={{ scale: 0.5, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ duration: 1, ease: "circOut" }}
        className="relative"
      >
        <div className="w-32 h-32 bg-gradient-to-br from-[#22E58A] to-[#18D2FF] rounded-[2.5rem] flex items-center justify-center shadow-[0_0_100px_rgba(34,229,138,0.4)] mb-10 overflow-hidden relative group">
          <Activity className="text-black w-14 h-14 relative z-10" />
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 8, repeat: Infinity, ease: "linear" }}
            className="absolute inset-0 bg-white/10 scale-[1.5] origin-center rotate-45"
          />
        </div>
        <motion.div
          animate={{ scale: [1, 1.4, 1], opacity: [0.3, 0.6, 0.3] }}
          transition={{ duration: 3, repeat: Infinity }}
          className="absolute inset-0 bg-[#22E58A] blur-[60px] rounded-full -z-10"
        />
      </motion.div>
      <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.6 }} className="text-center">
        <h1 className="text-5xl font-black text-white tracking-tighter">
          SPORT<span className="text-[#22E58A]">TWIN</span>
        </h1>
        <p className="text-[#22E58A] font-black uppercase tracking-[0.6em] text-[10px] mt-3">Tactical Intelligence Portal</p>
      </motion.div>
      <motion.div initial={{ width: 0 }} animate={{ width: 300 }} transition={{ delay: 1, duration: 1.5, ease: "circOut" }} className="h-[2px] bg-gradient-to-r from-transparent via-[#22E58A] to-transparent mt-8" />
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 0.4 }} transition={{ delay: 2 }} className="absolute bottom-12 text-[10px] font-bold text-slate-500 uppercase tracking-widest">Initializing Neural Kernels...</motion.p>
    </motion.div>
  );
};

const LoginPage = ({ onLogin }: { onLogin: () => void }) => {
  const [isRegister, setIsRegister] = useState(false);
  const [loading, setLoading] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regSuccess, setRegSuccess] = useState(false);

  // Login fields
  const [loginEmail, setLoginEmail] = useState('coach@sporttwin.ai');
  const [loginPassword, setLoginPassword] = useState('password');

  // Register fields
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regConfirm, setRegConfirm] = useState('');
  const [regRole, setRegRole] = useState('player');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setTimeout(() => onLogin(), 2000);
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setRegError(null);
    setRegSuccess(false);

    if (!regName.trim()) { setRegError('Full name is required'); return; }
    if (!regEmail.trim()) { setRegError('Email is required'); return; }
    if (regPassword.length < 6) { setRegError('Password must be at least 6 characters'); return; }
    if (regPassword !== regConfirm) { setRegError('Passwords do not match'); return; }

    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: regEmail,
          password: regPassword,
          full_name: regName,
          role: regRole,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.detail || 'Registration failed');
      }
      setRegSuccess(true);
      setTimeout(() => {
        setIsRegister(false);
        setLoginEmail(regEmail);
        setRegSuccess(false);
      }, 2000);
    } catch (err: any) {
      setRegError(err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  const roles = [
    { value: 'player', label: 'Player', icon: User },
    { value: 'coach', label: 'Coach', icon: Target },
    { value: 'official', label: 'Official', icon: Shield },
  ];

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-6 relative overflow-hidden" style={{ background: COLORS.bg }}>
      {/* Decorative BG elements */}
      <div className="absolute top-1/4 -left-20 w-[500px] h-[500px] bg-[#22E58A]/5 blur-[150px] rounded-full" />
      <div className="absolute bottom-1/4 -right-20 w-[400px] h-[400px] bg-[#18D2FF]/5 blur-[150px] rounded-full" />

      <motion.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }} className="w-full max-w-lg z-10">
        <div className="text-center mb-12">
          <div className="w-20 h-20 bg-gradient-to-br from-[#22E58A] to-[#18D2FF] rounded-[2rem] flex items-center justify-center mx-auto mb-8 shadow-2xl">
            <Shield className="text-black w-10 h-10" />
          </div>
          <h2 className="text-4xl font-black text-white tracking-tight">
            {isRegister ? 'Create New Node' : 'Security Node Authorization'}
          </h2>
          <p className="text-slate-500 text-[10px] font-bold uppercase tracking-[0.4em] mt-3">
            {isRegister ? 'Register Protocol Identity' : 'Enter Protocol Credentials'}
          </p>
        </div>

        {/* Login / Register Toggle */}
        <div className="flex items-center justify-center mb-8">
          <div className="bg-white/5 border border-white/10 rounded-2xl p-1.5 flex">
            <button
              onClick={() => { setIsRegister(false); setRegError(null); }}
              className={`px-8 py-3 rounded-xl text-[11px] font-black uppercase tracking-[0.2em] transition-all ${!isRegister ? 'bg-[#22E58A] text-black shadow-lg' : 'text-slate-400 hover:text-white'
                }`}
            >
              Login
            </button>
            <button
              onClick={() => { setIsRegister(true); setRegError(null); }}
              className={`px-8 py-3 rounded-xl text-[11px] font-black uppercase tracking-[0.2em] transition-all ${isRegister ? 'bg-[#18D2FF] text-black shadow-lg' : 'text-slate-400 hover:text-white'
                }`}
            >
              Register
            </button>
          </div>
        </div>

        <Card className="p-12 border-white/10 shadow-2xl bg-black/40 backdrop-blur-3xl">
          <AnimatePresence mode="wait">
            {!isRegister ? (
              <motion.form
                key="login"
                initial={{ opacity: 0, x: -30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 30 }}
                transition={{ duration: 0.3 }}
                className="space-y-8"
                onSubmit={handleLogin}
              >
                <div className="space-y-5">
                  <div className="relative group">
                    <Mail className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-[#22E58A] transition-colors" />
                    <input
                      type="email"
                      value={loginEmail}
                      onChange={e => setLoginEmail(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-2xl py-5 pl-14 pr-6 text-white focus:outline-none focus:border-[#22E58A]/40 transition-all text-sm font-bold placeholder:text-slate-600"
                      placeholder="Portal Email"
                    />
                  </div>
                  <div className="relative group">
                    <Lock className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-[#22E58A] transition-colors" />
                    <input
                      type="password"
                      value={loginPassword}
                      onChange={e => setLoginPassword(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-2xl py-5 pl-14 pr-6 text-white focus:outline-none focus:border-[#22E58A]/40 transition-all text-sm font-bold placeholder:text-slate-600"
                      placeholder="Access Key"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 px-1">
                  <label className="flex items-center space-x-2 cursor-pointer hover:text-white transition-colors">
                    <input type="checkbox" className="w-4 h-4 rounded-lg bg-white/5 border-white/10 accent-[#22E58A]" />
                    <span>Stay Synchronized</span>
                  </label>
                  <button type="button" className="hover:text-white transition-colors">Forget Credentials?</button>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-5 bg-[#22E58A] text-black font-black uppercase text-sm tracking-[0.3em] rounded-2xl shadow-[0_20px_40px_rgba(34,229,138,0.25)] hover:brightness-110 active:scale-95 transition-all flex items-center justify-center space-x-4"
                >
                  {loading ? (
                    <Loader2 className="w-6 h-6 animate-spin" />
                  ) : (
                    <>
                      <LogIn className="w-5 h-5" />
                      <span>Initialize Portal</span>
                    </>
                  )}
                </button>
              </motion.form>
            ) : (
              <motion.form
                key="register"
                initial={{ opacity: 0, x: 30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -30 }}
                transition={{ duration: 0.3 }}
                className="space-y-6"
                onSubmit={handleRegister}
              >
                {/* Error / Success Messages */}
                {regError && (
                  <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                    className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl flex items-center space-x-3"
                  >
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                    <p className="text-xs text-red-300 font-medium">{regError}</p>
                  </motion.div>
                )}
                {regSuccess && (
                  <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                    className="p-4 bg-[#22E58A]/10 border border-[#22E58A]/30 rounded-xl flex items-center space-x-3"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#22E58A] shrink-0" />
                    <p className="text-xs text-[#22E58A] font-medium">Account created! Redirecting to login...</p>
                  </motion.div>
                )}

                <div className="space-y-4">
                  {/* Full Name */}
                  <div className="relative group">
                    <User className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-[#18D2FF] transition-colors" />
                    <input
                      type="text"
                      value={regName}
                      onChange={e => setRegName(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-14 pr-6 text-white focus:outline-none focus:border-[#18D2FF]/40 transition-all text-sm font-bold placeholder:text-slate-600"
                      placeholder="Full Name"
                    />
                  </div>

                  {/* Email */}
                  <div className="relative group">
                    <Mail className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-[#18D2FF] transition-colors" />
                    <input
                      type="email"
                      value={regEmail}
                      onChange={e => setRegEmail(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-14 pr-6 text-white focus:outline-none focus:border-[#18D2FF]/40 transition-all text-sm font-bold placeholder:text-slate-600"
                      placeholder="Email Address"
                    />
                  </div>

                  {/* Password */}
                  <div className="relative group">
                    <Lock className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-[#18D2FF] transition-colors" />
                    <input
                      type="password"
                      value={regPassword}
                      onChange={e => setRegPassword(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-14 pr-6 text-white focus:outline-none focus:border-[#18D2FF]/40 transition-all text-sm font-bold placeholder:text-slate-600"
                      placeholder="Create Password (min 6 chars)"
                    />
                  </div>

                  {/* Confirm Password */}
                  <div className="relative group">
                    <Lock className="absolute left-5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-500 group-focus-within:text-[#18D2FF] transition-colors" />
                    <input
                      type="password"
                      value={regConfirm}
                      onChange={e => setRegConfirm(e.target.value)}
                      className="w-full bg-white/5 border border-white/10 rounded-2xl py-4 pl-14 pr-6 text-white focus:outline-none focus:border-[#18D2FF]/40 transition-all text-sm font-bold placeholder:text-slate-600"
                      placeholder="Confirm Password"
                    />
                  </div>

                  {/* Role Selection */}
                  <div>
                    <p className="text-[10px] text-slate-500 font-black uppercase tracking-widest mb-3 px-1">Select Role</p>
                    <div className="grid grid-cols-3 gap-3">
                      {roles.map(role => (
                        <button
                          key={role.value}
                          type="button"
                          onClick={() => setRegRole(role.value)}
                          className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center space-y-2 ${regRole === role.value
                            ? 'border-[#18D2FF] bg-[#18D2FF]/10 shadow-[0_0_20px_rgba(24,210,255,0.15)]'
                            : 'border-white/10 bg-white/[0.02] hover:border-white/20'
                            }`}
                        >
                          <role.icon className={`w-5 h-5 ${regRole === role.value ? 'text-[#18D2FF]' : 'text-slate-500'}`} />
                          <span className={`text-[10px] font-black uppercase tracking-widest ${regRole === role.value ? 'text-[#18D2FF]' : 'text-slate-400'}`}>
                            {role.label}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || regSuccess}
                  className="w-full py-5 bg-[#18D2FF] text-black font-black uppercase text-sm tracking-[0.3em] rounded-2xl shadow-[0_20px_40px_rgba(24,210,255,0.25)] hover:brightness-110 active:scale-95 transition-all flex items-center justify-center space-x-4 disabled:opacity-50"
                >
                  {loading ? (
                    <Loader2 className="w-6 h-6 animate-spin" />
                  ) : regSuccess ? (
                    <>
                      <CheckCircle2 className="w-5 h-5" />
                      <span>Registered!</span>
                    </>
                  ) : (
                    <>
                      <User className="w-5 h-5" />
                      <span>Create Account</span>
                    </>
                  )}
                </button>
              </motion.form>
            )}
          </AnimatePresence>

          <div className="mt-10 flex items-center justify-center space-x-6 text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">
            <div className="flex items-center space-x-2"><Shield className="w-3 h-3" /> <span>AES-256 Encrypted</span></div>
            <div className="w-1 h-1 bg-white/10 rounded-full" />
            <div className="flex items-center space-x-2"><Globe className="w-3 h-3" /> <span>Global Cloud Sync</span></div>
          </div>
        </Card>

        <p className="text-center text-slate-600 text-[10px] font-bold uppercase tracking-widest mt-12">
          Authorized Users Only. Terminal activity is logged by AI Compliance Engine.
        </p>
      </motion.div>
    </div>
  );
};