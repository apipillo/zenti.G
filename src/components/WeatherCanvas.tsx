import { useEffect, useRef, useState } from "react";
import { CloudRain, Compass, Eraser } from "lucide-react";

interface WeatherCanvasProps {
  active: boolean;
  condition: string; // 'rain' | 'fog'
}

export default function WeatherCanvas({ active, condition }: WeatherCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [percentCleared, setPercentCleared] = useState(0);
  const [visible, setVisible] = useState(true);

  useEffect(() => {
    if (!active || !visible) return;

    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Handle resizing
    const resizeCanvas = () => {
      canvas.width = canvas.parentElement?.clientWidth || window.innerWidth;
      canvas.height = canvas.parentElement?.clientHeight || window.innerHeight;
      drawCondensation();
    };

    const drawCondensation = () => {
      // Background vaho (foggy screen effect)
      ctx.fillStyle = condition === "fog" ? "rgba(40, 45, 55, 0.85)" : "rgba(15, 23, 42, 0.88)";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Add a grid pattern or scanning line to make it look tactical/digital
      ctx.strokeStyle = "rgba(0, 245, 255, 0.05)";
      ctx.lineWidth = 1;
      for (let x = 0; x < canvas.width; x += 30) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += 30) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      // Draw droplets
      ctx.fillStyle = "rgba(0, 245, 255, 0.15)";
      for (let i = 0; i < 40; i++) {
        const x = Math.random() * canvas.width;
        const y = Math.random() * canvas.height;
        const radius = Math.random() * 5 + 2;
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();

        // Little light reflection on droplets
        ctx.fillStyle = "rgba(255, 255, 255, 0.3)";
        ctx.beginPath();
        ctx.arc(x - radius/3, y - radius/3, radius/4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "rgba(0, 245, 255, 0.15)";
      }
    };

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    return () => {
      window.removeEventListener("resize", resizeCanvas);
    };
  }, [active, condition, visible]);

  if (!active || !visible) return null;

  // Handle erasing logic
  const getCoordinates = (e: any) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    
    // Check if it's a touch event
    if (e.touches && e.touches[0]) {
      return {
        x: e.touches[0].clientX - rect.left,
        y: e.touches[0].clientY - rect.top,
      };
    }
    
    // Mouse event
    return {
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    };
  };

  const startErasing = (e: any) => {
    setIsDrawing(true);
    erase(e);
  };

  const stopErasing = () => {
    setIsDrawing(false);
    calculateClearedPercentage();
  };

  const erase = (e: any) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const { x, y } = getCoordinates(e);

    ctx.globalCompositeOperation = "destination-out";
    ctx.beginPath();
    ctx.arc(x, y, 40, 0, Math.PI * 2);
    ctx.fill();
  };

  const calculateClearedPercentage = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const pixels = imgData.data;
    let transparentCount = 0;

    // Sample every 20th pixel for performance
    for (let i = 3; i < pixels.length; i += 80) {
      if (pixels[i] === 0) {
        transparentCount++;
      }
    }

    const totalSamples = pixels.length / 80;
    const cleared = (transparentCount / totalSamples) * 100;
    setPercentCleared(cleared);

    // If more than 70% of the screen is cleared, auto-remove the foggy overlay
    if (cleared > 70) {
      setVisible(false);
    }
  };

  const resetVapor = () => {
    setVisible(true);
    setPercentCleared(0);
    setTimeout(() => {
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.globalCompositeOperation = "source-over";
          // redraw
          ctx.fillStyle = condition === "fog" ? "rgba(40, 45, 55, 0.85)" : "rgba(15, 23, 42, 0.88)";
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          // dots
          ctx.fillStyle = "rgba(0, 245, 255, 0.15)";
          for (let i = 0; i < 40; i++) {
            const x = Math.random() * canvas.width;
            const y = Math.random() * canvas.height;
            const radius = Math.random() * 5 + 2;
            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }, 50);
  };

  return (
    <div className="absolute inset-0 z-40 pointer-events-none">
      <canvas
        id="weather-canvas"
        ref={canvasRef}
        onMouseDown={startErasing}
        onMouseMove={erase}
        onMouseUp={stopErasing}
        onMouseLeave={stopErasing}
        onTouchStart={startErasing}
        onTouchMove={erase}
        onTouchEnd={stopErasing}
        className="absolute inset-0 w-full h-full pointer-events-auto cursor-crosshair"
      />

      {/* Tactile Hint Banner */}
      <div className="absolute top-24 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 px-4 py-2 bg-[#0A0A0B]/80 border border-[#00F5FF]/20 rounded-full backdrop-blur-md animate-pulse">
        <div className="flex items-center gap-2 text-[#00F5FF] text-[11px] font-mono tracking-wider uppercase">
          <CloudRain className="w-3.5 h-3.5" />
          <span>{condition === "fog" ? "NEBLINA DETECTADA" : "LLUVIA EN CURSO"}</span>
          <span className="text-gray-500">•</span>
          <span className="text-[#FF3131]">VAHO DIGITAL ACTIVO</span>
        </div>
        <p className="text-[10px] text-gray-400 font-sans tracking-wide">
          Desliza el dedo para limpiar la pantalla y revelar la consola táctica
        </p>
      </div>

      {/* Floating Cleared Indicator & Force Bypass */}
      <div className="absolute bottom-8 right-6 flex items-center gap-3 pointer-events-auto">
        <div className="text-[10px] font-mono text-[#00F5FF]/60 bg-[#0A0A0B]/90 border border-[#161B22] px-3 py-1.5 rounded-md backdrop-blur-sm">
          REVELADO: {Math.round(percentCleared)}%
        </div>
        <button
          onClick={() => setVisible(false)}
          className="text-[10px] font-mono text-gray-400 hover:text-white bg-[#161B22]/80 hover:bg-[#161B22] border border-gray-800 px-3 py-1.5 rounded-md transition backdrop-blur-sm"
        >
          OBVIAR VAHO
        </button>
      </div>
    </div>
  );
}
