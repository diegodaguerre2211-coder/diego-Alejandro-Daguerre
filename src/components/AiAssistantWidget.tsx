import React, { useState, useEffect, useRef } from 'react';
import { 
  Bot, 
  X, 
  Send, 
  Sparkles, 
  Trash2, 
  Copy, 
  Check, 
  MessageSquare,
  ArrowRight,
  TrendingUp,
  AlertTriangle,
  Calendar,
  Layers
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Timestamp } from 'firebase/firestore';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  timestamp: Date;
  action?: {
    type: 'create_loan';
    clientId: string;
    clientName: string;
    clientDni: string;
    amount: number;
    installmentsCount: number;
    interestRate: number;
    paymentFrequency: 'monthly' | 'weekly' | 'biweekly';
    startDate: string;
  } | null;
  proposalCompleted?: boolean;
}

const PRESETS = [
  {
    label: '📊 Resumen General',
    prompt: 'Dame un resumen rápido del negocio, total prestado, cobrado y cómo viene el rendimiento.',
    icon: TrendingUp
  },
  {
    label: '🚨 Deudores Atrasados',
    prompt: 'Decime quiénes tienen cuotas vencidas o deudas pendientes que estén atrasadas hoy.',
    icon: AlertTriangle
  },
  {
    label: '📅 Cuotas de este Mes',
    prompt: '¿Cuáles son las cuotas que vencen este mes y qué porcentaje se cobró?',
    icon: Calendar
  },
  {
    label: '⚖️ Saldos Pendientes',
    prompt: 'Contame quiénes son los deudores con mayor saldo pendiente de pago actual.',
    icon: Layers
  }
];

interface AiAssistantWidgetProps {
  onSaveLoan: (loanData: any) => Promise<void>;
}

