import { motion } from "motion/react";

interface PrismLogoProps {
  onClick?: () => void;
  className?: string;
  size?: number;
}

export default function PrismLogo({ onClick, className = "", size = 180 }: PrismLogoProps) {
  return (
    <div
      onClick={onClick}
      className={`relative flex items-center justify-center cursor-pointer select-none ${className}`}
      style={{ width: size, height: size }}
    >
      {/* Prism Blur/Refraction Effect in Background */}
      <motion.div
        className="absolute inset-0 rounded-full opacity-40 filter blur-[24px]"
        style={{
          background: "linear-gradient(45deg, #ff3131, #ff7f00, #ffff00, #00ff00, #00f5ff, #bd00ff)",
        }}
        animate={{
          rotate: 360,
        }}
        transition={{
          duration: 12,
          repeat: Infinity,
          ease: "linear",
        }}
      />

      {/* Cybernetic Grid/Ring */}
      <div className="absolute inset-2 border border-dashed border-[#00F5FF]/30 rounded-full animate-spin [animation-duration:30s]" />
      <div className="absolute inset-6 border border-[#00F5FF]/10 rounded-full" />

      {/* Vector Geometric Bee */}
      <svg
        viewBox="0 0 200 200"
        className="relative z-10 w-full h-full drop-shadow-[0_0_15px_rgba(0,245,255,0.4)]"
      >
        <g transform="translate(100, 100)">
          {/* Wings with Prism Gradient Backing */}
          <g opacity="0.85">
            {/* Left Wing */}
            <path
              d="M -15,-15 C -48,-48 -75,-32 -65,0 C -58,16 -38,11 -15,-5 Z"
              fill="url(#bee-prism-grad)"
              stroke="#00F5FF"
              strokeWidth="1"
            />
            {/* Right Wing */}
            <path
              d="M 15,-15 C 48,-48 75,-32 65,0 C 58,16 38,11 15,-5 Z"
              fill="url(#bee-prism-grad)"
              stroke="#00F5FF"
              strokeWidth="1"
            />
          </g>

          {/* Bee Head */}
          <polygon
            points="0,-42 22,-29 22,-5 -22,-5 -22,-29"
            fill="#161B22"
            stroke="#00F5FF"
            strokeWidth="2.5"
          />

          {/* Bee Thorax */}
          <polygon
            points="0,-5 28,12 28,32 0,48 -28,32 -28,12"
            fill="#0A0A0B"
            stroke="#00F5FF"
            strokeWidth="2.5"
          />

          {/* Yellow/Cyan/Prism Abdomen Stripes */}
          <path d="M -22,14 L 22,14" stroke="#00F5FF" strokeWidth="3" strokeLinecap="round" />
          <path d="M -24,24 L 24,24" stroke="url(#bee-prism-grad)" strokeWidth="3" strokeLinecap="round" />
          <path d="M -18,34 L 18,34" stroke="#00F5FF" strokeWidth="3" strokeLinecap="round" />

          {/* Antennae */}
          <path d="M -10,-42 L -26,-58 L -42,-58" fill="none" stroke="#00F5FF" strokeWidth="2" strokeLinecap="round" />
          <path d="M 10,-42 L 26,-58 L 42,-58" fill="none" stroke="#00F5FF" strokeWidth="2" strokeLinecap="round" />

          {/* VR Visor (Prism Red Glow covering the eyes) */}
          <g>
            <rect
              x="-25"
              y="-36"
              width="50"
              height="15"
              rx="4"
              fill="#0A0A0B"
              stroke="#FF3131"
              strokeWidth="2"
            />
            {/* Reflective shine across visor */}
            <line x1="-18" y1="-28.5" x2="18" y2="-28.5" stroke="#FF3131" strokeWidth="1" opacity="0.6" />
            <circle cx="-16" cy="-28.5" r="2.5" fill="#FF3131" className="animate-pulse" />
            <circle cx="16" cy="-28.5" r="2.5" fill="#00F5FF" />
          </g>
        </g>

        {/* Local Gradient Definition */}
        <defs>
          <linearGradient id="bee-prism-grad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FF3131" />
            <stop offset="30%" stopColor="#FFFF00" />
            <stop offset="60%" stopColor="#00F5FF" />
            <stop offset="100%" stopColor="#BD00FF" />
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}
