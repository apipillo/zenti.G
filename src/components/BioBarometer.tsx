import { motion } from "motion/react";
import { Thermometer, Wind, EyeOff, Sparkles, Droplets } from "lucide-react";

interface BioBarometerProps {
  pressure: number; // in hPa
  temperature: number;
}

export default function BioBarometer({ pressure, temperature }: BioBarometerProps) {
  // Pressure classification: < 1010 hPa is low pressure (pre-storm / high humidity)
  const isLowPressure = pressure < 1010;
  
  // Choose which plant to display or display both in a split view
  // Let's create an elegant tactical display comparing both species:
  // 1. Cenizo Mexicano: blooms on low pressure (low pressure triggers beautiful neon purple flowers)
  // 2. Tulipán Mexicano: closes its petals to protect itself on low pressure
  
  return (
    <div className="flex flex-col bg-[#161B22]/40 backdrop-blur-xl border border-white/5 rounded-2xl overflow-hidden font-mono text-xs shadow-[0_4px_30px_rgba(0,0,0,0.2)]">
      {/* Header status bar */}
      <div className="flex items-center justify-between px-4 py-3 bg-white/5 border-b border-white/5 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-4 h-4 text-[#00F5FF] animate-pulse" />
          <div>
            <span className="font-bold text-white text-[11px] tracking-widest uppercase">BIO-BARÓMETRO DIGITAL</span>
            <div className="text-[8px] text-[#00F5FF]/60 uppercase tracking-widest font-bold">
              BARÓMETRO DE PLANTAS SENSORAS
            </div>
          </div>
        </div>
        <span className="text-[9px] font-mono font-bold text-[#00F5FF] bg-[#00F5FF]/10 border border-[#00F5FF]/20 px-2.5 py-1 rounded-full">
          {pressure.toFixed(1)} hPa
        </span>
      </div>

      {/* Main Grid: Plant Displays */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 border-b border-white/5">
        
        {/* Plant 1: Cenizo Mexicano (Leucophyllum frutescens) */}
        <div className="bg-[#0A0A0B]/60 rounded-xl p-4 border border-white/5 flex flex-col items-center">
          <div className="text-[9px] text-gray-400 font-bold uppercase tracking-wider mb-2.5 self-start flex justify-between w-full font-mono">
            <span>CENIZO MEXICANO</span>
            <span className={isLowPressure ? "text-[#BD00FF] animate-pulse" : "text-gray-500"}>
              {isLowPressure ? "● FLORECIENDO" : "● ESTADO INACTIVO"}
            </span>
          </div>

          {/* Cenizo Mexicano Interactive SVG */}
          <div className="relative w-36 h-36 flex items-center justify-center">
            {/* Background Bio-Pulse rings */}
            <div className="absolute inset-4 border border-dashed border-[#BD00FF]/10 rounded-full animate-spin [animation-duration:40s]" />
            {isLowPressure && (
              <div className="absolute inset-8 bg-[#BD00FF]/5 rounded-full filter blur-xl animate-pulse" />
            )}

            <svg viewBox="0 0 100 100" className="w-full h-full">
              {/* Stem */}
              <path d="M 50,90 Q 48,60 50,30" fill="none" stroke="#2D4A3E" strokeWidth="3" strokeLinecap="round" />
              
              {/* Leaves */}
              <path d="M 50,75 Q 35,68 32,60 Q 45,62 50,75" fill="#5F7D70" stroke="#1F352C" strokeWidth="0.8" />
              <path d="M 50,65 Q 65,58 68,50 Q 55,52 50,65" fill="#5F7D70" stroke="#1F352C" strokeWidth="0.8" />
              <path d="M 50,50 Q 35,42 34,35 Q 45,37 50,50" fill="#5F7D70" stroke="#1F352C" strokeWidth="0.8" />

              {/* Flowers (Cenizo blooms into gorgeous neon purple/magenta when pressure is low) */}
              <g id="cenizo-flowers" className="transition-all duration-1000">
                {/* Flower 1 (Top) */}
                <circle
                  cx="50"
                  cy="30"
                  r={isLowPressure ? "6" : "2"}
                  fill={isLowPressure ? "#BD00FF" : "#3F264D"}
                  className="transition-all duration-1000"
                  stroke="#FF00FF"
                  strokeWidth={isLowPressure ? "1" : "0"}
                />
                <circle cx="50" cy="30" r="1.5" fill="#FFEC3D" opacity={isLowPressure ? "1" : "0"} />

                {/* Left side flower */}
                <circle
                  cx="36"
                  cy="45"
                  r={isLowPressure ? "5" : "1.5"}
                  fill={isLowPressure ? "#BD00FF" : "#3F264D"}
                  className="transition-all duration-1000"
                  stroke="#FF00FF"
                  strokeWidth={isLowPressure ? "0.8" : "0"}
                />
                <circle cx="36" cy="45" r="1.2" fill="#FFEC3D" opacity={isLowPressure ? "1" : "0"} />

                {/* Right side flower */}
                <circle
                  cx="64"
                  cy="53"
                  r={isLowPressure ? "5" : "1.5"}
                  fill={isLowPressure ? "#BD00FF" : "#3F264D"}
                  className="transition-all duration-1000"
                  stroke="#FF00FF"
                  strokeWidth={isLowPressure ? "0.8" : "0"}
                />
                <circle cx="64" cy="53" r="1.2" fill="#FFEC3D" opacity={isLowPressure ? "1" : "0"} />
              </g>
            </svg>
          </div>

          <p className="text-[10px] text-gray-400 font-sans leading-relaxed text-center mt-2.5">
            Humedad ambiental alta y baja presión inducen la <span className="text-[#BD00FF] font-semibold">floración neón violeta</span> en un lapso de 24 horas previas al sismo o tormenta.
          </p>
        </div>

        {/* Plant 2: Tulipán Cerrándose (Tulipa) */}
        <div className="bg-[#0A0A0B]/60 rounded-xl p-4 border border-white/5 flex flex-col items-center">
          <div className="text-[9px] text-gray-400 font-bold uppercase tracking-wider mb-2.5 self-start flex justify-between w-full font-mono">
            <span>TULIPÁN BAROMÉTRICO</span>
            <span className={isLowPressure ? "text-[#FF3131] animate-pulse" : "text-cyan-400"}>
              {isLowPressure ? "● PÉTALOS CERRADOS" : "● PÉTALOS ABIERTOS"}
            </span>
          </div>

          {/* Tulipán Interactive SVG */}
          <div className="relative w-36 h-36 flex items-center justify-center">
            {/* Background Bio-Pulse rings */}
            <div className="absolute inset-4 border border-dashed border-[#00F5FF]/10 rounded-full" />
            {!isLowPressure && (
              <div className="absolute inset-8 bg-[#00F5FF]/5 rounded-full filter blur-xl animate-pulse" />
            )}

            <svg viewBox="0 0 100 100" className="w-full h-full">
              {/* Stem */}
              <path d="M 50,90 Q 52,65 50,40" fill="none" stroke="#2D4A3E" strokeWidth="3" strokeLinecap="round" />
              
              {/* Leaves */}
              <path d="M 50,80 Q 62,75 66,60 Q 56,66 50,80" fill="#446153" stroke="#1F352C" strokeWidth="0.8" />
              <path d="M 50,70 Q 38,62 33,48 Q 43,58 50,70" fill="#446153" stroke="#1F352C" strokeWidth="0.8" />

              {/* Tulip flower head */}
              <g transform="translate(50, 40)" className="transition-all duration-1000">
                {/* Petal left */}
                <path
                  d={isLowPressure 
                    ? "M 0,0 C -12,-15 -5,-35 0,-35" 
                    : "M 0,0 C -22,-10 -15,-30 -8,-25"
                  }
                  fill="#FF4B4B"
                  stroke="#FF3131"
                  strokeWidth="1"
                  className="transition-all duration-1000"
                />
                {/* Petal right */}
                <path
                  d={isLowPressure 
                    ? "M 0,0 C 12,-15 5,-35 0,-35" 
                    : "M 0,0 C 22,-10 15,-30 8,-25"
                  }
                  fill="#FF4B4B"
                  stroke="#FF3131"
                  strokeWidth="1"
                  className="transition-all duration-1000"
                />
                {/* Center Petal overlay */}
                <path
                  d={isLowPressure
                    ? "M -5,0 C -5,-25 5,-25 5,0 Z"
                    : "M -8,0 C -5,-18 5,-18 8,0 Z"
                  }
                  fill="#FF3131"
                  stroke="#B20000"
                  strokeWidth="1"
                  className="transition-all duration-1000"
                />
              </g>
            </svg>
          </div>

          <p className="text-[10px] text-gray-400 font-sans leading-relaxed text-center mt-2.5">
            La baja presión barométrica comprime la turgencia celular del tallo, forzando un <span className="text-[#FF3131] font-semibold">cierre de pétalos</span> para proteger el polen del agua.
          </p>
        </div>
      </div>

      {/* Poetic Biological Explanation Card */}
      <div className="p-4 bg-white/2 text-gray-300 font-sans leading-relaxed space-y-2">
        <div className="flex items-center gap-1.5 text-[9px] font-mono text-[#00F5FF] font-bold tracking-widest">
          <Droplets className="w-3.5 h-3.5 text-[#00F5FF]" />
          <span>SUPERVIVENCIA VEGETAL DE CAMPO</span>
        </div>
        
        {isLowPressure ? (
          <p className="text-[10px] leading-relaxed italic text-gray-400 font-serif">
            "La presión atmosférica desciende por debajo del umbral de seguridad ({pressure.toFixed(0)} hPa). El aire se vuelve denso y cargado de electricidad. En el desierto, el Cenizo abre su floración de amatista de inmediato, transformando la inminente tormenta en una celebración violeta. Mientras tanto, el Tulipán se recoge en un abrazo silencioso, sellando su corona roja para custodiar su esencia contra el golpe de las gotas pesadas."
          </p>
        ) : (
          <p className="text-[10px] leading-relaxed italic text-gray-400 font-serif">
            "La presión se mantiene estable y el cielo en equilibrio ({pressure.toFixed(0)} hPa). En este estado de calma táctica, el Cenizo permanece vestido de un gris plateado, reservando sus energías. El Tulipán, en cambio, despliega sus cálices escarlata hacia el cenit para beber de la luz. El escudo biológico permanece alerta, latente ante cualquier alteración barométrica."
          </p>
        )}
      </div>
    </div>
  );
}
