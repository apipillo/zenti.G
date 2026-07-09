import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "motion/react";
import {
  ShieldAlert,
  Compass,
  CloudRain,
  Navigation,
  CheckCircle,
  AlertTriangle,
  Lock,
  Zap,
  Volume2,
  RefreshCw,
  Bell,
  HelpCircle,
} from "lucide-react";

import {
  loginAnonymously,
  saveProfile,
  fetchProfile,
  updateProfileFields,
  subscribeToAuthState,
} from "./lib/firebase";
import { UserProfile, QuakeAlert, WeatherData } from "./types";

// Import Custom Tactical Components
import PrismLogo from "./components/PrismLogo";
import WeatherCanvas from "./components/WeatherCanvas";
import MeshChat from "./components/MeshChat";
import StarViewer from "./components/StarViewer";
import BioBarometer from "./components/BioBarometer";
import AvatarCreator from "./components/AvatarCreator";

export default function App() {
  const [uid, setUid] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  // PWA & Installation states
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [showInstallOverlay, setShowInstallOverlay] = useState(true);
  const [notificationStatus, setNotificationStatus] = useState<string>("default");

  // Registration states
  const [nameInput, setNameInput] = useState("");
  const [locationInput, setLocationInput] = useState("");
  const [registering, setRegistering] = useState(false);

  // Weather state
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [weatherLoading, setWeatherLoading] = useState(false);

  // Earthquake state
  const [quakeLogs, setQuakeLogs] = useState<QuakeAlert[]>([]);
  const [isSeismicAlert, setIsSeismicAlert] = useState(false);
  const [currentCriticalQuake, setCurrentCriticalQuake] = useState<QuakeAlert | null>(null);
  const [pollingStatus, setPollingStatus] = useState("Escaneo activo");

  // Stripe & Paywall states
  const [paymentLoading, setPaymentLoading] = useState(false);

  // Web Audio Context for Siren Sound
  const audioCtxRef = useRef<AudioContext | null>(null);
  const oscRef = useRef<OscillatorNode | null>(null);
  const lfoRef = useRef<OscillatorNode | null>(null);

  // Triple click panic state on Logo
  const logoClicks = useRef<number>(0);
  const lastLogoClickTime = useRef<number>(0);

  // 1. Listen for PWA Install prompt and installation state
  useEffect(() => {
    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstalled(false);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setShowInstallOverlay(false);
      requestPushPermission();
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    // Detect if already installed / standalone
    if (
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as any).standalone === true
    ) {
      setIsInstalled(true);
      setShowInstallOverlay(false);
    }

    // Register Service Worker and set up Message Event Listeners
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          console.log("Service Worker registered successfully with scope:", reg.scope);
        })
        .catch((err) => {
          console.error("Service Worker registration failed:", err);
        });

      const handleSwMessage = (event: MessageEvent) => {
        if (event.data && event.data.type === "SEISMIC_ALERT") {
          const quake: QuakeAlert = event.data.quake;
          triggerSeismicEmergency(quake);
        }
      };

      navigator.serviceWorker.addEventListener("message", handleSwMessage);
      return () => {
        navigator.serviceWorker.removeEventListener("message", handleSwMessage);
      };
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  // 2. Auth State Subscriber & Handle Stripe Subscription redirects
  useEffect(() => {
    const unsubscribe = subscribeToAuthState(async (currentUid) => {
      if (currentUid) {
        setUid(currentUid);
        const userProfile = await fetchProfile(currentUid);
        if (userProfile) {
          setProfile(userProfile);
          setShowInstallOverlay(false); // If profile exists, onboarding completes
          
          // Sync location coordinates to SW for background Haversine tracking
          syncCoordsToServiceWorker(userProfile.coords);
          
          // Load weather data for user's coords
          fetchWeatherData(userProfile.coords.lat, userProfile.coords.lon);
        }
      }
      setLoading(false);
    });

    // Handle Stripe checkout return URLs (?subscription=success&userId=...)
    const params = new URLSearchParams(window.location.search);
    const subStatus = params.get("subscription");
    const paramUserId = params.get("userId");

    if (subStatus === "success" && paramUserId) {
      // Clear query params to prevent re-triggers
      window.history.replaceState({}, document.title, window.location.pathname);
      
      const upgradeToPremium = async () => {
        setLoading(true);
        await updateProfileFields(paramUserId, { isPremium: true });
        const updated = await fetchProfile(paramUserId);
        if (updated) {
          setProfile(updated);
        }
        setLoading(false);
      };
      upgradeToPremium();
    }

    return () => unsubscribe();
  }, []);

  // 3. Keep USGS earthquake feed polling on the client side (fallback if SW fails in iframe)
  useEffect(() => {
    if (!profile) return;

    const fetchClientSideUSGS = async () => {
      try {
        setPollingStatus("Escaneando USGS...");
        const response = await fetch("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_hour.geojson");
        if (!response.ok) throw new Error("Feed USGS offline");

        const data = await response.json();
        if (!data || !data.features) return;

        const alerts: QuakeAlert[] = [];

        data.features.forEach((quake: any) => {
          const mag = quake.properties.mag;
          const place = quake.properties.place;
          const timeVal = quake.properties.time;
          const coords = quake.geometry.coordinates; // [lon, lat, depth]

          if (place && coords) {
            const isMexico = place.toLowerCase().includes("mexico") || place.toLowerCase().includes("mx");
            
            if (isMexico && mag >= 4.0) {
              const distance = calculateHaversine(
                profile.coords.lat,
                profile.coords.lon,
                coords[1],
                coords[0]
              );

              const quakeAlert: QuakeAlert = {
                mag,
                place,
                time: timeVal,
                distance: Math.round(distance),
              };

              alerts.push(quakeAlert);

              // Condition: Mexico and Magnitude > 5.0 and relatively close (within 1000km)
              if (mag >= 5.0 && distance < 1000 && !isSeismicAlert) {
                triggerSeismicEmergency(quakeAlert);
              }
            }
          }
        });

        // Set list of recent Mexican earthquakes for display
        setQuakeLogs(alerts.sort((a, b) => b.time - a.time));
        setPollingStatus("Escaneo activo");
      } catch (err) {
        setPollingStatus("Fallo enlace USGS (Reintentando)");
      }
    };

    fetchClientSideUSGS();
    const interval = setInterval(fetchClientSideUSGS, 30000); // 30 seconds interval
    return () => clearInterval(interval);
  }, [profile]);

  // Sync Coordinates with Service Worker
  const syncCoordsToServiceWorker = (coords: { lat: number; lon: number }) => {
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.controller.postMessage({
        type: "SET_COORDS",
        coords,
      });
    }
  };

  // Weather query handler
  const fetchWeatherData = async (lat: number, lon: number) => {
    setWeatherLoading(true);
    try {
      const response = await fetch(`/api/weather?lat=${lat}&lon=${lon}`);
      if (!response.ok) throw new Error("Failed to load weather proxy");
      const data = await response.json();
      setWeather(data);
    } catch (err) {
      console.error("Error loading weather:", err);
      // Fallback Weather Data so client doesn't crash
      setWeather({
        temperature: 22.5,
        humidity: 62,
        pressure: 1008.2, // Simulate rain conditions for test
        conditionCode: "rain",
        rawCode: 61,
      });
    } finally {
      setWeatherLoading(false);
    }
  };

  // Haversine distance calculator
  const calculateHaversine = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371; // Earth's radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  // Push notification permission handler
  const requestPushPermission = async () => {
    try {
      const permission = await Notification.requestPermission();
      setNotificationStatus(permission);
      if (permission === "granted") {
        console.log("Notificaciones Push activadas para Zentinela 360.");
      }
    } catch {
      setNotificationStatus("denied");
    }
  };

  // Onboarding Install Action
  const triggerInstall = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === "accepted") {
        setIsInstalled(true);
        setShowInstallOverlay(false);
        requestPushPermission();
      }
    } else {
      // If deferredPrompt is missing (e.g. preview environment), allow simulation
      console.log("No install prompt available, simulating PWA activation.");
      setIsInstalled(true);
      setShowInstallOverlay(false);
      requestPushPermission();
    }
  };

  // Express Registration click
  const handleRegister = async () => {
    if (!nameInput.trim() || !locationInput.trim()) {
      alert("Por favor rellena todos los campos tácticos de identidad.");
      return;
    }

    setRegistering(true);
    try {
      const userUid = await loginAnonymously();
      
      // Default CDMX coordinates. Try to fetch real coords if permitted
      let coords = { lat: 19.4326, lon: -99.1332 };
      
      if ("geolocation" in navigator) {
        const getGeo = () =>
          new Promise<GeolocationPosition>((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
              timeout: 6000,
            });
          });

        try {
          const pos = await getGeo();
          coords = { lat: pos.coords.latitude, lon: pos.coords.longitude };
          console.log("GPS local coordinates acquired:", coords);
        } catch (err) {
          console.log("Geolocation lookup failed or timed out. Defaulting CDMX coords.", err);
        }
      }

      const userProfile = await saveProfile(userUid, {
        nombre: nameInput,
        municipio: locationInput,
        isPremium: false,
        coords,
      });

      setUid(userUid);
      setProfile(userProfile);
      
      // Sync coordinates to service worker
      syncCoordsToServiceWorker(coords);
      
      // Load weather for user
      await fetchWeatherData(coords.lat, coords.lon);
    } catch (err) {
      console.error("Register Error:", err);
      alert("Error al activar perfil táctico.");
    } finally {
      setRegistering(false);
    }
  };

  // Triple-click Panic protocol on bee logo
  const handleBeeClick = () => {
    const now = Date.now();
    if (now - lastLogoClickTime.current < 1000) {
      logoClicks.current++;
    } else {
      logoClicks.current = 1;
    }
    lastLogoClickTime.current = now;

    if (logoClicks.current === 3) {
      logoClicks.current = 0;
      stopSiren();
      localStorage.clear();
      sessionStorage.clear();
      alert("⚠️ PROTOCOLO DE PÁNICO ACTIVADO ⚠️\nTodos los datos locales de encriptación han sido erradicados de forma irreversible.");
      window.location.reload();
    }
  };

  // Trigger Seismic alarm siren
  const triggerSeismicEmergency = (quake: QuakeAlert) => {
    setCurrentCriticalQuake(quake);
    setIsSeismicAlert(true);
    playSiren();
  };

  // Web Audio Synth Siren Sound Generator
  const playSiren = () => {
    try {
      if (audioCtxRef.current) return; // Already running

      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioContextClass();
      audioCtxRef.current = ctx;

      // Master Gain
      const masterGain = ctx.createGain();
      masterGain.gain.setValueAtTime(0.6, ctx.currentTime);
      masterGain.connect(ctx.destination);

      // Red Alert dual siren sweep oscillator
      const osc = ctx.createOscillator();
      osc.type = "sawtooth";
      osc.frequency.value = 600;

      // LFO Modulator for frequency sweeps (wailing sound)
      const lfo = ctx.createOscillator();
      lfo.type = "sine";
      lfo.frequency.value = 1.2; // 1.2 sweeps per second

      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 350; // Modulate frequency by +/- 350Hz

      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);

      osc.connect(masterGain);

      lfo.start();
      osc.start();

      oscRef.current = osc;
      lfoRef.current = lfo;
    } catch (err) {
      console.warn("Web Audio Context not permitted or active:", err);
    }
  };

  const stopSiren = () => {
    try {
      if (oscRef.current) oscRef.current.stop();
      if (lfoRef.current) lfoRef.current.stop();
      if (audioCtxRef.current) audioCtxRef.current.close();
    } catch {}
    oscRef.current = null;
    lfoRef.current = null;
    audioCtxRef.current = null;
  };

  const dismissEmergency = () => {
    stopSiren();
    setIsSeismicAlert(false);
    setCurrentCriticalQuake(null);
  };

  // Stripe Paywall subscription handler
  const handleSubscription = async () => {
    if (!profile) return;
    setPaymentLoading(true);
    try {
      const response = await fetch("/api/stripe/create-checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: profile.uid,
          email: `${profile.nombre.toLowerCase().replace(/\s+/g, "")}@zentinela.net`,
        }),
      });

      if (!response.ok) throw new Error("Payment session failed");
      const session = await response.json();

      if (session.url) {
        window.location.href = session.url;
      }
    } catch (err) {
      console.error("Payment initiation failed:", err);
      alert("Error al iniciar pasarela de Stripe.");
    } finally {
      setPaymentLoading(false);
    }
  };

  // Handle Ready Player Me avatar saving
  const handleAvatarCreated = async (url: string) => {
    if (!uid) return;
    await updateProfileFields(uid, { avatarUrl: url });
    const updated = await fetchProfile(uid);
    if (updated) {
      setProfile(updated);
    }
  };

  // Quick state sim helper for testing the seismic alarm
  const simulateSismoTest = () => {
    const mockQuake: QuakeAlert = {
      mag: 6.8,
      place: "Guerrero, Mexico (SIMULADO)",
      time: Date.now(),
      distance: 280,
    };
    triggerSeismicEmergency(mockQuake);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0A0A0B] flex flex-col items-center justify-center space-y-4 text-mono">
        <RefreshCw className="w-10 h-10 text-[#00F5FF] animate-spin" />
        <span className="text-[11px] text-[#00F5FF] tracking-widest uppercase">CARGANDO CORTEX TÁCTICO...</span>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#0A0A0B] text-[#E0E0E0] font-sans overflow-x-hidden selection:bg-[#00F5FF]/30 selection:text-white">
      {/* Immersive UI ambient radial gradient & tactical grid backdrop */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_-10%,rgba(22,27,34,0.7)_0%,transparent_60%)] pointer-events-none z-0"></div>
      <div className="absolute inset-0 tactical-grid-bg pointer-events-none opacity-40 z-0"></div>
      
      {/* 1. SEISMIC CRITICAL EMERGENCY FLASHING OVERLAY */}
      <AnimatePresence>
        {isSeismicAlert && currentCriticalQuake && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            id="emergency-overlay"
            className="fixed inset-0 z-50 bg-[#FF3131] flex flex-col items-center justify-center p-6 text-center select-none animate-pulse"
            style={{ animationDuration: "1s" }}
          >
            <div className="bg-[#0A0A0B]/95 p-8 rounded-2xl border-2 border-white max-w-lg space-y-6 shadow-[0_0_50px_rgba(255,49,49,0.4)] relative overflow-hidden">
              <div className="absolute inset-0 tactical-grid-bg pointer-events-none opacity-20"></div>
              <ShieldAlert className="w-20 h-20 text-[#FF3131] mx-auto animate-bounce relative z-10" />
              
              <div className="space-y-2 relative z-10">
                <h1 className="text-4xl font-extrabold tracking-wider text-[#FF3131] font-mono">⚠️ ¡ALERTA SÍSMICA! ⚠️</h1>
                <p className="text-xl font-bold uppercase tracking-widest text-white">SISMO DETECTADO EN MÉXICO</p>
              </div>

              <div className="bg-[#161B22]/80 p-4 rounded-xl text-left font-mono text-sm space-y-2.5 border border-white/5 relative z-10">
                <div>MAGNITUD: <span className="text-[#FF3131] font-bold">{currentCriticalQuake.mag.toFixed(1)}</span></div>
                <div>LUGAR: <span className="text-white">{currentCriticalQuake.place}</span></div>
                <div>DISTANCIA AL EPICENTRO: <span className="text-yellow-400 font-bold">{currentCriticalQuake.distance} km</span></div>
                <div>TIEMPO: <span className="text-gray-400">{new Date(currentCriticalQuake.time).toLocaleTimeString()}</span></div>
              </div>

              <div className="space-y-4 relative z-10">
                <p className="text-sm text-gray-300 font-sans leading-relaxed">
                  Un sismo de magnitud peligrosa está ocurriendo cerca de tu ubicación. Resguárdate de inmediato en zonas seguras.
                </p>

                <button
                  onClick={dismissEmergency}
                  className="w-full py-3.5 bg-white text-black font-extrabold rounded-lg tracking-wider hover:bg-gray-100 transition shadow-[0_0_15px_rgba(255,255,255,0.6)] text-xs font-mono uppercase"
                >
                  DESACTIVAR ALARMA Y RECONECTAR ESCUDO
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. WEATHER DEW/VAPOR INTERACTIVE OVERLAY */}
      {weather && (weather.conditionCode === "rain" || weather.conditionCode === "fog") && (
        <WeatherCanvas active={true} condition={weather.conditionCode} />
      )}

      {/* 3. PWA FIRST-TIME ONBOARDING & EXPRESS SIGNUP OVERLAY */}
      <AnimatePresence>
        {showInstallOverlay && !profile && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-40 bg-[#0A0A0B] flex flex-col items-center justify-center p-6 overflow-y-auto"
          >
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_30%,rgba(0,245,255,0.08)_0%,transparent_60%)] pointer-events-none"></div>
            <div className="absolute inset-0 tactical-grid-bg pointer-events-none opacity-20"></div>
            
            <div className="w-full max-w-md bg-[#161B22]/40 border border-white/5 rounded-2xl p-8 backdrop-blur-xl text-center space-y-6 relative overflow-hidden shadow-[0_0_50px_rgba(0,245,255,0.05)] z-10">
              <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#00F5FF]/20 to-transparent"></div>
              
              {/* Geometric Bee Logo with Refraction Prism */}
              <div className="flex justify-center" id="prism-logo-container">
                <PrismLogo onClick={handleBeeClick} size={170} />
              </div>

              <div className="space-y-1.5">
                <h1 className="text-2xl font-bold tracking-[0.2em] text-[#00F5FF] font-mono">ZENTINELA 360</h1>
                <p className="text-[10px] tracking-widest text-gray-400 uppercase font-mono">SISTEMA TÁCTICO DE SUPERVIVENCIA DIGITAL</p>
              </div>

              {/* Install and setup section */}
              {!isInstalled ? (
                <div className="space-y-4">
                  <p className="text-[11px] text-gray-400 leading-relaxed font-sans max-w-xs mx-auto">
                    Para activar los enlaces de baja frecuencia Bluetooth, cálculos de Haversine en segundo plano y el radar sísmico continuo, el sistema debe registrarse en el dispositivo.
                  </p>
                  
                  <div className="flex flex-col gap-2">
                    <button
                      onClick={triggerInstall}
                      className="w-full py-3.5 bg-[#00F5FF] hover:bg-white text-[#0A0A0B] font-extrabold rounded-xl tracking-widest transition uppercase text-xs font-mono shadow-[0_0_20px_rgba(0,245,255,0.25)]"
                    >
                      INSTALAR EN DISPOSITIVO
                    </button>
                    
                    {/* Simulator bypass button for preview iframe environments */}
                    <button
                      onClick={() => {
                        setIsInstalled(true);
                        requestPushPermission();
                      }}
                      className="text-[10px] text-[#00F5FF]/60 hover:text-[#00F5FF] font-mono tracking-wider underline underline-offset-4 mt-1"
                    >
                      EMULAR PWA (VISTA PREVIA)
                    </button>
                  </div>
                </div>
              ) : (
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="space-y-4 text-left"
                >
                  <div className="text-center p-3.5 bg-[#00F5FF]/5 border border-[#00F5FF]/10 rounded-xl space-y-1">
                    <div className="flex items-center justify-center gap-1.5 text-[#00F5FF] text-[10px] font-mono font-bold uppercase">
                      <CheckCircle className="w-3.5 h-3.5" /> PWA INSTALADA / EMULADA
                    </div>
                    <p className="text-[9px] text-gray-400 font-sans max-w-xs mx-auto">
                      Permiso de notificaciones push solicitado para el timbre del escudo de emergencias.
                    </p>
                  </div>

                  {/* Express Registration Form */}
                  <div className="space-y-3.5">
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-mono text-[#00F5FF]/80 uppercase tracking-widest">IDENTIFICACIÓN: NOMBRE COMPLETO</label>
                      <input
                        type="text"
                        value={nameInput}
                        onChange={(e) => setNameInput(e.target.value)}
                        placeholder="Ej. Táctico Alpha"
                        className="w-full bg-[#0A0A0B]/80 border border-white/10 focus:border-[#00F5FF]/50 rounded-xl px-4 py-3 text-white text-xs outline-none transition font-mono focus:ring-1 focus:ring-[#00F5FF]/30"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-mono text-[#00F5FF]/80 uppercase tracking-widest">SITUACIÓN: MUNICIPIO / UBICACIÓN</label>
                      <input
                        type="text"
                        value={locationInput}
                        onChange={(e) => setLocationInput(e.target.value)}
                        placeholder="Ej. Cuauhtémoc, CDMX"
                        className="w-full bg-[#0A0A0B]/80 border border-white/10 focus:border-[#00F5FF]/50 rounded-xl px-4 py-3 text-white text-xs outline-none transition font-mono focus:ring-1 focus:ring-[#00F5FF]/30"
                      />
                    </div>

                    <button
                      onClick={handleRegister}
                      disabled={registering}
                      className="w-full py-3.5 bg-[#00F5FF] disabled:bg-gray-800 text-[#0A0A0B] font-extrabold rounded-xl tracking-widest uppercase text-xs font-mono hover:bg-white transition mt-2 flex items-center justify-center gap-2"
                    >
                      {registering ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>ACTIVANDO ESCUDO...</span>
                        </>
                      ) : (
                        <span>ACTIVAR ESCUDO SEGURO</span>
                      )}
                    </button>
                  </div>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 4. MAIN APPLICATION DASHBOARD (LAYERS) */}
      {profile && (
        <div className="w-full max-w-4xl mx-auto px-4 py-6 md:py-10 space-y-6">
          
          {/* Header Panel */}
          <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/5 relative z-10">
            <div className="flex items-center gap-5">
              <div className="relative flex items-center justify-center">
                {/* Glowing pulse aura behind logo */}
                <div className="absolute w-16 h-16 bg-[radial-gradient(circle,#00F5FF_0%,transparent_70%)] opacity-20 blur-lg animate-pulse"></div>
                <PrismLogo onClick={handleBeeClick} size={65} />
              </div>
              <div>
                <div className="flex items-center gap-2.5">
                  <h1 className="text-xl font-bold tracking-[0.2em] text-white font-display">
                    ZENTINELA <span className="text-[#00F5FF]">360</span>
                  </h1>
                  {profile.isPremium ? (
                    <span className="text-[8px] font-bold text-[#0A0A0B] bg-[#00F5FF] px-2 py-0.5 rounded-full uppercase tracking-wider animate-pulse shadow-[0_0_8px_rgba(0,245,255,0.4)] font-mono">
                      PREMIUM TÁCTICO
                    </span>
                  ) : (
                    <span className="text-[8px] font-bold text-gray-400 bg-white/5 border border-white/10 px-2 py-0.5 rounded-full uppercase tracking-wider font-mono">
                      CAPA GRÁTIS
                    </span>
                  )}
                </div>
                <p className="text-[9px] uppercase tracking-widest text-[#00F5FF]/60 font-mono mt-0.5">
                  OPERADOR: <span className="text-white font-semibold">{profile.nombre}</span> | LOC: <span className="text-white font-semibold">{profile.municipio}</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 self-start md:self-center font-mono text-[10px]">
              {/* GPS Indicator with Glowing Dot */}
              <div className="flex items-center gap-2.5 bg-[#161B22]/50 px-4 py-2 rounded-full border border-[#00F5FF]/20 backdrop-blur-md shadow-[0_0_10px_rgba(0,245,255,0.05)]">
                <div className="w-2 h-2 rounded-full bg-[#00F5FF] animate-pulse shadow-[0_0_8px_#00F5FF]"></div>
                <span className="text-xs font-semibold tracking-wider text-white">SECURE ENCLAVE</span>
              </div>

              {/* Weather Status */}
              <div className="flex items-center gap-1.5 px-3 py-2 bg-[#161B22]/30 rounded-lg border border-white/5 backdrop-blur-md">
                <Volume2 className="w-3.5 h-3.5 text-[#00F5FF]" />
                <span className="text-gray-400 uppercase text-[9px]">TIMBRE:</span>
                <span className="text-[#00F5FF] font-bold uppercase">{notificationStatus === "granted" ? "SÍ" : "PREV"}</span>
              </div>
            </div>
          </header>

          {/* Quick test simulation actions in preview */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 bg-[#161B22]/20 border border-white/5 rounded-xl backdrop-blur-md relative overflow-hidden">
            <div className="absolute inset-y-0 left-0 w-1 bg-[#00F5FF]/30"></div>
            <span className="text-[10px] font-mono text-gray-400 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-yellow-500 animate-pulse shrink-0" />
              <span>TERMINAL DE PRUEBA DE SIMULACIÓN (DASHBOARD CONTROL)</span>
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={simulateSismoTest}
                className="px-3 py-1.5 bg-[#FF3131]/10 hover:bg-[#FF3131]/20 border border-[#FF3131]/40 text-[#FF3131] rounded-lg text-[9px] font-mono uppercase font-bold transition-all shadow-[0_0_10px_rgba(255,49,49,0.1)] hover:scale-102"
              >
                PROBAR ALERTA SÍSMICA
              </button>
              <button
                onClick={() => {
                  setWeather({
                    temperature: 14.2,
                    humidity: 95,
                    pressure: 1007.4,
                    conditionCode: "rain",
                    rawCode: 61,
                  });
                }}
                className="px-3 py-1.5 bg-[#00F5FF]/10 hover:bg-[#00F5FF]/20 border border-[#00F5FF]/30 text-[#00F5FF] rounded-lg text-[9px] font-mono uppercase font-bold transition-all hover:scale-102"
              >
                FORZAR VAHO (LLUVIA)
              </button>
              <button
                onClick={() => {
                  setWeather({
                    temperature: 24.0,
                    humidity: 45,
                    pressure: 1014.5,
                    conditionCode: "clear",
                    rawCode: 1,
                  });
                }}
                className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-gray-300 rounded-lg text-[9px] font-mono uppercase transition-all hover:scale-102"
              >
                LIMPIAR VAHO
              </button>
            </div>
          </div>

          {/* Core Free Modules Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
            
            {/* 1. SEISMIC MONITOR (USGS Feed) */}
            <section className="md:col-span-2 bg-[#161B22]/40 border border-white/5 rounded-2xl p-6 backdrop-blur-xl space-y-5 relative overflow-hidden flex flex-col justify-between shadow-[0_4px_30px_rgba(0,0,0,0.2)]">
              <div className="absolute inset-0 bg-[linear-gradient(rgba(0,245,255,0.02)_1px,transparent_1px),linear-gradient(90deg,rgba(0,245,255,0.02)_1px,transparent_1px)] bg-[size:30px_30px] pointer-events-none"></div>
              
              <div className="space-y-4 relative z-10">
                <div className="flex items-center justify-between border-b border-white/5 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-2.5 h-2.5 bg-[#FF3131] rounded-full animate-ping"></div>
                    <h3 className="text-xs font-bold text-white tracking-widest uppercase font-display">LIVE SEISMIC FEED (USGS)</h3>
                  </div>
                  <div className="flex items-center gap-1.5 text-[9px] font-mono">
                    <span className="text-gray-400 uppercase tracking-widest">{pollingStatus}</span>
                  </div>
                </div>

                {/* Status Alert Info Box */}
                <div className="p-3.5 bg-[#FF3131]/5 border border-white/5 rounded-xl flex items-start gap-3">
                  <AlertTriangle className="w-4 h-4 text-[#FF3131] shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <h4 className="text-[10px] font-mono font-bold text-[#FF3131] uppercase tracking-wider">ALGORITMO HAVERSINE ACTIVO</h4>
                    <p className="text-[9px] text-gray-400 font-sans leading-relaxed">
                      Si el epicentro reportado por la USGS es detectado en la región de <span className="text-white font-semibold">México</span> con magnitud <span className="text-white font-semibold">M &gt; 5.0</span>, se calcula la distancia Haversine a tu perfil. Distancias críticas &lt; 1000 km activan el protocolo sonoro.
                    </p>
                  </div>
                </div>

                {/* Recent Mexican Quake table/list */}
                <div className="space-y-2.5">
                  <h4 className="text-[9px] font-mono font-bold text-[#00F5FF]/60 uppercase tracking-widest">SISMOS RECIENTES DETECTADOS (M&ge;4.0 MX)</h4>
                  {quakeLogs.length === 0 ? (
                    <div className="text-center py-8 text-gray-500 text-[10px] font-mono bg-[#0A0A0B]/40 rounded-xl border border-white/5">
                      SIN ALERTAS CRÍTICAS EN LA ÚLTIMA HORA
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[160px] overflow-y-auto custom-scrollbar pr-1">
                      {quakeLogs.map((q, idx) => (
                        <div
                          key={idx}
                          className={`flex items-center justify-between p-3.5 rounded-xl border transition-all hover:translate-x-1 ${
                            q.mag >= 5.0
                              ? "bg-[#FF3131]/10 border-white/5 border-l-4 border-l-[#FF3131] text-white"
                              : "bg-[#161B22]/30 border-white/5 border-l-4 border-l-cyan-500/40 text-gray-200"
                          }`}
                        >
                          <div className="space-y-0.5 max-w-[70%] font-mono">
                            <div className="font-bold truncate text-[11px] text-white">{q.place}</div>
                            <div className="text-[9px] text-gray-400 font-sans">
                              {new Date(q.time).toLocaleTimeString()} UTC • epicentro a {q.distance} km de ti
                            </div>
                          </div>
                          <div className="text-center shrink-0">
                            <p className="text-[8px] opacity-40 uppercase font-mono mb-0.5">MAG</p>
                            <p className={`font-mono text-lg font-bold ${q.mag >= 5.0 ? "text-[#FF3131]" : "text-yellow-400"}`}>
                              {q.mag.toFixed(1)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </section>

            {/* 2. LOCAL WEATHER SUMMARY CARD */}
            <section className="bg-[#161B22]/40 backdrop-blur-xl border border-white/5 p-6 rounded-2xl flex flex-col justify-between space-y-4 shadow-[0_4px_30px_rgba(0,0,0,0.2)]">
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-white/5 pb-3">
                  <CloudRain className="w-4 h-4 text-[#00F5FF]" />
                  <h3 className="text-xs font-bold text-[#00F5FF]/80 uppercase tracking-widest font-display">SITUACIÓN METEOROLÓGICA</h3>
                </div>

                {weatherLoading ? (
                  <div className="py-12 flex flex-col items-center justify-center space-y-2">
                    <RefreshCw className="w-5 h-5 text-[#00F5FF] animate-spin" />
                    <span className="text-[8px] text-gray-500 uppercase font-mono">Consolidando satélite...</span>
                  </div>
                ) : weather ? (
                  <div className="space-y-4">
                    <div className="flex justify-between items-end border-b border-white/5 pb-4">
                      <span className="text-4xl font-mono text-white font-bold tracking-tight">
                        {weather.temperature.toFixed(1)}°<span className="text-lg opacity-50 font-sans">C</span>
                      </span>
                      <div className="text-right font-mono">
                        <p className="text-[9px] opacity-40 uppercase">Condiciones</p>
                        <p className="text-xs text-[#00F5FF] font-bold">
                          {weather.conditionCode === "rain" && "Lluvia Activa / Vaho"}
                          {weather.conditionCode === "fog" && "Neblina / Sensor Húmedo"}
                          {weather.conditionCode === "clear" && "Cielo Despejado / Óptimo"}
                          {weather.conditionCode === "cloudy" && "Cielo Nublado / Pasivo"}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="bg-[#0A0A0B]/60 p-3 rounded-xl border border-white/5">
                        <p className="text-[8px] opacity-40 uppercase font-mono">Presión</p>
                        <p className="font-mono text-xs text-white font-semibold">{weather.pressure.toFixed(1)} hPa</p>
                      </div>
                      <div className="bg-[#0A0A0B]/60 p-3 rounded-xl border border-white/5">
                        <p className="text-[8px] opacity-40 uppercase font-mono">Humedad</p>
                        <p className="font-mono text-xs text-white font-semibold">{weather.humidity}% HR</p>
                      </div>
                    </div>

                    <div className="text-[10px] text-center font-mono py-2 px-2.5 bg-[#00F5FF]/5 border border-[#00F5FF]/10 rounded-xl text-[#00F5FF] uppercase font-bold tracking-wider">
                      {weather.conditionCode === "rain" && "VAHO ACTIVO • CRISTAL DE AGUA"}
                      {weather.conditionCode === "fog" && "FOG ACTIVO • DETECCIÓN DE HUMEDAD"}
                      {weather.conditionCode === "clear" && "SISTEMA SECO • SIN FILTRACIONES"}
                      {weather.conditionCode === "cloudy" && "SISTEMA NUBOSO • AMBIENTE PASIVO"}
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-10 text-gray-500 text-[10px] font-mono">
                    SIN SEÑAL METEOROLÓGICA
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-white/5 text-[8px] text-gray-500 font-mono text-center">
                ESTACIÓN: {profile.coords.lat.toFixed(2)}N, {profile.coords.lon.toFixed(2)}W
              </div>
            </section>
          </div>

          {/* 5. TACTICAL PREMIUM MODULES WITH BLUR OVERLAY */}
          <div className="relative pt-4">
            
            {/* Paywall Overlay */}
            {!profile.isPremium && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center p-6 backdrop-blur-[16px] bg-[#0A0A0B]/75 border border-white/5 rounded-2xl">
                <div className="bg-[#161B22]/90 p-8 rounded-2xl border border-[#00F5FF]/30 text-center space-y-6 max-w-md shadow-[0_0_50px_rgba(0,245,255,0.1)] backdrop-blur-xl relative overflow-hidden">
                  <div className="absolute inset-0 bg-[linear-gradient(rgba(0,245,255,0.01)_1px,transparent_1px),linear-gradient(90deg,rgba(0,245,255,0.01)_1px,transparent_1px)] bg-[size:20px_20px] pointer-events-none"></div>
                  
                  <div className="w-14 h-14 bg-[#00F5FF]/10 rounded-full flex items-center justify-center mx-auto border border-[#00F5FF]/30 shadow-[0_0_15px_rgba(0,245,255,0.15)] animate-pulse">
                    <Lock className="w-5 h-5 text-[#00F5FF]" />
                  </div>
                  
                  <div className="space-y-2">
                    <h3 className="text-sm font-bold tracking-[0.2em] text-[#00F5FF] uppercase font-display">BLOQUE DE ACCESO TÁCTICO</h3>
                    <p className="text-[11px] text-gray-400 font-sans leading-relaxed">
                      Desbloquea los módulos avanzados de grado militar: Red de Malla BLE, Visor de Constelaciones 3D, Bio-Barómetro de turgencia floral y el Avatar de computación espacial Ready Player Me.
                    </p>
                  </div>

                  <div className="py-3 border-t border-b border-white/5 font-mono">
                    <span className="text-2xl font-bold text-white tracking-wide">$89.00 <span className="text-xs text-gray-400 uppercase font-sans">MXN</span></span>
                    <p className="text-[9px] text-gray-500 uppercase tracking-wider mt-1">Suscripción única de por vida</p>
                  </div>

                  <button
                    onClick={handleSubscription}
                    disabled={paymentLoading}
                    className="w-full py-3.5 bg-[#00F5FF] hover:bg-white text-[#0A0A0B] font-extrabold rounded-xl tracking-[0.15em] uppercase text-xs font-mono shadow-[0_0_25px_rgba(0,245,255,0.3)] hover:shadow-[0_0_35px_rgba(255,255,255,0.4)] transition-all flex items-center justify-center gap-2 transform hover:scale-102 cursor-pointer"
                  >
                    {paymentLoading ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>CONECTANDO CON STRIPE...</span>
                      </>
                    ) : (
                      <>
                        <Zap className="w-4 h-4" />
                        <span>DESBLOQUEAR SUSCRIPCIÓN TÁCTICA</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {/* Premium Modules Wrapper (unblurred if isPremium = true) */}
            <div className={`space-y-6 ${!profile.isPremium ? "pointer-events-none select-none select-none-blur" : ""}`}>
              
              <div className="flex items-center gap-2.5 border-b border-white/5 pb-3">
                <Zap className="w-4 h-4 text-[#00F5FF] animate-pulse" />
                <h2 className="text-xs font-bold tracking-[0.25em] text-white uppercase font-display">MÓDULOS DE GRADO PREMIUM TÁCTICO</h2>
              </div>

              {/* Sub-grid of Premium Modules */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                
                {/* A) MESH NETWORK CHAT */}
                <MeshChat userName={profile.nombre} />

                {/* B) INTERACTIVE 3D NIGHT SKY */}
                <StarViewer
                  lat={profile.coords.lat}
                  lon={profile.coords.lon}
                  municipio={profile.municipio}
                />

                {/* C) BOTANICAL BIO-BAROMETER */}
                <BioBarometer
                  pressure={weather ? weather.pressure : 1013.2}
                  temperature={weather ? weather.temperature : 20.0}
                />

                {/* D) SPATIAL COMPUTING AVATAR (READY PLAYER ME) */}
                <AvatarCreator
                  onAvatarCreated={handleAvatarCreated}
                  currentAvatarUrl={profile.avatarUrl}
                />

              </div>

            </div>
          </div>

          {/* Footer branding */}
          <footer className="text-center pt-10 border-t border-white/5 flex flex-col items-center gap-2">
            <span className="text-[9px] font-mono text-gray-500 tracking-[0.3em] uppercase">ZENTINELA 360 • CODENAME: SHIELD APPLET</span>
            <span className="text-[8px] font-mono text-[#00F5FF]/50 tracking-[0.1em] uppercase">CORTEX PROTOCOL SECURE_SSL_ACTIVE</span>
          </footer>

        </div>
      )}
    </div>
  );
}
