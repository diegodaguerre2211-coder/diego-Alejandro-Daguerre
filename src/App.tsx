import React, { useState, useEffect } from 'react';
import { auth, db, signIn, logOut } from './firebase';
import { onAuthStateChanged, User } from 'firebase/auth';
import { doc, setDoc, getDoc, serverTimestamp } from 'firebase/firestore';
import { 
  LogOut, 
  Sun,
  Moon,
  Landmark,
  AlertCircle
} from 'lucide-react';
import { motion } from 'motion/react';
import Dashboard from './components/Dashboard';
import ClientRegistrationForm from './components/ClientRegistrationForm';
import firebaseConfig from '../firebase-applet-config.json';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window !== 'undefined') {
      return (localStorage.getItem('theme') as 'light' | 'dark') || 'dark';
    }
    return 'dark';
  });

  useEffect(() => {
    const root = window.document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'dark' ? 'light' : 'dark');
  };

  useEffect(() => {
    const cachedUser = localStorage.getItem('offline_user_session');
    if (cachedUser) {
      setUser(JSON.parse(cachedUser));
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser) {
        // Ensure user profile exists
        const userRef = doc(db, 'users', currentUser.uid);
        const userSnap = await getDoc(userRef);
        if (!userSnap.exists()) {
          try {
            await setDoc(userRef, {
              uid: currentUser.uid,
              displayName: currentUser.displayName,
              email: currentUser.email,
              photoURL: currentUser.photoURL,
              createdAt: serverTimestamp(),
            });
          } catch (error) {
            console.error("Error creating user profile:", error);
          }
        }
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const signInOffline = () => {
    const offlineUser = {
      uid: 'offline_user_99',
      displayName: 'Usuario Invitado (Modo Demo)',
      email: 'invitado@socioprest.local',
      photoURL: '',
    } as any;
    localStorage.setItem('offline_user_session', JSON.stringify(offlineUser));
    setUser(offlineUser);
  };

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signIn();
    } catch (error: any) {
      console.error("Firebase Sign In Error:", error);
      const errorMsg = error?.message || String(error);
      const errorCode = error?.code || '';
      
      const isApiKeyInvalid = errorCode.includes('api-key-not-valid') || errorMsg.includes('api-key-not-valid');
      
      if (
        errorCode === 'auth/popup-blocked' || 
        errorCode === 'auth/cancelled-popup-request' || 
        errorMsg.includes('popup-blocked') || 
        errorMsg.includes('cancelled') || 
        errorMsg.includes('assertion') ||
        errorMsg.includes('closed')
      ) {
        setAuthError('popup_blocked');
      } else if (isApiKeyInvalid) {
        setAuthError('placeholder_credentials');
      } else {
        setAuthError(errorMsg);
      }
    }
  };

  const handleLogOut = async () => {
    localStorage.removeItem('offline_user_session');
    setUser(null);
    try {
      await logOut();
    } catch (e) {
      console.warn("Firebase sign out failed/unsupported:", e);
    }
  };

  const isPublicRegistration = typeof window !== 'undefined' && 
    (window.location.search.includes('registro=true') || 
     window.location.hash.includes('registro=true') || 
     window.location.hash.includes('/registro') || 
     window.location.pathname.includes('/registro'));

  if (isPublicRegistration) {
    return <ClientRegistrationForm theme={theme} />;
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-zinc-950 text-indigo-500">
        <motion.div 
          animate={{ rotate: 360 }}
          transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
          className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full"
        />
      </div>
    );
  }

  if (!user) {
    const isPlaceholderConfig = firebaseConfig.apiKey === 'remixed-api-key' || !firebaseConfig.apiKey;

    return (
      <div className="flex flex-col items-center justify-center min-h-screen bg-zinc-950 p-4 text-center relative overflow-hidden transition-colors duration-300 text-white font-sans">
        {/* Background Gradients */}
        <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
          <div className="absolute -top-1/4 -left-1/4 w-[80%] h-[80%] bg-indigo-600/15 rounded-full blur-[120px]" />
          <div className="absolute -bottom-1/4 -right-1/4 w-[80%] h-[80%] bg-fuchsia-600/15 rounded-full blur-[120px]" />
        </div>

        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.5 }}
          className="max-w-md w-full bg-zinc-900/60 backdrop-blur-2xl p-8 sm:p-12 border border-zinc-800 rounded-[48px] shadow-2xl relative z-10"
        >
          <div className="w-20 h-20 bg-gradient-to-br from-indigo-500 to-fuchsia-500 rounded-[32px] flex items-center justify-center mx-auto mb-8 shadow-2xl shadow-indigo-500/20">
            <Landmark className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-4xl font-bold tracking-tight mb-4 text-white font-display">SocioPrest</h1>
          <p className="text-zinc-400 mb-8 leading-relaxed text-sm">
            Portal interactivo para prestamistas. Gestione sus clientes, planifique cobros en cuotas con interés variable, registre pagos parciales y tenga absoluto control del saldo acumulado en tiempo real.
          </p>

          {isPlaceholderConfig && !authError && (
            <div className="mb-6 bg-amber-500/10 border border-amber-550/35 text-amber-300/90 p-4 rounded-2xl text-xs text-left space-y-2">
              <p className="font-extrabold text-sm text-amber-400 flex items-center gap-1.5 ring-offset-zinc-950">
                <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
                <span>Modo Local Activado</span>
              </p>
              <div className="space-y-1.5 leading-relaxed text-zinc-350">
                <p>Las credenciales de Firebase en el archivo <code className="font-mono text-zinc-200 bg-zinc-950 px-1.5 py-0.5 rounded text-[10px]">firebase-applet-config.json</code> son marcadores de posición temporales.</p>
                <p className="font-semibold text-white pt-1">¿Cómo habilitar base de datos en la nube?</p>
                <p>Escribe <span className="font-bold text-white bg-zinc-950/80 px-1.5 py-0.5 rounded border border-zinc-800">"Configurar Firebase"</span> en tu panel de chat derecho para que el asistente autoprovisone una base de datos segura de forma gratuita.</p>
              </div>
            </div>
          )}

          {authError && (
            <div className="mb-6 bg-rose-500/10 border border-rose-500/30 text-rose-350 p-4 rounded-2xl text-xs text-left space-y-2">
              <p className="font-extrabold text-sm text-rose-450 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-rose-405 shrink-0" />
                <span>{authError === 'placeholder_credentials' ? 'Firebase sin configurar' : '⚠️ Error de Autenticación'}</span>
              </p>
              {authError === 'popup_blocked' ? (
                <div className="space-y-1.5 leading-relaxed text-zinc-355">
                  <p>La seguridad de tu navegador o del iframe de AI Studio ha bloqueado la ventana emergente de Google Sign-In.</p>
                  <p className="font-bold text-white pt-1">¿Cómo solucionarlo?</p>
                  <ul className="list-decimal pl-4 space-y-1 text-zinc-300/90">
                    <li>Haz clic en el botón <strong className="text-zinc-100">"Open in new tab"</strong> en la esquina superior derecha del panel para ejecutar la aplicación a pantalla completa.</li>
                    <li>O bien haz clic abajo en <strong className="text-indigo-305 font-bold">"Modo Demo (Sin Firebase)"</strong> para ingresar instantáneamente de modo offline.</li>
                  </ul>
                </div>
              ) : authError === 'placeholder_credentials' || isPlaceholderConfig ? (
                <div className="space-y-1.5 leading-relaxed text-zinc-355 text-zinc-300">
                  <p>La aplicación no puede validar la clave de API remota por usar valores de prueba.</p>
                  <p className="font-semibold text-white pt-1">Opciones disponibles:</p>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>Coloca credenciales válidas en <span className="font-mono text-zinc-100 bg-zinc-950 px-1 py-0.5 rounded text-[10px]">firebase-applet-config.json</span>.</li>
                    <li>O simplemente haz clic abajo en el botón <strong className="text-emerald-400 font-bold">"Modo Demo"</strong> para probar la app localmente de inmediato sin requerir configuración.</li>
                  </ul>
                </div>
              ) : (
                <p className="leading-relaxed">{authError}</p>
              )}
            </div>
          )}

          <button
            onClick={handleGoogleSignIn}
            className="w-full py-4 bg-white hover:bg-zinc-100 text-zinc-950 rounded-2xl font-bold transition-all active:scale-[0.98] flex items-center justify-center gap-4 shadow-xl text-sm outline-none cursor-pointer"
          >
            <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5 animate-pulse" />
            Acceder con Google
          </button>

          <div className="relative flex py-3 items-center">
            <div className="flex-grow border-t border-zinc-850"></div>
            <span className="flex-shrink mx-4 text-xs font-bold text-zinc-550 uppercase tracking-widest">o bien</span>
            <div className="flex-grow border-t border-zinc-850"></div>
          </div>

          <button
            onClick={signInOffline}
            type="button"
            className="w-full py-4 bg-zinc-850 hover:bg-zinc-800 text-white rounded-2xl font-bold transition-all active:scale-[0.98] flex items-center justify-center gap-2.5 shadow-xl text-sm border border-zinc-750 outline-none cursor-pointer"
          >
            Modo Demo (Sin Firebase) 🚀
          </button>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-white font-sans selection:bg-indigo-100 selection:text-indigo-900 transition-colors duration-300">
      {/* Top Navigation Frame bar */}
      <nav className="border-b border-zinc-200 dark:border-zinc-900 bg-white/80 dark:bg-zinc-950/80 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 bg-gradient-to-br from-indigo-500 to-fuchsia-500 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-500/10">
              <Landmark className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-bold tracking-tight text-zinc-900 dark:text-white font-display">SocioPrest</span>
            <span className="hidden sm:inline-block text-[10px] font-bold text-zinc-500 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-900 px-2 py-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-900/50">PRO v1.2</span>
          </div>

          <div className="flex items-center gap-4">
            <div className="flex items-center gap-2 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-805 px-3 py-1.5 rounded-2xl">
              <img 
                src={user.photoURL || `https://ui-avatars.com/api/?name=${encodeURIComponent(user.displayName || '')}&background=random`} 
                alt="" 
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded-full border border-zinc-200 dark:border-zinc-800" 
              />
              <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300 max-w-[120px] truncate hidden sm:inline-block">
                {user.displayName}
              </span>
            </div>

            <button 
              onClick={toggleTheme}
              className="p-2.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-800 rounded-xl text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white transition cursor-pointer"
              title={theme === 'dark' ? 'Modo Claro' : 'Modo Oscuro'}
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            <button 
              onClick={handleLogOut}
              className="p-2.5 bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-red-50 dark:hover:bg-red-950/20 rounded-xl text-zinc-600 dark:text-zinc-400 hover:text-red-500 transition cursor-pointer"
              title="Cerrar sesión"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </nav>

      {/* Main viewport */}
      <main className="p-2.5 sm:p-6">
        <Dashboard user={user} theme={theme} />
      </main>
    </div>
  );
}
