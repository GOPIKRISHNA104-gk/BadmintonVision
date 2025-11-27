# Badminton AI Scoring System - Setup & Run Instructions

## Prerequisites
- Node.js (v18+)
- npm or yarn package manager
- Git

## Quick Start

### 1. Clone or Download the Project
```bash
# If you have git
git clone <your-repo-url>
cd badminton-ai

# Or download and extract the ZIP file
```

### 2. Install Dependencies
```bash
npm install
# or
yarn install
```

### 3. Run the Development Server

**Option A: Frontend Only (Recommended for UI testing)**
```bash
npm run dev:client
```
Then open your browser to: `http://localhost:5000`

**Option B: Full Stack (with backend)**
```bash
# Terminal 1: Start backend
npm run dev

# Terminal 2 (in another terminal): Start frontend (keep running)
npm run dev:client
```

## Project Structure
```
.
├── client/
│   ├── src/
│   │   ├── components/
│   │   │   ├── layout/
│   │   │   │   ├── sidebar.tsx
│   │   │   │   └── layout.tsx
│   │   │   └── dashboard/
│   │   │       ├── live-feed.tsx
│   │   │       ├── stats-card.tsx
│   │   │       └── court-heatmap.tsx
│   │   ├── pages/
│   │   │   ├── dashboard.tsx
│   │   │   ├── analysis.tsx
│   │   │   ├── upload.tsx
│   │   │   └── settings.tsx
│   │   ├── App.tsx
│   │   ├── main.tsx
│   │   └── index.css
│   └── index.html
├── package.json
├── vite.config.ts
└── tsconfig.json
```

## Available Pages

1. **Live Match Dashboard** (`/`)
   - Real-time AI video analysis
   - Live score and match statistics
   - Event logging
   - Court movement heatmap

2. **Match Analysis** (`/analysis`)
   - Performance metrics
   - Shot distribution analysis
   - Stamina tracking over time

3. **Upload Video** (`/upload`)
   - Video upload interface
   - Processing status
   - Recent uploads history

4. **System Settings** (`/settings`)
   - AI model configuration (YOLO/ByteTrack)
   - Hardware acceleration settings
   - Inference parameters

## Build for Production

```bash
npm run build
npm start
```

## Tech Stack

### Frontend
- **React 19** - UI framework
- **TypeScript** - Type safety
- **Tailwind CSS v4** - Styling
- **Framer Motion** - Animations
- **Lucide Icons** - Icon library
- **Recharts** - Data visualization
- **Wouter** - Lightweight routing

### UI Components
- **Radix UI** - Accessible component primitives
- **Shadcn/UI** - Customizable component library

### Features Implemented
✅ Responsive sidebar navigation
✅ Real-time video feed with AI overlays
✅ Live statistics dashboard
✅ Performance analytics charts
✅ Court heatmap visualization
✅ Video upload with progress tracking
✅ System configuration panel
✅ Dark mode cyberpunk aesthetic

## Customization

### Change Colors
Edit `client/src/index.css` to modify the color scheme:
```css
--color-primary: hsl(142 70% 50%); /* Change this for primary color */
--color-background: hsl(222 47% 11%); /* Change this for background */
```

### Add New Pages
1. Create a new file in `client/src/pages/`
2. Wrap it with the `Layout` component
3. Register the route in `client/src/App.tsx`

### Modify Sidebar Navigation
Edit `client/src/components/layout/sidebar.tsx` to add/remove menu items

## Testing

The application includes `data-testid` attributes on all interactive elements for automated testing:
- Interactive elements: `{action}-{target}` format (e.g., `button-submit`)
- Display elements: `{type}-{content}` format (e.g., `text-username`)
- Dynamic elements: Append ID at end (e.g., `card-product-${id}`)

## Troubleshooting

### Port 5000 already in use?
```bash
# Kill the process on port 5000
lsof -i :5000
kill -9 <PID>

# Or use a different port
npm run dev:client -- --port 3000
```

### Module not found errors?
```bash
# Clear node_modules and reinstall
rm -rf node_modules package-lock.json
npm install
```

### Vite build errors?
```bash
npm run check  # Run TypeScript check
npm run build  # Build for production
```

## System Requirements for Production Backend

For a real AI implementation, you would need:
- **GPU**: NVIDIA RTX 3060+ (for real-time YOLO/ByteTrack inference)
- **RAM**: 16GB minimum (32GB recommended)
- **Storage**: 50GB+ (for model files and video processing)
- **OS**: Linux (Ubuntu 20.04+) or Windows with WSL2

## Next Steps for Backend Implementation

To turn this into a production system with actual AI inference:

1. **Set up FastAPI backend** for YOLO/ByteTrack processing
2. **Connect WebSocket** for real-time video streaming
3. **Implement database** for match history and analytics
4. **Add authentication** for user management
5. **Deploy to cloud** (AWS EC2, GCP, Azure)

Refer to the backend documentation for detailed API specifications.

---

**Questions?** Check the component files in `client/src/` for implementation details.