export default function AiAssistantWidget({ onSaveLoan }: AiAssistantWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // Initialize with welcome message on mount
  useEffect(() => {
    const saved = localStorage.getItem('socioprest_ai_chat');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        const reconstituted = parsed.map((m: any) => ({
          ...m,
          timestamp: new Date(m.timestamp)
        }));
        setMessages(reconstituted);
        return;
      } catch (e) {
        console.warn("Failed to parse saved chat log, loaded default", e);
      }
    }

    setMessages([
      {
        id: 'welcome',
        role: 'assistant',
        text: '¡Hola! Soy tu asistente de Inteligencia Artificial para **SocioPrest** 🧉\n\n¿En qué te puedo ayudar hoy? Podés pedirme datos de cobros, quiénes están atrasados, reportes mensuales, o balances de un cliente. \n\n*¡Consultame lo que necesites!*',
        timestamp: new Date()
      }
    ]);
  }, []);

  // Sync with localStorage
  useEffect(() => {
    if (messages.length > 0) {
      localStorage.setItem('socioprest_ai_chat', JSON.stringify(messages));
    }
  }, [messages]);

  // Handle autoscroll
  useEffect(() => {
    if (isOpen) {
      setTimeout(() => {
        bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    }
  }, [messages, isOpen]);

  // Refocus input
  useEffect(() => {
    if (isOpen && !isLoading) {
      setTimeout(() => {
        inputRef.current?.focus();
      }, 150);
    }
  }, [isOpen, isLoading]);

  const handleSendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed || isLoading) return;

    const userMsg: Message = {
      id: `user_${Date.now()}`,
      role: 'user',
      text: trimmed,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setInputValue('');
    setIsLoading(true);

    try {
      const res = await fetch('/api/telegram/test-query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: trimmed })
      });

      if (!res.ok) {
        throw new Error('No se pudo conectar con el servidor de IA.');
      }

      const data = await res.json();
      const botResponseText = data.result || 'No obtuve una respuesta del agente.';
      const action = data.action || null;

      const assistantMsg: Message = {
        id: `assistant_${Date.now()}`,
        role: 'assistant',
        text: botResponseText,
        timestamp: new Date(),
        action: action
      };

      setMessages(prev => [...prev, assistantMsg]);
    } catch (err: any) {
      const errMsg: Message = {
        id: `err_${Date.now()}`,
        role: 'assistant',
        text: `⚠️ Disculpame, hubo un error de conexión al consultar al servidor de IA:\n\n*${err.message || 'Error Desconocido'}*\n\nPor favor, verifica que tengas configurada tu clave API de Gemini en la sección de secretos de la plataforma.`,
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputValue.trim()) return;
    handleSendMessage(inputValue);
  };

  const handleConfirmLoan = async (msg: Message) => {
    if (!msg.action || msg.proposalCompleted) return;

    try {
      const { clientId, clientName, clientDni, amount, installmentsCount, interestRate, paymentFrequency, startDate } = msg.action;

      // Calculate total amount with interest
      const totalAmountToPay = amount + (amount * interestRate / 100);
      const installmentVal = installmentsCount > 0 ? totalAmountToPay / installmentsCount : 0;
      
      // Calculate installments list
      const list = [];
      const baseDate = new Date(startDate + 'T12:00:00'); // clean parse to avoid TZ shift

      for (let i = 1; i <= installmentsCount; i++) {
        const dueDateObj = new Date(baseDate);
        if (paymentFrequency === 'weekly') {
          dueDateObj.setDate(dueDateObj.getDate() + (i - 1) * 7);
        } else if (paymentFrequency === 'biweekly') {
          dueDateObj.setDate(dueDateObj.getDate() + (i - 1) * 15);
        } else {
          dueDateObj.setMonth(dueDateObj.getMonth() + (i - 1));
        }
        
        list.push({
          number: i,
          amount: parseFloat(installmentVal.toFixed(2)),
          paidAmount: 0,
          status: 'pending' as const,
          dueDate: Timestamp.fromDate(dueDateObj),
          payments: []
        });
      }

      const finalDueDate = list[list.length - 1].dueDate;

      const loanData = {
        clientId,
        clientName,
        clientDni,
        amount,
        installmentsCount,
        interestRate,
        totalAmountToPay,
        totalPaid: 0,
        remainingAmount: totalAmountToPay,
        status: 'active' as const,
        startDate: Timestamp.fromDate(new Date(startDate + 'T12:00:00')),
        dueDate: finalDueDate,
        paymentFrequency,
        installments: list
      };

      await onSaveLoan(loanData);

      // Update message status to completed
      setMessages(prev => prev.map(m => m.id === msg.id ? { 
        ...m, 
        proposalCompleted: true,
        text: m.text + "\n\n✅ *¡Préstamo registrado con éxito en SocioPrest!*" 
      } : m));

    } catch (err: any) {
      alert("Error al guardar el préstamo: " + err.message);
    }
  };

  const handleClearHistory = () => {
    if (window.confirm('¿Seguro quieres vaciar la conversación con el asistente?')) {
      const baseWelcome: Message = {
        id: 'welcome',
        role: 'assistant',
        text: '¡Conversación vaciada! ¿En qué te puedo asesorar ahora con tus préstamos de SocioPrest? 🧉',
        timestamp: new Date()
      };
      setMessages([baseWelcome]);
      localStorage.removeItem('socioprest_ai_chat');
    }
  };

  const handleCopyText = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <>
      {/* Floating Toggle Button */}
      <div className="fixed bottom-6 right-6 z-[80]">
        <button
          id="ai-assistant-toggle-btn"
          onClick={() => setIsOpen(!isOpen)}
          className={`relative group p-4 rounded-full shadow-2xl flex items-center justify-center transition-all duration-300 active:scale-95 ${
            isOpen 
              ? 'bg-zinc-800 hover:bg-zinc-700 text-zinc-100 ring-2 ring-zinc-700' 
              : 'bg-gradient-to-tr from-indigo-600 via-indigo-600 to-violet-600 hover:from-indigo-500 hover:to-violet-500 text-white ring-4 ring-indigo-500/10'
          }`}
          title="Asistente de IA SocioPrest"
        >
          {/* Animated Glow when closed */}
          {!isOpen && (
            <span className="absolute inset-0 rounded-full animate-ping bg-indigo-500/20 pointer-events-none scale-105"></span>
          )}

          {isOpen ? (
            <X className="w-6 h-6" />
          ) : (
            <div className="flex items-center gap-1">
              <Bot className="w-6 h-6 animate-pulse" />
              <div className="max-w-0 overflow-hidden group-hover:max-w-24 transition-all duration-500 ease-in-out">
                <span className="text-[11px] font-bold uppercase tracking-wider pl-1 pr-1.5 whitespace-nowrap">IA Copiloto</span>
              </div>
            </div>
          )}
        </button>
      </div>

      {/* Expandable Chat Panel */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            id="ai-assistant-panel"
            initial={{ opacity: 0, y: 40, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 40, scale: 0.92 }}
            transition={{ type: 'spring', damping: 20, stiffness: 220 }}
            className="fixed bottom-24 right-5 sm:right-6 z-[80] w-[370px] sm:w-[410px] max-w-[calc(100vw-2.5rem)] h-[570px] max-h-[82vh] flex flex-col bg-zinc-950/98 border border-zinc-800 rounded-3xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-hidden"
          >
            {/* Top Header Card */}
            <div className="p-4 bg-gradient-to-r from-zinc-900/90 to-indigo-950/45 border-b border-zinc-800/80 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 flex items-center justify-center shadow-inner">
                  <Bot className="w-5 h-5 animate-pulse" />
                </div>
                <div>
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-[13px] font-bold text-zinc-100 font-sans tracking-wide">
                      Copiloto IA SocioPrest
                    </h4>
                    <span className="flex h-1.5 w-1.5 rounded-full bg-emerald-500 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    </span>
                  </div>
                  <p className="text-[10px] text-zinc-400">Analista en tiempo real de tu cartera de préstamos</p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                {messages.length > 1 && (
                  <button
                    onClick={handleClearHistory}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 transition"
                    title="Vaciar Chat"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  onClick={() => setIsOpen(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Message Area */}
            <div className="flex-1 overflow-y-auto p-4 space-y-4 scrollbar-thin scrollbar-thumb-zinc-800 scrollbar-track-transparent">
              {messages.map((msg) => {
                const isUser = msg.role === 'user';
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div className="flex items-center gap-1 mb-1">
                      <span className="text-[9px] text-zinc-500">
                        {isUser ? 'Vos' : 'Asistente IA'} • {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>

                    <div className="relative group max-w-[88%] space-y-2">
                      <div
                        className={`p-3.5 rounded-2xl text-[12.5px] leading-relaxed whitespace-pre-line shadow-sm border ${
                          isUser
                            ? 'bg-gradient-to-br from-indigo-600 to-indigo-700 border-indigo-500 text-zinc-50 rounded-tr-none'
                            : msg.id.startsWith('err_')
                            ? 'bg-red-950/20 border-red-500/30 text-rose-300 rounded-tl-none'
                            : 'bg-zinc-900/90 border-zinc-800 text-zinc-250 rounded-tl-none'
                        }`}
                      >
                        {msg.text}
                      </div>

                      {/* Interactive Loan Proposal Card */}
                      {!isUser && msg.action && msg.action.type === 'create_loan' && (
                        <div className="p-4 bg-zinc-900 border border-indigo-500/30 rounded-2xl space-y-3 shadow-md">
                          <div className="flex items-center gap-2 text-indigo-400 font-bold text-xs uppercase tracking-wider">
                            <Sparkles className="w-4 h-4 text-emerald-400" />
                            Propuesta de Préstamo
                          </div>
                          
                          <div className="grid grid-cols-2 gap-2 text-[11px] text-zinc-300 border-b border-zinc-800/80 pb-2.5">
                            <div>
                              <span className="text-zinc-500 block">Cliente:</span>
                              <span className="font-semibold text-zinc-200">{msg.action.clientName}</span>
                            </div>
                            <div>
                              <span className="text-zinc-500 block">DNI:</span>
                              <span className="font-mono text-zinc-200">{msg.action.clientDni}</span>
                            </div>
                            <div>
                              <span className="text-zinc-500 block">Capital:</span>
                              <span className="font-bold text-emerald-400 font-mono text-xs">${msg.action.amount.toLocaleString('es-AR')}</span>
                            </div>
                            <div>
                              <span className="text-zinc-500 block">Cuotas:</span>
                              <span className="font-bold text-indigo-400 font-mono">
                                {msg.action.installmentsCount} ({msg.action.paymentFrequency === 'weekly' ? 'Semanales' : msg.action.paymentFrequency === 'biweekly' ? 'Quincenales' : 'Mensuales'})
                              </span>
                            </div>
                            <div>
                              <span className="text-zinc-500 block">Tasa de Interés:</span>
                              <span className="font-bold text-orange-400 font-mono">{msg.action.interestRate}%</span>
                            </div>
                            <div>
                              <span className="text-zinc-500 block">Total a Devolver:</span>
                              <span className="font-bold text-amber-400 font-mono text-xs">
                                ${(msg.action.amount + (msg.action.amount * msg.action.interestRate / 100)).toLocaleString('es-AR')}
                              </span>
                            </div>
                          </div>

                          {msg.proposalCompleted ? (
                            <div className="flex items-center gap-1.5 justify-center py-1.5 px-3 bg-emerald-500/15 border border-emerald-500/20 text-emerald-400 rounded-xl text-xs font-bold font-sans">
                              <Check className="w-4 h-4" /> Préstamo Creado Exitosamente
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 pt-0.5 justify-end">
                              <button
                                onClick={() => {
                                  setMessages(prev => prev.map(m => m.id === msg.id ? { 
                                    ...m, 
                                    proposalCompleted: true, 
                                    text: m.text + "\n\n❌ *Propuesta de préstamo cancelada.*" 
                                  } : m));
                                }}
                                className="px-2.5 py-1.5 text-[11px] font-semibold text-zinc-400 hover:text-rose-400 rounded-xl transition"
                              >
                                Rechazar
                              </button>
                              <button
                                onClick={() => handleConfirmLoan(msg)}
                                className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-[11px] px-3.5 py-2 rounded-xl transition active:scale-95 flex items-center gap-1.5 shadow-md"
                              >
                                <Check className="w-4 h-4" /> Confirmar Préstamo
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Floating hover copy button for bot responses */}
                      {!isUser && !msg.id.startsWith('err_') && (
                        <button
                          onClick={() => handleCopyText(msg.text, msg.id)}
                          className="absolute -right-7 bottom-1 p-1 rounded bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white opacity-0 group-hover:opacity-100 transition duration-150"
                          title="Copiar respuesta"
                        >
                          {copiedId === msg.id ? (
                            <Check className="w-3 h-3 text-emerald-400" />
                          ) : (
                            <Copy className="w-3 h-3" />
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Bot Typing Indicator */}
              {isLoading && (
                <div className="flex flex-col items-start">
                  <div className="flex items-center gap-1 mb-1">
                    <span className="text-[9px] text-zinc-500">Asistente IA está analizando la base de datos...</span>
                  </div>
                  <div className="p-3.5 bg-zinc-900/90 border border-zinc-800 rounded-2xl rounded-tl-none flex items-center gap-1">
                    <div className="w-2 h-2 rounded-full bg-indigo-500 animate-[bounce_1.4s_infinite_100ms]" />
                    <div className="w-2 h-2 rounded-full bg-indigo-500 animate-[bounce_1.4s_infinite_200ms]" />
                    <div className="w-2 h-2 rounded-full bg-indigo-500 animate-[bounce_1.4s_infinite_300ms]" />
                  </div>
                </div>
              )}
              <div ref={bottomRef} />
            </div>

            {/* Quick Presets Scroll list */}
            {messages.length <= 2 && !isLoading && (
              <div className="px-4 py-2 bg-zinc-950 border-t border-zinc-900 shrink-0">
                <p className="text-[9px] font-bold uppercase tracking-widest text-indigo-400 mb-1.5 flex items-center gap-1">
                  <Sparkles className="w-3 h-3" />
                  Sugerencias Rápidas
                </p>
                <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none snap-x mask-gradient">
                  {PRESETS.map((preset, idx) => {
                    const Icon = preset.icon;
                    return (
                      <button
                        key={idx}
                        onClick={() => handleSendMessage(preset.prompt)}
                        className="snap-start flex items-center gap-1.5 px-3 py-2 bg-zinc-900 border border-zinc-800/80 hover:border-indigo-500 hover:bg-zinc-850 text-zinc-300 hover:text-indigo-200 rounded-xl text-[11px] font-medium transition whitespace-nowrap active:scale-95 shrink-0"
                      >
                        <Icon className="w-3.5 h-3.5 text-indigo-400" />
                        {preset.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Footer Form */}
            <form
              onSubmit={handleSubmitForm}
              className="p-3 bg-zinc-950 border-t border-zinc-850 flex items-center gap-2 shrink-0"
            >
              <input
                ref={inputRef}
                type="text"
                placeholder="Preguntale lo que quieras al asistente..."
                value={inputValue}
                onChange={(e) => setInputValue(e.target.value)}
                disabled={isLoading}
                className="flex-1 px-4 py-2.5 bg-zinc-900 border border-zinc-800 rounded-xl text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-indigo-500 transition disabled:opacity-50"
              />
              <button
                type="submit"
                disabled={!inputValue.trim() || isLoading}
                className="p-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:hover:bg-indigo-600 text-white rounded-xl shadow transition active:scale-95 flex items-center justify-center shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
