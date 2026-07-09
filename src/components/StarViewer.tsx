import { useEffect, useRef, useState } from "react";
import { Compass, Eye, ShieldAlert, Star, RotateCcw } from "lucide-react";

interface StarViewerProps {
  lat: number;
  lon: number;
  municipio: string;
}

interface StarItem {
  x: number;
  y: number;
  z: number;
  mag: number; // size
  name?: string;
  color: string;
}

interface ConstellationItem {
  name: string;
  connections: number[][]; // Indices of stars to connect
}

export default function StarViewer({ lat, lon, municipio }: StarViewerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rotation, setRotation] = useState({ x: 0.2, y: 0.5 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const [time, setTime] = useState(new Date());

  const starsRef = useRef<StarItem[]>([]);
  const constellationsRef = useRef<ConstellationItem[]>([]);

  // Generate tactical star catalog based on lat and lon
  useEffect(() => {
    const stars: StarItem[] = [];
    
    // Seeded random number generator so the stars look consistent for the same lat/lon
    const seed = Math.abs(lat * 1000 + lon);
    let seedValue = seed;
    const random = () => {
      const x = Math.sin(seedValue++) * 10000;
      return x - Math.floor(x);
    };

    // Generate 120 stars scattered on a sphere
    for (let i = 0; i < 150; i++) {
      const theta = random() * Math.PI * 2;
      const phi = Math.acos(random() * 2 - 1);
      
      // Convert to 3D Sphere Coordinates
      const r = 180; // Radius
      const x = r * Math.sin(phi) * Math.cos(theta);
      const y = r * Math.sin(phi) * Math.sin(theta);
      const z = r * Math.cos(phi);
      
      const mag = random() * 2.5 + 0.5; // Magnitude / Size
      const colors = ["#FFFFFF", "#00F5FF", "#A3E2FF", "#FFE7A3", "#FFC6A3"];
      const color = colors[Math.floor(random() * colors.length)];
      
      stars.push({ x, y, z, mag, color });
    }

    // Add named Major Tactical Stars (navigational beacons)
    const beacons = [
      { name: "Polaris (Estrella del Norte)", r: 180, latVal: 89, lonVal: 0, color: "#FFFFFF", mag: 3.5 },
      { name: "Sirius (Alfa Canis Maioris)", r: 180, latVal: -16.7, lonVal: 100, color: "#00F5FF", mag: 4.0 },
      { name: "Betelgeuse (Orion Sector)", r: 180, latVal: 7.4, lonVal: 88, color: "#FF7F00", mag: 3.2 },
      { name: "Rigel (Táctico Sur)", r: 180, latVal: -8.2, lonVal: 78, color: "#0088FF", mag: 3.8 },
      { name: "Vega (Lira)", r: 180, latVal: 38.7, lonVal: 279, color: "#E2F5FF", mag: 3.4 },
    ];

    beacons.forEach((b) => {
      // Map spherical coords from spherical specs
      const theta = (b.lonVal * Math.PI) / 180;
      const phi = ((90 - b.latVal) * Math.PI) / 180;
      stars.push({
        x: b.r * Math.sin(phi) * Math.cos(theta),
        y: b.r * Math.sin(phi) * Math.sin(theta),
        z: b.r * Math.cos(phi),
        mag: b.mag,
        name: b.name,
        color: b.color,
      });
    });

    starsRef.current = stars;

    // Constellations connections
    constellationList.forEach((constell) => {
      // Pick random groups of stars to make clean geometric linkages
      const connections: number[][] = [];
      const len = stars.length;
      
      for (let j = 0; j < constell.points; j++) {
        // Pick consecutive indices modulo star count
        const startIdx = Math.floor(random() * len);
        const endIdx = (startIdx + 2 + Math.floor(random() * 5)) % len;
        connections.push([startIdx, endIdx]);
      }
      constellationsRef.current.push({
        name: constell.name,
        connections,
      });
    });
  }, [lat, lon]);

  const constellationList = [
    { name: "URSA MAJOR (OSA MAYOR)", points: 5 },
    { name: "ORION (EL CAZADOR)", points: 6 },
    { name: "CASSIOPEIA", points: 4 },
    { name: "CYGNUS (EL CISNE)", points: 5 },
  ];

  // Rotate coordinates in 3D
  const rotate3D = (x: number, y: number, z: number, thetaX: number, thetaY: number) => {
    // Rotate around X axis
    const cosX = Math.cos(thetaX);
    const sinX = Math.sin(thetaX);
    let y1 = y * cosX - z * sinX;
    let z1 = y * sinX + z * cosX;

    // Rotate around Y axis
    const cosY = Math.cos(thetaY);
    const sinY = Math.sin(thetaY);
    let x2 = x * cosY + z1 * sinY;
    let z2 = -x * sinY + z1 * cosY;

    return { x: x2, y: y1, z: z2 };
  };

  // Draw loop
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId: number;

    const render = () => {
      ctx.fillStyle = "#0A0A0B";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const centerX = canvas.width / 2;
      const centerY = canvas.height / 2;

      // Draw celestial sphere background grid
      ctx.strokeStyle = "rgba(0, 245, 255, 0.08)";
      ctx.lineWidth = 1;
      
      // Equatorial grid line
      ctx.beginPath();
      ctx.arc(centerX, centerY, 180, 0, Math.PI * 2);
      ctx.stroke();

      // Horizontal rings
      for (let r = 40; r < 180; r += 40) {
        ctx.strokeStyle = "rgba(0, 245, 255, 0.03)";
        ctx.beginPath();
        ctx.arc(centerX, centerY, r, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Draw crosshairs
      ctx.strokeStyle = "rgba(0, 245, 255, 0.05)";
      ctx.beginPath();
      ctx.moveTo(centerX - 190, centerY);
      ctx.lineTo(centerX + 190, centerY);
      ctx.moveTo(centerX, centerY - 190);
      ctx.lineTo(centerX, centerY + 190);
      ctx.stroke();

      const stars = starsRef.current;

      // Project and draw star connections (Constellations)
      ctx.strokeStyle = "rgba(0, 245, 255, 0.15)";
      ctx.lineWidth = 1.2;
      constellationsRef.current.forEach((c) => {
        c.connections.forEach(([i, j]) => {
          if (!stars[i] || !stars[j]) return;
          
          const starA = rotate3D(stars[i].x, stars[i].y, stars[i].z, rotation.x, rotation.y);
          const starB = rotate3D(stars[j].x, stars[j].y, stars[j].z, rotation.x, rotation.y);

          // Only draw if both stars are on the forward-facing hemisphere (z > 0)
          if (starA.z > -40 && starB.z > -40) {
            ctx.beginPath();
            ctx.moveTo(centerX + starA.x, centerY + starA.y);
            ctx.lineTo(centerX + starB.x, centerY + starB.y);
            ctx.stroke();
          }
        });
      });

      // Draw individual stars
      stars.forEach((star) => {
        const p = rotate3D(star.x, star.y, star.z, rotation.x, rotation.y);

        // Only draw forward facing stars
        if (p.z > -50) {
          // Scale size based on depth coordinate
          const depthScale = (p.z + 180) / 360; // 0 to 1
          const radius = star.mag * (0.6 + depthScale * 0.8);

          // Star glow
          ctx.shadowBlur = radius * 3;
          ctx.shadowColor = star.color;

          ctx.fillStyle = star.color;
          ctx.beginPath();
          ctx.arc(centerX + p.x, centerY + p.y, radius, 0, Math.PI * 2);
          ctx.fill();

          ctx.shadowBlur = 0; // Reset shadow

          // Label prominent beacons
          if (star.name && p.z > 20) {
            ctx.fillStyle = "#00F5FF";
            ctx.font = "bold 9px monospace";
            ctx.fillText(star.name, centerX + p.x + 8, centerY + p.y + 3);
            
            // Neon circle indicator
            ctx.strokeStyle = "rgba(0, 245, 255, 0.3)";
            ctx.beginPath();
            ctx.arc(centerX + p.x, centerY + p.y, radius + 4, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      });

      // Draw cardinal direction letters
      ctx.fillStyle = "rgba(0, 245, 255, 0.8)";
      ctx.font = "bold 10px monospace";
      ctx.fillText("N", centerX - 5, centerY - 195);
      ctx.fillText("S", centerX - 5, centerY + 205);
      ctx.fillText("E", centerX + 195, centerY + 4);
      ctx.fillText("W", centerX - 210, centerY + 4);

      animId = requestAnimationFrame(render);
    };

    render();

    return () => {
      clearInterval(timer);
      cancelAnimationFrame(animId);
    };
  }, [rotation]);

  const handleMouseDown = (e: any) => {
    setIsDragging(true);
    const clientX = e.clientX || e.touches?.[0]?.clientX || 0;
    const clientY = e.clientY || e.touches?.[0]?.clientY || 0;
    dragStart.current = { x: clientX, y: clientY };
  };

  const handleMouseMove = (e: any) => {
    if (!isDragging) return;
    const clientX = e.clientX || e.touches?.[0]?.clientX || 0;
    const clientY = e.clientY || e.touches?.[0]?.clientY || 0;

    const dx = clientX - dragStart.current.x;
    const dy = clientY - dragStart.current.y;

    setRotation((prev) => ({
      x: prev.x + dy * 0.007,
      y: prev.y + dx * 0.007,
    }));

    dragStart.current = { x: clientX, y: clientY };
  };

  const handleMouseUp = () => {
    setIsDragging(false);
  };

  const resetRotation = () => {
    setRotation({ x: 0.2, y: 0.5 });
  };

  return (
    <div className="flex flex-col bg-[#161B22]/40 backdrop-blur-xl border border-white/5 rounded-2xl overflow-hidden font-mono text-xs shadow-[0_4px_30px_rgba(0,0,0,0.2)]">
      {/* Header status bar */}
      <div className="flex items-center justify-between px-4 py-3 bg-white/5 border-b border-white/5 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <Compass className="w-4 h-4 text-[#00F5FF] animate-spin [animation-duration:15s]" />
          <div>
            <span className="font-bold text-white text-[11px] tracking-widest uppercase">VISOR ESTELAR 3D</span>
            <div className="text-[8px] text-[#00F5FF]/60 uppercase tracking-widest font-bold">
              BÓVEDA LOCAL: {municipio || "CDMX"}
            </div>
          </div>
        </div>
        <button
          onClick={resetRotation}
          className="p-1.5 text-gray-400 hover:text-[#00F5FF] hover:bg-[#00F5FF]/10 rounded-lg border border-white/10 transition-all"
          title="Resetear orientación"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Sphere Container */}
      <div className="relative flex-1 flex items-center justify-center p-4 min-h-[300px] select-none touch-none bg-black/40">
        <canvas
          ref={canvasRef}
          width={400}
          height={300}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onMouseLeave={handleMouseUp}
          onTouchStart={handleMouseDown}
          onTouchMove={handleMouseMove}
          onTouchEnd={handleMouseUp}
          className="max-w-full h-auto cursor-grab active:cursor-grabbing rounded-xl border border-white/5"
        />

        {/* Tactical HUD Overlay labels */}
        <div className="absolute top-6 left-6 text-[8px] text-gray-400 flex flex-col gap-1 pointer-events-none bg-[#0A0A0B]/85 px-3 py-2 rounded-xl border border-white/5 font-mono">
          <div>LAT: <span className="text-[#00F5FF] font-semibold">{lat.toFixed(4)}°N</span></div>
          <div>LON: <span className="text-[#00F5FF] font-semibold">{lon.toFixed(4)}°W</span></div>
          <div>LST: <span className="text-white">{time.toLocaleTimeString()}</span></div>
        </div>

        <div className="absolute bottom-6 right-6 text-[8px] text-gray-400 flex flex-col gap-1 pointer-events-none bg-[#0A0A0B]/85 px-3 py-2 rounded-xl border border-white/5 font-mono text-right">
          <div>CONSTELL: <span className="text-emerald-400 font-bold">ACTIVO (4)</span></div>
          <div>ELEV: <span className="text-white">{(rotation.x * (180 / Math.PI)).toFixed(1)}°</span></div>
          <div>AZ: <span className="text-white">{(rotation.y * (180 / Math.PI) % 360).toFixed(1)}°</span></div>
        </div>

        {/* Twist instruction */}
        <div className="absolute bottom-6 left-6 flex items-center gap-1.5 pointer-events-none text-[8px] text-gray-400 font-sans uppercase tracking-widest font-bold">
          <Eye className="w-3.5 h-3.5 text-[#00F5FF]" />
          <span>Arrastra para rotar la bóveda en 3D</span>
        </div>
      </div>
    </div>
  );
}
