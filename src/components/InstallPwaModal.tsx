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
  ArrowRight,
  Copy,
  ExternalLink
} from 'lucide-react';

interface InstallPwaModalProps {
  onClose: () => void;
}

export default function InstallPwaModal({ onClose }: InstallPwaModalProps) {
  const [isIOS, setIsIOS] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIframe, setIsIframe] = useState(false);
  const [isInAppBrowser, setIsInAppBrowser] = useState(false);
  const [isCopied, setIsCopied] = useState(false);
  const [appUrl, setAppUrl] = useState('');

  useEffect(() => {
    // Detect iOS
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIphoneOrIpad = /iphone|ipad|ipod/.test(userAgent);
    setIsIOS(isIphoneOrIpad);

    // Detect In-App Browser (WhatsApp, Instagram, Telegram, etc.)
    const inApp = /whatsapp|fban|fbav|instagram|telegram|line|news|micromessenger/i.test(userAgent);
    setIsInAppBrowser(inApp);

    // Detect if inside iframe
    try {
      setIsIframe(window.self !== window.top);
    } catch (e) {
      setIsIframe(true);
    }

    // Capture app URL
    const currentOrigin = window.location.origin;
    if (currentOrigin.includes('run.app') || currentOrigin.includes('localhost') || currentOrigin.includes('127.0.0.1')) {
      setAppUrl(currentOrigin);
    } else {
      // Fallback to the development preview link which is guaranteed to be active
      setAppUrl('https://ais-dev-mapbdkwuvjwdlhxj76pf4r-749186845593.us-east1.run.app');
    }

    // Check if prompt event was already captured globally
    if ((window as any).deferredPrompt) {
      setDeferredPrompt((window as any).deferredPrompt);
    }

    // Listen to the beforeinstallprompt event on supporting browsers (Android Chrome, etc.)
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      (window as any).deferredPrompt = e;
    };

    // Listen to custom early event
    const handleCustomPromptReady = (e: any) => {
      if (e.detail) {
        setDeferredPrompt(e.detail);
      }
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('pwa-prompt-ready', handleCustomPromptReady as EventListener);

    // Check if running as standalone
    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsInstalled(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('pwa-prompt-ready', handleCustomPromptReady as EventListener);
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

  const handleCopyLink = () => {
    const url = appUrl || window.location.origin;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url)
          .then(() => {
            setIsCopied(true);
            setTimeout(() => setIsCopied(false), 2000);
          })
          .catch(() => {
            // Native prompt fallback if promise fails
            window.prompt("Copiar enlace manualmente:", url);
          });
      } else {
        window.prompt("Copiar enlace manualmente:", url);
      }
    } catch (err) {
      window.prompt("Copiar enlace manualmente:", url);
    }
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

          {/* Iframe detection notice */}
          {isIframe && !isInstalled && (
            <div className="p-4 bg-amber-600/10 border border-amber-500/20 text-amber-300 rounded-2xl space-y-3 font-sans">
              <div className="flex items-start gap-3">
                <HelpCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-xs text-amber-200">¿Estás en la Vista Previa de AI Studio?</p>
                  <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
                    Los navegadores <b>bloquean la instalación (PWA) de aplicaciones dentro de iframes (pantallas con marcos de edición)</b>. 
                  </p>
                  <p className="text-[11px] text-zinc-350 mt-2">
                    Para instalar SocioPrest en tu celular o PC de manera directa, tenés que entrar desde el enlace directo oficial de tu aplicación:
                  </p>
                  
                  {/* Robust select-all input box fallback */}
                  <div className="mt-2.5 p-2 bg-zinc-950/80 rounded-xl border border-zinc-805 text-center">
                    <input 
                      type="text" 
                      readOnly 
                      value={appUrl} 
                      onClick={(e) => (e.target as HTMLInputElement).select()}
                      className="w-full bg-transparent text-[10px] text-indigo-400 font-mono text-center focus:outline-none select-all border-none cursor-pointer"
                      title="Haz clic para seleccionar todo"
                    />
                    <p className="text-[9px] text-zinc-500 mt-1">💡 Toca o haz clic arriba para seleccionar y copiar manualmente</p>
                  </div>
                </div>
              </div>
              
              <div className="pt-1 flex flex-col sm:flex-row gap-2">
                <a 
                  href={appUrl} 
                  target="_blank" 
                  rel="noopener noreferrer"
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-600 text-zinc-950 rounded-xl text-[11px] font-black transition-all active:scale-[0.98] shadow-md shadow-amber-500/5 cursor-pointer text-center"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>ABRIR DIRECTO ↗️</span>
                </a>
                
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 bg-zinc-800 hover:bg-zinc-750 text-zinc-200 rounded-xl text-[11px] font-black border border-zinc-700 transition-all active:scale-[0.98] cursor-pointer text-center"
                >
                  {isCopied ? (
                    <>
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-450" />
                      <span>¡COPIADO!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-indigo-400" />
                      <span>COPIAR LINK</span>
                    </>
                  )}
                </button>
              </div>

              {/* QR Code Segment */}
              <div className="mt-3.5 p-4 bg-zinc-950/90 border border-zinc-850 rounded-2xl flex flex-col items-center text-center space-y-3">
                <p className="text-xs font-bold text-zinc-200">📲 Escaneá con tu celular para abrir al instante:</p>
                <div className="p-3 bg-white rounded-2xl shadow-inner inline-block">
                  <img 
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(appUrl)}`}
                    alt="Escanea el código QR de SocioPrest"
                    className="w-36 h-36 mx-auto object-contain shrink-0"
                  />
                </div>
                <p className="text-[10px] text-zinc-500 leading-normal max-w-xs">
                  Apuntá la cámara de tu celular aquí para abrir la aplicación. Desde Chrome o Safari vas a poder instalar SocioPrest de forma inmediata.
                </p>
              </div>
            </div>
          )}

          {/* In-App Browser notice (WhatsApp / Telegram / Instagram etc.) */}
          {isInAppBrowser && !isInstalled && !isIframe && (
            <div className="p-4 bg-indigo-950/40 border border-indigo-505/30 text-indigo-300 rounded-2xl space-y-3 font-sans">
              <div className="flex items-start gap-3">
                <HelpCircle className="w-5 h-5 text-indigo-450 shrink-0 mt-0.5" />
                <div>
                  <p className="font-bold text-xs text-indigo-200">¿Abriste SocioPrest desde WhatsApp o Telegram?</p>
                  <p className="text-[11px] text-zinc-400 mt-1 leading-relaxed">
                    Los chats <b>no permiten instalar aplicaciones</b> porque abrís el link "adentro" de WhatsApp. Para poder instalar SocioPrest en tu celular:
                  </p>
                  <ol className="list-decimal list-inside text-[11px] text-zinc-400 mt-2 space-y-1.5 leading-relaxed">
                    <li>Copiá el enlace de SocioPrest usando el botón de abajo.</li>
                    <li>Abrí el navegador <b>Google Chrome</b> (en celulares Android) o <b>Safari</b> (en celulares iPhone).</li>
                    <li>Pegá el enlace ahí. Desde Chrome o Safari vas a poder instalar la App en tu pantalla sin problemas.</li>
                  </ol>
                </div>
              </div>
              
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="w-full flex items-center justify-center gap-1.5 px-3 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[11px] font-black transition-all active:scale-[0.98] cursor-pointer"
                >
                  {isCopied ? (
                    <>
                      <CheckCircle className="w-3.5 h-3.5 text-emerald-400" />
                      <span>¡ENLACE COPIADO CON ÉXITO!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 text-white" />
                      <span>COPIAR ENLACE EN UN CLIC 📋</span>
                    </>
                  )}
                </button>
              </div>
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
                    <div className="space-y-3">
                      <button
                        type="button"
                        onClick={handleNativeInstall}
                        className="w-full flex items-center justify-center gap-2 px-5 py-3.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-2xl text-xs font-extrabold transition-all shadow-lg shadow-indigo-500/20 active:scale-[0.98] cursor-pointer"
                      >
                        <Download className="w-4 h-4 text-indigo-200 animate-bounce" />
                        <span>¡DESCARGAR E INSTALAR AHORA! 📲</span>
                      </button>
                      <p className="text-[10px] text-zinc-500 text-center">
                        💡 Este botón instalará SocioPrest de forma directa como aplicación nativa.
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <div className="p-4 bg-zinc-950/60 border border-zinc-850 rounded-2xl space-y-4 text-xs">
                        <div className="flex items-center gap-2 pb-2 border-b border-zinc-850">
                          <Chrome className="w-4 h-4 text-amber-500" />
                          <span className="text-xs text-zinc-400 font-bold">Instrucciones en Google Chrome / Android</span>
                        </div>

                        <div className="space-y-3">
                          <div className="flex gap-2.5 items-start">
                            <span className="w-4 h-4 bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-full flex items-center justify-center font-bold text-[10px] shrink-0">1</span>
                            <p className="text-zinc-300">
                              Hacé clic en el menú de <b>tres puntos (⋮)</b> en la esquina superior derecha de Chrome.
                            </p>
                          </div>

                          <div className="flex gap-2.5 items-start">
                            <span className="w-4 h-4 bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-full flex items-center justify-center font-bold text-[10px] shrink-0">2</span>
                            <p className="text-zinc-300">
                              Buscá la opción <b>"Instalar aplicación"</b> o <b>"Añadir a pantalla principal"</b>.
                            </p>
                          </div>

                          <div className="flex gap-2.5 items-start">
                            <span className="w-4 h-4 bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-full flex items-center justify-center font-bold text-[10px] shrink-0">3</span>
                            <p className="text-zinc-300">
                              Confirmá la instalación en la ventana flotante de tu celular para tener la app dedicada.
                            </p>
                          </div>
                        </div>
                      </div>

                      {/* Explicit troubleshooting panel for "Add" vs "Install" */}
                      <div className="p-4.5 bg-amber-500/5 border border-amber-500/20 rounded-2xl space-y-2.5 text-xs text-amber-200">
                        <p className="font-bold flex items-center gap-1.5 text-amber-300">
                          ⚠️ ¿Solo aparece "Agregar" o "Añadir" en vez de "Instalar"?
                        </p>
                        <p className="text-[11px] text-zinc-400 leading-relaxed">
                          Si los tres puntos solo te dejan "Agregar un acceso directo" común, se debe a que estás navegando dentro de la <b>Vista Previa/Iframe de Google AI Studio</b>.
                        </p>
                        <div className="bg-zinc-950/65 p-2.5 rounded-xl border border-zinc-850 text-[11px] text-zinc-300 space-y-1.5">
                          <p><b>Cómo solucionarlo fácil:</b></p>
                          <ol className="list-decimal list-inside space-y-1 text-zinc-450 text-[10px]">
                            <li>Oprimí el botón de arriba <b>"ABRIR DIRECTO ↗️"</b> o escaneá el código QR.</li>
                            <li>Eso abrirá la app limpia y real en tu Chrome del celular.</li>
                            <li>¡Allí, los tres puntos te mostrarán de inmediato la opción de <b>"Instalar aplicación"</b> real!</li>
                          </ol>
                        </div>
                      </div>

                      {/* Explicit Android APK Converter Guide for raw file downloaders */}
                      <div className="p-4 bg-zinc-950/70 border border-zinc-850 rounded-2xl space-y-3">
                        <div className="flex items-center gap-2 pb-1.5 border-b border-zinc-850">
                          <span className="text-xs font-bold text-amber-400 flex items-center gap-1.5">
                            🤖 ¿Querés un archivo .APK instalable tradicional?
                          </span>
                        </div>
                        <p className="text-[11px] text-zinc-400 leading-relaxed">
                          SocioPrest es capaz de funcionar como app de celular sin descargas pesadas desde tiendas. Pero si sí o sí necesitás un archivo instalable en formato <b>.APK</b> para compartir o enviar por WhatsApp, podés generarlo de manera 100% gratuita y automática en 1 minuto:
                        </p>
                        <div className="bg-zinc-900/60 p-2.5 rounded-xl border border-zinc-850 text-[10.5px] space-y-2 text-zinc-300">
                          <p className="text-[10px] text-indigo-400 uppercase tracking-wider font-extrabold">Pasos para crear tu APK:</p>
                          <div className="flex gap-2">
                            <span className="text-amber-500 shrink-0 font-bold">1.</span>
                            <p>Copiá tu enlace de arriba (<i>{appUrl}</i>).</p>
                          </div>
                          <div className="flex gap-2">
                            <span className="text-amber-500 shrink-0 font-bold">2.</span>
                            <p>Ingresá al convertidor gratuito en tu navegador: <a href="https://www.webintoapp.com" target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:underline font-bold">WebIntoApp.com ↗️</a> o <a href="https://www.pwabuilder.com" target="_blank" rel="noopener noreferrer" className="text-indigo-400 hover:underline font-bold">PWABuilder.com ↗️</a>.</p>
                          </div>
                          <div className="flex gap-2">
                            <span className="text-amber-500 shrink-0 font-bold">3.</span>
                            <p>Pegá tu enlace, poné el nombre "SocioPrest" y hacé clic en **"Generar APK"**. ¡Descargás el archivo e instalás de una!</p>
                          </div>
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
