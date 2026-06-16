import React, { useEffect, useState } from 'react';
import { 
  X, 
  Smartphone, 
  Download, 
  Share, 
  PlusSquare, 
  CheckCircle,
  HelpCircle,
  Chrome,
  ArrowRight
} from 'lucide-react';

interface InstallPwaModalProps {
  onClose: () => void;
}

export default function InstallPwaModal({ onClose }: InstallPwaModalProps) {
  const [isIOS, setIsIOS] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);

  useEffect(() => {
    // Detect iOS
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIphoneOrIpad = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isIphoneOrIpad);

    // Listen to the beforeinstallprompt event on supporting browsers (Android Chrome, etc.)
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    // Check if running as standalone
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
    };
  }, []);

  const handleNativeInstall = async () => {
    if (!deferredPrompt) return;
    
    // Show native prompt
    deferredPrompt.prompt();
    
    // Wait for the decision
    const { outcome } = await deferredPrompt.userChoice;
    console.log(`User response to install prompt: ${outcome}`);
    
    // Reset deferred prompt
    setDeferredPrompt(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/70 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
      />

      {/* Modal Container */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-[32px] shadow-2xl w-full max-w-md overflow-hidden z-10 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="p-6 bg-zinc-950 border-b border-zinc-850 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-indigo-500/10 rounded-xl flex items-center justify-center">
              <Smartphone className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <h3 className="font-bold text-base text-zinc-100 font-display">Instalar SocioPrest</h3>
              <p className="text-[11px] text-zinc-500 font-medium">Llevá el gestor de préstamos en tu pantalla principal</p>
            </div>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="p-1.5 bg-zinc-805 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-zinc-200 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Instructions Body */}
        <div className="p-6 overflow-y-auto custom-scrollbar space-y-6 text-zinc-350 text-sm">
          
          {/* Status Check */}
          {isInstalled ? (
            <div className="p-4 bg-emerald-600/10 border border-emerald-500/20 text-emerald-300 rounded-2xl flex items-start gap-3">
              <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-xs">¡Ya estás usando la App instalada!</p>
                <p className="text-[11px] text-zinc-400 mt-0.5">SocioPrest ya está corriendo en pantalla completa con soporte de alto rendimiento.</p>
              </div>
            </div>
          ) : (
            <div className="text-center space-y-2">
              <div className="w-16 h-16 bg-zinc-950 rounded-2xl border border-zinc-800 flex items-center justify-center mx-auto shadow-md">
                <img src="/icon.png" alt="SocioPrest Logo" className="w-12 h-12 rounded-lg object-contain" />
              </div>
              <h4 className="font-bold text-sm text-zinc-200">Convertir SocioPrest en App Móvil</h4>
              <p className="text-xs text-zinc-400 max-w-xs mx-auto">Disfrutá del control de préstamos, pagarés y simulador sin barras de navegación del buscador.</p>
            </div>
          )}

          {/* Conditional Instructions */}
          {!isInstalled && (
            <div className="space-y-5">
              
              {/* iOS / iPhone Segment */}
              {isIOS ? (
                <div className="space-y-4 bg-zinc-950/40 border border-zinc-850 p-5 rounded-2xl">
                  <div className="flex items-center gap-2 pb-2 border-b border-zinc-850">
                    <span className="text-xs bg-indigo-500/10 text-indigo-400 px-2 py-0.5 rounded-md font-extrabold font-mono uppercase text-[10px]">iPhone / iPad</span>
                    <span className="text-xs text-zinc-400 font-bold">Instrucciones en Safari</span>
                  </div>

                  <div className="space-y-3.5 text-xs">
                    <div className="flex gap-2.5 items-start">
                      <span className="w-5 h-5 bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-full flex items-center justify-center font-bold text-[11px]">1</span>
                      <p className="text-zinc-300">
                        Abrí SocioPrest exclusivamente en el navegador <b>Safari</b>.
                      </p>
                    </div>

                    <div className="flex gap-2.5 items-start">
                      <span className="w-5 h-5 bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-full flex items-center justify-center font-bold text-[11px]">2</span>
                      <div className="space-y-1">
                        <span className="text-zinc-300">Presioná el botón de <b>Compartir</b> en la barra inferior:</span>
                        <div className="flex items-center gap-1.5 bg-zinc-900/60 p-1.5 rounded-lg border border-zinc-800/80 w-fit text-[11px] text-zinc-400">
                          <Share className="w-3.5 h-3.5 text-indigo-400" />
                          <span>Icono con flecha hacia arriba</span>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2.5 items-start">
                      <span className="w-5 h-5 bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-full flex items-center justify-center font-bold text-[11px]">3</span>
                      <div className="space-y-1">
                        <span className="text-zinc-300">Desplazá la lista hacia abajo y presioná:</span>
                        <div className="flex items-center gap-1.5 bg-zinc-900/60 p-1.5 rounded-lg border border-zinc-800/80 w-fit text-[11px] text-zinc-250">
                          <PlusSquare className="w-3.5 h-3.5 text-indigo-400" />
                          <span className="font-bold">"Agregar a inicio"</span>
                          <span className="text-zinc-500 font-normal"> o </span>
                          <span className="font-bold">"Añadir a pantalla de inicio"</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                /* Android / Chrome Segment */
                <div className="space-y-4">
                  {/* Direct Native Button if supported */}
                  {deferredPrompt ? (
                    <button
                      type="button"
                      onClick={handleNativeInstall}
                      className="w-full flex items-center justify-center gap-2 px-5 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-extrabold transition-all shadow-lg shadow-indigo-500/20 active:scale-[0.98]"
                    >
                      <Download className="w-4 h-4 text-indigo-200" />
                      <span>DESCARGAR E INSTALAR AHORA</span>
                    </button>
                  ) : (
                    <div className="p-4 bg-zinc-950/60 border border-zinc-850 rounded-2xl space-y-4 text-xs">
                      <div className="flex items-center gap-2 pb-2 border-b border-zinc-850">
                        <Chrome className="w-4 h-4 text-amber-500" />
                        <span className="text-xs text-zinc-400 font-bold">Instrucciones en Google Chrome / Mozilla</span>
                      </div>

                      <div className="space-y-3">
                        <div className="flex gap-2.5 items-start">
                          <span className="w-4 h-4 bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-full flex items-center justify-center font-bold text-[10px]">1</span>
                          <p className="text-zinc-300">
                            Hacé clic en el menú de <b>tres puntos (⋮)</b> en la esquina superior derecha del celular.
                          </p>
                        </div>

                        <div className="flex gap-2.5 items-start">
                          <span className="w-4 h-4 bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-full flex items-center justify-center font-bold text-[10px]">2</span>
                          <p className="text-zinc-300">
                            Buscá y seleccioná la opción <b>"Instalar aplicación"</b> o <b>"Añadir a pantalla principal"</b>.
                          </p>
                        </div>

                        <div className="flex gap-2.5 items-start">
                          <span className="w-4 h-4 bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-full flex items-center justify-center font-bold text-[10px]">3</span>
                          <p className="text-zinc-300">
                            Confirmá la instalación en la ventana emergente que aparezca de inmediato.
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Fallback Tip */}
                  <div className="p-4 bg-indigo-950/20 border border-indigo-900/40 rounded-xl text-[11px] text-indigo-300 leading-normal">
                    💡 <b>Tip de acceso rápido:</b> Si estás utilizando un iPhone, presioná el menú de compartir de Safari y tocá <b>"Agregar a inicio"</b>. ¡Se instalará con el mismo icono dorado!
                  </div>
                </div>
              )}
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="p-6 bg-zinc-950 border-t border-zinc-850 flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="w-full py-3 bg-zinc-900 hover:bg-zinc-850 text-zinc-300 text-xs font-bold rounded-xl transition"
          >
            Entendido, cerrar
          </button>
        </div>

      </div>
    </div>
  );
}
