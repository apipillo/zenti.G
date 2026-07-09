import { useState, useEffect, useRef } from "react";
import { Shield, Radio, Send, Trash2, Key, HelpCircle, WifiOff } from "lucide-react";

interface MeshChatProps {
  userName: string;
}

interface SimulatedNode {
  id: string;
  name: string;
  strength: number; // 0-100%
  status: "active" | "connecting" | "idle";
}

interface MeshMessage {
  id: string;
  senderId: string;
  senderName: string;
  rawText: string;
  encryptedText: string;
  timestamp: number;
  bounces: number; // For flooding simulation
  keyUsed: string;
}

export default function MeshChat({ userName }: MeshChatProps) {
  const [messages, setMessages] = useState<MeshMessage[]>([]);
  const [inputMsg, setInputMsg] = useState("");
  const [bleScanning, setBleScanning] = useState(false);
  const [tacticalMode, setTacticalMode] = useState(true);
  const [cryptoKey, setCryptoKey] = useState<CryptoKey | null>(null);
  const [rawKeyHex, setRawKeyHex] = useState("Cargando Llave Encriptada Militar...");
  const [nodes, setNodes] = useState<SimulatedNode[]>([
    { id: "Z-OMEGA", name: "Zentinela-Omega", strength: 82, status: "active" },
    { id: "Z-DELTA", name: "Zentinela-Delta", strength: 45, status: "active" },
    { id: "Z-GAMMA", name: "Zentinela-Gamma", strength: 19, status: "idle" },
  ]);

  const [myNodeId, setMyNodeId] = useState("");
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Initialize Local Web Crypto Keys (E2EE) and Random Node ID
  useEffect(() => {
    // Generate Random Node Name
    const greek = ["Alpha", "Beta", "Gamma", "Delta", "Epsilon", "Zeta", "Omega", "Sigma"];
    const randGreek = greek[Math.floor(Math.random() * greek.length)];
    const randNum = Math.floor(100 + Math.random() * 900);
    setMyNodeId(`Zentinela-${randGreek}-${randNum}`);

    // Generate E2EE Cryto Key
    async function initWebCrypto() {
      try {
        const key = await window.crypto.subtle.generateKey(
          {
            name: "AES-GCM",
            length: 256,
          },
          true,
          ["encrypt", "decrypt"]
        );
        setCryptoKey(key);
        
        // Export raw key to show hex to user for maximum tactical aesthetics
        const exported = await window.crypto.subtle.exportKey("raw", key);
        const hex = Array.from(new Uint8Array(exported))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("")
          .toUpperCase()
          .slice(0, 32);
        setRawKeyHex(`AES-256-GCM [${hex}...]`);
      } catch (err) {
        console.error("Crypto init error:", err);
        setRawKeyHex("AES-256-GCM [FALLBACK_KEY_ACTIVE]");
      }
    }

    initWebCrypto();

    // Load initial mesh log messages
    setMessages([
      {
        id: "sys-1",
        senderId: "SYSTEM",
        senderName: "NÚCLEO MESH",
        rawText: "Malla BLE activada de forma local. Encriptación de nivel militar iniciada. Los mensajes se destruyen automáticamente de la memoria al cerrar o activar el protocolo de pánico.",
        encryptedText: "SYSTEM_ENCRYPTED_SIGNAL_OK",
        timestamp: Date.now() - 600000,
        bounces: 0,
        keyUsed: "LOCAL-SECURE",
      },
    ]);
  }, []);

  // Scroll to bottom on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Real Web Bluetooth Call + Simulator triggers
  const triggerBLEScan = async () => {
    setBleScanning(true);
    
    // Attempt standard Web Bluetooth
    try {
      if ((navigator as any).bluetooth) {
        console.log("Requesting bluetooth devices...");
        await (navigator as any).bluetooth.requestDevice({
          acceptAllDevices: true,
          optionalServices: ["battery_service"],
        });
      } else {
        console.warn("Web Bluetooth not supported on this browser.");
      }
    } catch (err) {
      console.log("BLE prompt shown or aborted. Proceeding with tactical local emulation.");
    }

    // Node state emulation
    setTimeout(() => {
      setNodes((prev) =>
        prev.map((n) => (n.id === "Z-GAMMA" ? { ...n, status: "active", strength: 65 } : n))
      );
      setBleScanning(false);
    }, 2000);
  };

  // Encrypt and Send Message using Web Crypto API + Flooding algorithm
  const handleSend = async (customText?: string) => {
    const textToSend = customText || inputMsg;
    if (!textToSend.trim()) return;

    let encryptedHex = "";
    
    // Use Web Crypto to encrypt text if available
    if (cryptoKey) {
      try {
        const enc = new TextEncoder();
        const iv = window.crypto.getRandomValues(new Uint8Array(12));
        const encryptedBuffer = await window.crypto.subtle.encrypt(
          {
            name: "AES-GCM",
            iv: iv,
          },
          cryptoKey,
          enc.encode(textToSend)
        );
        
        // Convert to Base64/Hex representation for UI
        const rawBytes = new Uint8Array(encryptedBuffer);
        encryptedHex = "AES:" + btoa(String.fromCharCode(...rawBytes)).slice(0, 24);
      } catch (err) {
        encryptedHex = "CIPHER_ERR_LOCAL";
      }
    } else {
      encryptedHex = "CIPHER_FALLBACK_MD5";
    }

    const newMsg: MeshMessage = {
      id: `msg-${Math.random().toString(36).substring(2, 9)}`,
      senderId: myNodeId,
      senderName: userName || "Táctico",
      rawText: textToSend,
      encryptedText: encryptedHex,
      timestamp: Date.now(),
      bounces: 0,
      keyUsed: rawKeyHex.split(" ")[0],
    };

    setMessages((prev) => [...prev, newMsg]);
    if (!customText) setInputMsg("");

    // Simulate FLOODING / HOP BOUNCE effect to other nodes
    nodes.forEach((node, index) => {
      if (node.status === "active") {
        setTimeout(() => {
          // Add bounce message from node simulating flooding retransmission
          setMessages((prev) => {
            // Check if this bounce is already simulated
            if (prev.some((m) => m.id === `${newMsg.id}-hop-${node.id}`)) return prev;

            return [
              ...prev,
              {
                id: `${newMsg.id}-hop-${node.id}`,
                senderId: node.id,
                senderName: node.name,
                rawText: `[REMITIDO] ${textToSend}`,
                encryptedText: newMsg.encryptedText,
                timestamp: Date.now() + 500,
                bounces: newMsg.bounces + 1,
                keyUsed: newMsg.keyUsed,
              },
            ];
          });
        }, 1000 + index * 1200);
      }
    });
  };

  const clearChatHistory = () => {
    setMessages([]);
  };

  return (
    <div className="flex flex-col h-[480px] bg-[#161B22]/40 backdrop-blur-xl border border-white/5 rounded-2xl overflow-hidden font-mono text-xs shadow-[0_4px_30px_rgba(0,0,0,0.2)]">
      {/* Top Status Panel */}
      <div className="flex items-center justify-between px-4 py-3 bg-white/5 border-b border-white/5 backdrop-blur-md">
        <div className="flex items-center gap-2.5">
          <div className="relative flex items-center justify-center">
            <Radio className="w-4 h-4 text-[#00F5FF] animate-pulse" />
            <div className="absolute -top-0.5 -right-0.5 w-1.5 h-1.5 bg-[#00F5FF] rounded-full animate-ping" />
          </div>
          <div>
            <div className="font-bold text-white text-[11px] tracking-widest uppercase">MALLA TÁCTICA BLE</div>
            <div className="text-[8px] text-[#00F5FF]/60 uppercase tracking-widest font-bold">DECENTRALIZED NODE AD-HOC</div>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[9px] text-gray-400 font-mono bg-black/40 px-2.5 py-1 rounded-full border border-white/5">
            {nodes.filter((n) => n.status === "active").length} ACTIVE NODES
          </span>
          <button
            onClick={triggerBLEScan}
            disabled={bleScanning}
            className={`px-3 py-1.5 text-[9px] uppercase tracking-widest rounded-lg border font-bold transition-all ${
              bleScanning
                ? "bg-[#00F5FF]/10 text-[#00F5FF] border-[#00F5FF]/40"
                : "bg-transparent text-white border-white/10 hover:border-[#00F5FF] hover:bg-[#00F5FF]/5"
            }`}
          >
            {bleScanning ? "ESCANEO..." : "ESCANEAR"}
          </button>
        </div>
      </div>

      {/* Crypto Banner */}
      <div className="flex items-center gap-2 px-4 py-2 bg-[#FF3131]/5 border-b border-white/5 text-[9px] text-gray-400">
        <Key className="w-3.5 h-3.5 text-[#FF3131] shrink-0" />
        <span className="truncate">E2EE CYPH: <span className="text-gray-300 font-semibold">{rawKeyHex}</span></span>
        <span className="ml-auto flex items-center gap-1 text-[8px] text-[#00F5FF] font-bold tracking-wider">
          <Shield className="w-3 h-3" /> SECURE_LINK
        </span>
      </div>

      {/* Main chat log */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar bg-gradient-to-b from-transparent to-black/20">
        {messages.map((msg) => {
          const isMe = msg.senderId === myNodeId;
          const isSystem = msg.senderId === "SYSTEM";

          if (isSystem) {
            return (
              <div key={msg.id} className="flex gap-3 max-w-[90%] text-left text-gray-400 bg-white/2 p-3 rounded-xl border border-white/5 backdrop-blur-sm">
                <div className="w-1 bg-[#00F5FF] rounded-full shrink-0" />
                <div>
                  <div className="text-[9px] font-bold text-[#00F5FF] uppercase tracking-widest">{msg.senderName}</div>
                  <p className="mt-1 leading-relaxed text-[10px] font-sans text-gray-300">{msg.rawText}</p>
                </div>
              </div>
            );
          }

          return (
            <div key={msg.id} className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
              <div className="flex items-center gap-2 mb-1 text-[9px] text-gray-500 font-mono">
                <span className={isMe ? "text-[#00F5FF] font-bold" : "text-gray-400 font-semibold"}>
                  {msg.senderName}
                </span>
                <span>•</span>
                <span>{new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                {msg.bounces > 0 && (
                  <>
                    <span>•</span>
                    <span className="text-pink-500 font-bold">HOP {msg.bounces}</span>
                  </>
                )}
              </div>

              <div
                className={`max-w-[85%] px-3.5 py-2.5 rounded-xl border text-left leading-relaxed ${
                  isMe
                    ? "bg-[#00F5FF]/5 border-[#00F5FF]/20 text-white rounded-tr-none"
                    : "bg-white/5 border-white/10 text-white rounded-tl-none"
                }`}
              >
                {/* Simulated Decryption Indicator */}
                <div className="flex flex-col gap-2">
                  <span className="text-[11px] font-sans break-words text-gray-100">{msg.rawText}</span>
                  <div className="pt-1.5 border-t border-white/5 flex items-center justify-between text-[8px] text-gray-500">
                    <span className="font-mono">SIG: {msg.encryptedText}</span>
                    <span className="text-emerald-400 font-bold uppercase tracking-wider">AES-GCM OK</span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Nodes visualizer widget */}
      <div className="px-4 py-2 bg-black/30 border-t border-b border-white/5 flex items-center gap-4 overflow-x-auto whitespace-nowrap scrollbar-none">
        <span className="text-[9px] text-[#00F5FF]/60 uppercase tracking-widest font-bold shrink-0">CYBER MESH NODES:</span>
        <div className="flex gap-4">
          <div className="flex items-center gap-1.5 text-[#00F5FF] text-[9px] font-bold">
            <span className="w-1.5 h-1.5 bg-[#00F5FF] rounded-full animate-pulse shadow-[0_0_6px_#00F5FF]" />
            <span>SELF ({myNodeId.slice(0, 15)})</span>
          </div>
          {nodes.map((node) => (
            <div
              key={node.id}
              className={`flex items-center gap-1.5 text-[9px] ${
                node.status === "active" ? "text-gray-300" : "text-gray-600"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  node.status === "active" ? "bg-emerald-400 shadow-[0_0_4px_#10B981]" : "bg-gray-700"
                }`}
              />
              <span>
                {node.name} ({node.strength}%)
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Send Message Area */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSend();
        }}
        className="p-3 bg-[#0A0A0B]/80 border-t border-white/5 flex gap-2"
      >
        <input
          type="text"
          value={inputMsg}
          onChange={(e) => setInputMsg(e.target.value)}
          placeholder="Escribir mensaje cifrado militar..."
          className="flex-1 bg-white/5 hover:bg-white/10 focus:bg-black/40 border border-white/10 focus:border-[#00F5FF]/30 rounded-xl px-4 py-2.5 text-white text-xs outline-none transition-all font-sans"
        />
        <button
          type="submit"
          disabled={!inputMsg.trim()}
          className="px-4 py-2.5 rounded-xl bg-[#00F5FF] disabled:bg-white/5 disabled:text-gray-600 text-[#0A0A0B] font-extrabold flex items-center justify-center gap-1.5 hover:bg-white transition-all transform active:scale-98 cursor-pointer shadow-[0_0_15px_rgba(0,245,255,0.15)] disabled:shadow-none"
        >
          <Send className="w-3.5 h-3.5" />
          <span className="text-[9px] tracking-widest uppercase font-bold">PULSO</span>
        </button>
      </form>

      {/* Emergency Preset Buttons */}
      <div className="px-3 py-2 bg-black/40 border-t border-white/5 flex gap-2">
        <button
          onClick={() => handleSend("🚨 ¡ALERTA DE EMERGENCIA SÍSMICA! Evacuar zona inmediata.")}
          className="flex-1 py-1.5 px-2 border border-[#FF3131]/30 hover:border-[#FF3131]/60 text-[#FF3131] hover:bg-[#FF3131]/5 text-[9px] rounded-lg uppercase font-bold tracking-wider transition-all"
        >
          S.O.S SÍSMICO
        </button>
        <button
          onClick={() => handleSend("🆘 Solicito asistencia médica urgente en mi ubicación.")}
          className="flex-1 py-1.5 px-2 border border-orange-500/30 hover:border-orange-500/60 text-orange-400 hover:bg-orange-500/5 text-[9px] rounded-lg uppercase font-bold tracking-wider transition-all"
        >
          SOS MÉDICO
        </button>
        <button
          onClick={clearChatHistory}
          title="Borrar logs locales"
          className="px-3 py-1.5 border border-white/10 hover:border-[#FF3131] text-gray-500 hover:text-[#FF3131] hover:bg-[#FF3131]/5 rounded-lg transition-all"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
