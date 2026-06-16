import React, { useState, useEffect } from 'react';
import { 
  Bot, 
  Sparkles, 
  CheckCircle, 
  AlertCircle, 
  HelpCircle, 
  Key, 
  Link2, 
  Volume2, 
  MessageSquare, 
  ArrowRight,
  RefreshCw,
  Mic,
  Copy
} from 'lucide-react';
import { motion } from 'motion/react';

export default function AiAgentTab() {
  const [token, setToken] = useState('');
  const [loadingConfig, setLoadingConfig] = useState(true);
  const [isConfigured, setIsConfigured] = useState(false);
  const [savedTokenMasked, setSavedTokenMasked] = useState('');
  const [statusMessage, setStatusMessage] = useState<{ type: 'success' | 'error' | 'info'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [testQuery, setTestQuery] = useState('');
  const [testResult, setTestResult] = useState('');
  const [testing, setTesting] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  useEffect(() => {
    fetchConfig();
  }, []);

  const fetchConfig = async () => {
    try {
      setLoadingConfig(true);
      const res = await fetch('/api/telegram/config');
      if (!res.ok) throw new Error('Error al conectar con la API de configuración');
      const data = await res.json();
      if (data.configured) {
        setIsConfigured(true);
        setSavedTokenMasked(data.botToken);
      } else {
        setIsConfigured(false);
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoadingConfig(false);
    }
  };

  const handleSaveToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token.trim()) return;

    // Check if the user entered a username instead of a Token
    const trimmedToken = token.trim();
    if (trimmedToken.startsWith('@') || !trimmedToken.includes(':') || trimmedToken.length < 25) {
      setStatusMessage({
        type: 'error',
        text: '⚠️ ¡Error de formato! Ingresaste un nombre de bot (ej: Cobranza_pres_bot) o un texto inválido. Recordá que BotFather te da un Token largo que tiene números, letras y dos puntos (ej: 123456789:ABCdefGhIJKlmNoPQRsTuvWxYz). Por favor copiá y pegá ese Token completo.'
      });
      return;
    }

    try {
      setSaving(true);
      setStatusMessage(null);
      
      const res = await fetch('/api/telegram/setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ botToken: trimmedToken })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Ocurrió un error al vincular el bot.');

      setStatusMessage({
        type: 'success',
        text: '¡Bot de Telegram vinculado con SocioPrest con éxito! Ya podés abrir Telegram, buscar tu bot y enviarle mensajes o notas de voz.'
      });
      setIsConfigured(true);
      setToken('');
      fetchConfig();
    } catch (err: any) {
      setStatusMessage({
        type: 'error',
        text: err.message || 'Error de conexión con el servidor.'
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTestQuery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testQuery.trim() || testing) return;

    try {
      setTesting(true);
      setTestResult('');
      const res = await fetch('/api/telegram/webhook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: {
            chat: { id: 99999 }, // Demo chat id
            text: testQuery.trim(),
            from: { first_name: 'Administrador' }
          }
        })
      });

      // Simple wait or fallback; because webhook responds immediately 200, we create a simulator
      // But let's also provide a direct test query runner for the UI:
      const queryRes = await fetch('/api/telegram/test-query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: testQuery.trim() })
      });
      const queryData = await queryRes.json();
      
      if (!queryRes.ok) throw new Error(queryData.error || 'Error al procesar la simulación.');
      setTestResult(queryData.result || 'No se recibió respuesta.');
    } catch (err: any) {
      setTestResult(`⚠️ Error: ${err.message}`);
    } finally {
      setTesting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      
      {/* Configuration & Bot linking panel */}
      <div className="lg:col-span-7 space-y-6">
        <div className="bg-zinc-950 p-5 sm:p-6 rounded-3xl border border-zinc-850 shadow-xl space-y-5">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-indigo-600/10 border border-indigo-500/20 text-indigo-400">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-zinc-100 flex items-center gap-1.5">
                Vincular Agente de IA para Telegram
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 uppercase tracking-widest font-extrabold">
                  Beta
                </span>
              </h3>
              <p className="text-xs text-zinc-400">Manejá tu negocio por voz o texto desde tu celular sin entrar a la app.</p>
            </div>
          </div>

          {loadingConfig ? (
            <div className="p-6 flex items-center justify-center gap-2 text-sm text-zinc-400">
              <RefreshCw className="w-4 h-4 animate-spin text-indigo-500" />
              Cargando estado del agente...
            </div>
          ) : (
            <div className="space-y-4">
              {isConfigured ? (
                <div className="p-4 bg-emerald-950/20 border border-emerald-500/20 rounded-2xl space-y-3">
                  <div className="flex items-start gap-2.5 text-xs text-emerald-300">
                    <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-bold">¡Tu Agente de IA está activo y conectado!</p>
                      <p className="text-[11px] text-zinc-400 mt-1">
                        Token activo: <code className="bg-zinc-900/80 px-1.5 py-0.5 rounded font-mono text-zinc-300 text-[10px]">{savedTokenMasked}</code>
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="p-4 bg-yellow-600/10 border border-yellow-500/20 rounded-2xl flex items-start gap-2.5 text-xs text-yellow-300">
                  <AlertCircle className="w-4 h-4 text-yellow-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold">Bot desvinculado o inactivo</p>
                    <p className="text-[11px] text-zinc-400 mt-0.5">Sigue los pasos de la derecha para crear y enlazar tu propio bot en un minuto.</p>
                  </div>
                </div>
              )}

              <form onSubmit={handleSaveToken} className="space-y-3.5">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-zinc-300 flex items-center gap-1.5">
                    <Key className="w-3.5 h-3.5 text-indigo-400" />
                    Telegram Bot Token (HTTP API Token)
                  </label>
                  <input
                    type="password"
                    placeholder="Ej. 123456789:ABCdefGhIJKlmNoPQRsTuvWxYz..."
                    value={token}
                    onChange={(e) => setToken(e.target.value)}
                    className="w-full px-4 py-3 bg-zinc-900/95 border border-zinc-800 rounded-2xl text-xs text-zinc-200 placeholder-zinc-500 focus:outline-none focus:border-indigo-500 transition-all font-mono"
                    disabled={saving}
                  />
                </div>

                <button
                  type="submit"
                  disabled={saving || !token.trim()}
                  className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold rounded-2xl text-xs flex items-center justify-center gap-2 transition active:scale-98 shadow-md"
                >
                  {saving ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      Vinculando con Telegram...
                    </>
                  ) : (
                    <>
                      <Link2 className="w-4 h-4" />
                      Guardar y Vincular Bot
                    </>
                  )}
                </button>
              </form>

              {statusMessage && (
                <div className={`p-3.5 rounded-2xl text-xs flex gap-2.5 border ${
                  statusMessage.type === 'success' 
                    ? 'bg-emerald-950/30 border-emerald-500/20 text-emerald-400' 
                    : 'bg-red-950/30 border-red-500/20 text-red-400'
                }`}>
                  {statusMessage.type === 'success' ? (
                    <CheckCircle className="w-4 h-4 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 shrink-0" />
                  )}
                  <span className="leading-normal">{statusMessage.text}</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Dynamic Simulator / Console Panel */}
        {isConfigured && (
          <div className="bg-zinc-950 p-5 sm:p-6 rounded-3xl border border-zinc-850 shadow-xl space-y-4">
            <h4 className="text-xs font-bold text-zinc-100 uppercase tracking-wider flex items-center gap-1.5 font-mono">
              <span className="w-2 h-2 rounded-full bg-emerald-500 blink inline-block"></span>
              Simulador del Agente de Inteligencia Artificial (Pruebas)
            </h4>
            
            <form onSubmit={handleTestQuery} className="flex gap-2">
              <input
                type="text"
                placeholder="Escribí una orden ej: ¿Quién me debe del mes pasado?"
                value={testQuery}
                onChange={(e) => setTestQuery(e.target.value)}
                className="flex-1 px-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-zinc-300 placeholder-zinc-500 focus:outline-none focus:border-indigo-500 transition font-sans"
                disabled={testing}
              />
              <button
                type="submit"
                disabled={testing || !testQuery.trim()}
                className="px-4 py-2.5 bg-indigo-600/10 hover:bg-indigo-600 text-indigo-400 hover:text-white border border-indigo-500/20 text-xs font-bold rounded-xl transition active:scale-95 shrink-0"
              >
                {testing ? 'Procesando...' : 'Consultar'}
              </button>
            </form>

            {testResult && (
              <div className="bg-zinc-900/60 p-4 rounded-2xl border border-zinc-850 space-y-2">
                <div className="flex items-center gap-1.5 text-[10px] font-bold text-indigo-400 uppercase tracking-widest font-mono">
                  <Bot className="w-3.5 h-3.5" />
                  Respuesta de la IA:
                </div>
                <p className="text-xs text-zinc-300 leading-relaxed whitespace-pre-line">{testResult}</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Instructions on how to build a bot in BotFather */}
      <div className="lg:col-span-5 space-y-6">
        <div className="bg-zinc-950 p-5 sm:p-6 rounded-3xl border border-zinc-850 shadow-xl space-y-4">
          <h4 className="text-xs font-bold text-zinc-200 uppercase tracking-widest flex items-center gap-1.5">
            <HelpCircle className="w-4 h-4 text-indigo-400" />
            ¿Cómo crear tu Bot gratis? En 1 minuto:
          </h4>
          
          <div className="space-y-4">
            {/* Step 1 */}
            <div className="flex gap-3 text-xs leading-normal">
              <div className="w-5 h-5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-[10px] shrink-0">
                1
              </div>
              <div className="text-zinc-400">
                Entrá a Telegram y busca a <a href="https://t.me/BotFather" target="_blank" rel="noreferrer" className="text-indigo-400 font-semibold underline hover:text-indigo-300">@BotFather</a> (la cuenta oficial de Telegram con tilde azul).
              </div>
            </div>

            {/* Step 2 */}
            <div className="flex gap-3 text-xs leading-normal">
              <div className="w-5 h-5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-[10px] shrink-0">
                2
              </div>
              <div className="text-zinc-400">
                Mandale el mensaje <code className="bg-zinc-900 px-1 py-0.5 rounded text-zinc-200 text-[11px] font-mono">/newbot</code>.
              </div>
            </div>

            {/* Step 3 */}
            <div className="flex gap-3 text-xs leading-normal">
              <div className="w-5 h-5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-[10px] shrink-0">
                3
              </div>
              <div className="text-zinc-400">
                Escribí el nombre público para tu bot y después su usuario único terminado en <code className="bg-zinc-900 px-1 text-zinc-300">bot</code> (ej: <span className="text-zinc-300 italic">Cobranza_pres_bot</span>).
              </div>
            </div>

            {/* Step 4 */}
            <div className="flex gap-3 text-xs leading-normal">
              <div className="w-5 h-5 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center font-bold text-[10px] shrink-0">
                4
              </div>
              <div className="text-zinc-400">
                <span className="font-bold text-yellow-400">¡Muy importante!</span> No uses el nombre de usuario (sin @) para conectar. Copia el <span className="text-indigo-400 font-bold">API Token</span> largo que te da BotFather (ejemplo: <code className="bg-zinc-900 px-1 text-zinc-300 text-[10px]">123456789:ABCdefGhI...</code>) y pegalo a la izquierda.
              </div>
            </div>
          </div>
        </div>

        {/* Commands and capabilities info card */}
        <div className="bg-indigo-600/5 border border-indigo-500/15 p-5 rounded-3xl space-y-4">
          <div className="flex items-center gap-2 text-indigo-400">
            <Sparkles className="w-4 h-4" />
            <h5 className="font-bold text-xs uppercase tracking-wider">¿Qué cosas le podés pedir al Bot?</h5>
          </div>
          
          <ul className="space-y-2.5 text-xs text-zinc-400">
            <li className="flex items-start gap-2">
              <MessageSquare className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
              <span>
                <b className="text-zinc-300 font-semibold block">Preguntarle saldos particulares</b>
                <i>"¿Cuánto debe Jesica Destefano este mes?"</i> o <i>"¿Cuánto le falta por pagar a Diego?"</i>
              </span>
            </li>
            
            <li className="flex items-start gap-2">
              <Mic className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
              <span>
                <b className="text-zinc-300 font-semibold block">Mapear moras y deudores</b>
                <i>"Decime quiénes tienen deudas pendientes del mes pasado"</i> u <i>"¿Quién está atrasado hoy?"</i>
              </span>
            </li>

            <li className="flex items-start gap-2">
              <Volume2 className="w-3.5 h-3.5 text-zinc-500 shrink-0 mt-0.5" />
              <span>
                <b className="text-zinc-300 font-semibold block">¡Comandos por Voz!</b>
                Mandale audios o notas de voz grabadas directamente desde tu chat. La IA los procesará nativamente.
              </span>
            </li>
          </ul>
        </div>
      </div>

    </div>
  );
}
