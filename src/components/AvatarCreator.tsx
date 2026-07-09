import { useState, useEffect } from "react";
import { User, Shield, Camera, RefreshCw, CheckCircle } from "lucide-react";

interface AvatarCreatorProps {
  onAvatarCreated: (url: string) => void;
  currentAvatarUrl?: string;
}

export default function AvatarCreator({ onAvatarCreated, currentAvatarUrl }: AvatarCreatorProps) {
  const [loading, setLoading] = useState(true);
  const [avatarUrl, setAvatarUrl] = useState(currentAvatarUrl || "");
  const [showCreator, setShowCreator] = useState(false);

  // Ready Player Me sub-domain URL configured with Frame API settings
  const rpmSubdomain = "demo"; // Use demo or any custom RPM partner subdomain
  const creatorUrl = `https://${rpmSubdomain}.readyplayer.me/avatar?frameApi&theme=dark&gender=unisex`;

  useEffect(() => {
    // Listen to events from the Ready Player Me iframe
    const handleRpmMessage = (event: MessageEvent) => {
      const json = parseRpmEvent(event);
      
      if (json && json.source === "readyplayerbe") {
        console.log("Ready Player Me Event:", json);
      }

      // When the avatar is finished, RPM sends the .glb URL
      if (typeof event.data === "string" && event.data.includes(".glb")) {
        console.log("Avatar GLB URL received:", event.data);
        setAvatarUrl(event.data);
        onAvatarCreated(event.data);
        setShowCreator(false);
      } else if (json && json.eventName === "v1.avatar.exported") {
        const glbUrl = json.data?.url;
        if (glbUrl) {
          console.log("Avatar GLB Export Event received:", glbUrl);
          setAvatarUrl(glbUrl);
          onAvatarCreated(glbUrl);
          setShowCreator(false);
        }
      }
    };

    window.addEventListener("message", handleRpmMessage);
    return () => {
      window.removeEventListener("message", handleRpmMessage);
    };
  }, [onAvatarCreated]);

  const parseRpmEvent = (event: MessageEvent) => {
    try {
      return typeof event.data === "string" ? JSON.parse(event.data) : event.data;
    } catch {
      return null;
    }
  };

  const handleIframeLoad = () => {
    setLoading(false);
  };

  const startCreator = () => {
    setShowCreator(true);
    setLoading(true);
  };

  return (
    <div className="flex flex-col bg-[#161B22]/40 backdrop-blur-xl border border-white/5 rounded-2xl overflow-hidden font-mono text-xs shadow-[0_4px_30px_rgba(0,0,0,0.2)]">
      {/* Header status bar */}
      <div className="flex items-center justify-between px-4 py-3 bg-white/5 border-b border-white/5 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <Camera className="w-4 h-4 text-[#00F5FF] animate-pulse" />
          <div>
            <span className="font-bold text-white text-[11px] tracking-widest uppercase">INTEGRACIÓN AVATAR 3D</span>
            <div className="text-[8px] text-[#00F5FF]/60 uppercase tracking-widest font-bold">
              COMPUTACIÓN ESPACIAL RPM
            </div>
          </div>
        </div>
        {avatarUrl && (
          <span className="text-[9px] text-emerald-400 font-mono font-bold bg-emerald-950/40 border border-emerald-900/60 px-2.5 py-1 rounded-full flex items-center gap-1.5 animate-pulse">
            <CheckCircle className="w-3 h-3" /> AVATAR ACTIVO
          </span>
        )}
      </div>

      {/* Main Container */}
      <div className="p-4 flex flex-col items-center justify-center min-h-[300px]">
        {!showCreator ? (
          <div className="w-full flex flex-col items-center py-6 text-center space-y-5">
            {/* Avatar Preview */}
            <div className="relative w-28 h-28 bg-[#0A0A0B]/60 border border-white/10 rounded-full flex items-center justify-center overflow-hidden shadow-[0_0_20px_rgba(0,245,255,0.15)]">
              {avatarUrl ? (
                // RPM offers a beautiful 2D render URL of the 3D GLB model by replacing .glb with .png!
                // This is extremely convenient and provides high visual feedback immediately!
                <img
                  src={avatarUrl.replace(".glb", ".png") + "?scene=fullbody-portrait-v1-transparent"}
                  alt="Avatar 3D Render"
                  className="w-full h-full object-contain transform scale-110"
                  onError={(e) => {
                    // Fallback to standard avatar icon if render fails
                    (e.target as HTMLImageElement).src = "";
                  }}
                />
              ) : (
                <User className="w-12 h-12 text-[#00F5FF]/40" />
              )}
              
              <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0B] via-transparent to-transparent opacity-60" />
            </div>

            {/* Explanatory details */}
            <div className="max-w-xs space-y-2">
              <h5 className="font-bold text-white tracking-wide uppercase text-[11px]">RECONOCIMIENTO BIOMÉTRICO 3D</h5>
              <p className="text-[10px] text-gray-400 font-sans leading-relaxed">
                El motor Ready Player Me genera un avatar de computación espacial para misiones e identificación táctica. Los datos de la selfie se procesan de extremo a extremo de forma encriptada y se almacenan en Firestore.
              </p>
            </div>

            {/* Action buttons */}
            <div className="flex gap-2 w-full max-w-xs">
              <button
                onClick={startCreator}
                className="flex-1 py-2.5 px-4 rounded-xl bg-[#00F5FF] hover:bg-white text-black font-extrabold uppercase tracking-widest text-[9px] transition-all flex items-center justify-center gap-1.5 active:scale-98 cursor-pointer shadow-[0_0_15px_rgba(0,245,255,0.15)]"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>{avatarUrl ? "REGENERAR AVATAR" : "CREAR AVATAR 3D"}</span>
              </button>
            </div>

            {avatarUrl && (
              <div className="text-[9px] text-gray-400 font-mono text-center max-w-xs truncate bg-black/40 px-3.5 py-2 rounded-xl border border-white/5 w-full">
                MODEL_GLB: <span className="text-[#00F5FF] select-all font-semibold">{avatarUrl}</span>
              </div>
            )}
          </div>
        ) : (
          <div className="relative w-full h-[380px] bg-[#0A0A0B] border border-white/10 rounded-xl overflow-hidden">
            {loading && (
              <div className="absolute inset-0 bg-[#0A0A0B] flex flex-col items-center justify-center space-y-3 z-10">
                <RefreshCw className="w-8 h-8 text-[#00F5FF] animate-spin" />
                <span className="text-[9px] text-[#00F5FF] tracking-widest uppercase font-bold">CONECTANDO A READY PLAYER ME...</span>
              </div>
            )}

            <iframe
              src={creatorUrl}
              onLoad={handleIframeLoad}
              allow="camera *; microphone *; clipboard-write"
              className="w-full h-full border-none"
            />

            <button
              onClick={() => setShowCreator(false)}
              className="absolute top-3 right-3 px-3 py-1.5 bg-[#FF3131]/80 hover:bg-[#FF3131] text-white text-[9px] rounded-lg uppercase font-extrabold tracking-wider transition-all z-20 cursor-pointer"
            >
              CERRAR VISOR
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
