import React, { useState } from 'react';
import { 
  X, 
  Send, 
  Copy, 
  Check, 
  Sparkles, 
  HelpCircle,
  FileText,
  User,
  Phone
} from 'lucide-react';

interface RequirementsModalProps {
  initialName?: string;
  initialPhone?: string;
  onClose: () => void;
}

export default function RequirementsModal({ initialName = '', initialPhone = '', onClose }: RequirementsModalProps) {
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [copied, setCopied] = useState(false);

  // Default well-crafted layout for WhatsApp requirements copy
  const defaultRequirementsText = (recipientName: string) => {
    const greeting = recipientName.trim() ? `¡Hola ${recipientName.trim()}! 👋` : '¡Hola! 👋';
    return `${greeting} Muchas gracias por tu consulta. 

Aquí te dejamos los detalles y condiciones para solicitar tu préstamo rápido con nosotros:

💵 *Monto disponible:* De $10.000 a $100.000
🗓️ *Plazo de devolución:* De 1 a 4 cuotas fijas
🏠 *Entrega garantizada:* Dinero en mano en tu domicilio
📲 *Medios de Pago cómodos:* Mercado Pago o Pago Fácil

-----------------------------------------
📋 *¿Qué necesitás para iniciar la aprobación?*
-----------------------------------------
Por favor, envianos fotos bien legibles de:
🪪 *Tu DNI* (Frente, dorso y una foto tipo selfie/perfil para validación)
📑 *Un Impuesto o Servicio* (Luz, gas, agua, internet, etc. para verificar domicilio)
🧾 *Los últimos 3 recibos de sueldo, Pensión o Monotributo*
📧 *Tu correo electrónico (Email)*
🌐 *Tu usuario o enlace de Facebook*
👥 *Detalles de tu Grupo Familiar* (Nombres, relación y quiénes conviven con vos)

📩 ¡Envianos esta documentación para evaluar el préstamo! 📲💸`;
  };

  const [customText, setCustomText] = useState(defaultRequirementsText(name));

  // Sync custom text if name changes, but only if they haven't manually edited everything or we want to provide fallback helper
  const handleNameChange = (newName: string) => {
    setName(newName);
    // If name changes, we can re-evaluate the text to personalize the header
    setCustomText(defaultRequirementsText(newName));
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(customText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy text: ', err);
    }
  };

  const handleSendWhatsApp = () => {
    // Sanitize phone number: remove non-digits
    let cleanPhone = phone.replace(/\D/g, '');
    
    // Auto prefix if starts with regional details or common local patterns
    if (cleanPhone.length === 10 && !cleanPhone.startsWith('54')) {
      // Common Argentine 10-digit cellphone (without 54 prefix)
      cleanPhone = `549${cleanPhone}`;
    } else if (cleanPhone.length === 11 && cleanPhone.startsWith('15')) {
      // 15 prefix for localized mobile networks
      cleanPhone = `549${cleanPhone.substring(2)}`;
    } else if (cleanPhone.length > 0 && !cleanPhone.startsWith('54') && cleanPhone.length < 12) {
      // Fallback fallback regional
      cleanPhone = `549${cleanPhone}`;
    }

    const encodedText = encodeURIComponent(customText);
    const url = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodedText}`;
    window.open(url, '_blank', 'noreferrer,noopener');
  };

  const handleReset = () => {
    setCustomText(defaultRequirementsText(name));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-1.5 sm:p-4">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-black/65 backdrop-blur-sm transition-opacity" 
        onClick={onClose}
      />

      {/* Modal Card */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-2xl sm:rounded-[32px] shadow-2xl w-full max-w-2xl overflow-hidden z-10 flex flex-col h-auto max-h-[96vh] sm:max-h-[90vh] mx-1">
        
        {/* Header */}
        <div className="p-4 sm:p-6 bg-zinc-950 border-b border-zinc-850 flex justify-between items-center shrink-0">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-8 h-8 sm:w-10 sm:h-10 bg-emerald-500/10 rounded-xl flex items-center justify-center shrink-0">
              <FileText className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-emerald-400" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-lg text-zinc-100 font-display">REQUISITOS DEL PRÉSTAMO</h3>
              <p className="text-[10px] sm:text-xs text-zinc-500 font-medium">Configure y envíe las pautas de solicitud a un cliente prospecto</p>
            </div>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="p-1.5 bg-zinc-805 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-zinc-200 transition shrink-0"
          >
            <X className="w-4 h-4 sm:w-5 sm:h-5" />
          </button>
        </div>

        {/* Scrollable Container */}
        <div className="p-4 sm:p-6 space-y-4 sm:space-y-6 overflow-y-auto custom-scrollbar flex-1">
          
          {/* Quick Config Form */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 p-4 sm:p-5 bg-zinc-950/40 border border-zinc-850 rounded-2xl">
            <div className="sm:col-span-2">
              <h4 className="text-xs font-bold uppercase tracking-wider text-zinc-500 mb-2">Datos de Contacto del Interesado</h4>
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-400 uppercase mb-1.5 flex items-center gap-1">
                <User className="w-3.5 h-3.5 text-zinc-500" />
                Nombre del Prospecto
              </label>
              <input
                type="text"
                placeholder="Ej: Juan Pérez"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 focus:border-zinc-700 focus:ring-1 focus:ring-emerald-500/30 text-sm py-2.5 px-3 rounded-xl focus:outline-none text-zinc-200"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-zinc-400 uppercase mb-1.5 flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-zinc-500" />
                Celular / WhatsApp (con código de área)
              </label>
              <input
                type="text"
                placeholder="Ej: 2991234567"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-805 focus:border-zinc-700 focus:ring-1 focus:ring-emerald-500/30 text-sm py-2.5 px-3 rounded-xl focus:outline-none text-zinc-200 font-mono"
              />
              <span className="text-[10px] text-zinc-500 mt-1 block">No incluyas el '0' ni el '15' locales.</span>
            </div>
          </div>

          {/* Prompt Layout Editor */}
          <div className="space-y-2">
            <div className="flex justify-between items-center">
              <label className="block text-xs font-bold text-zinc-400 uppercase tracking-wider">
                Redactar Mensaje de Requisitos (WhatsApp)
              </label>
              <button
                type="button"
                onClick={handleReset}
                className="text-[11px] text-zinc-500 hover:text-zinc-350 transition font-medium"
              >
                Restaurar Plantilla
              </button>
            </div>
            <textarea
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              rows={11}
              className="w-full bg-zinc-950 border border-zinc-850/60 rounded-2xl p-4 text-xs sm:text-sm text-zinc-350 focus:outline-none focus:ring-1 focus:ring-emerald-500/30 font-sans custom-scrollbar leading-relaxed"
            />
          </div>

          {/* Helpful Tip */}
          <div className="p-4 bg-emerald-600/5 border border-emerald-500/10 rounded-2xl flex gap-3 text-xs text-emerald-300 leading-normal">
            <Sparkles className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">Estructura Profesional</p>
              <p className="mt-0.5">La plantilla está optimizada con formatos negritas y emojis para WhatsApp. Podés editar cualquier parte de este texto directamente arriba antes de enviarlo.</p>
            </div>
          </div>
        </div>

        {/* Footer actions */}
        <div className="p-3.5 sm:p-5 bg-zinc-950 border-t border-zinc-850 flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="py-2 px-3.5 bg-zinc-900 hover:bg-zinc-850 text-zinc-400 hover:text-zinc-200 text-[11px] sm:text-xs font-bold rounded-xl transition active:scale-95"
          >
            Cerrar Ventana
          </button>

          <div className="grid grid-cols-2 sm:flex sm:flex-row gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleCopy}
              className="px-3 py-2 sm:px-4 sm:py-2.5 bg-zinc-800 hover:bg-zinc-750 text-zinc-200 rounded-xl text-[11px] sm:text-xs font-bold transition flex items-center justify-center gap-1.5 border border-zinc-750 active:scale-95"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>¡Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Copiar</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleSendWhatsApp}
              disabled={phone.trim().length === 0}
              className={`px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition flex items-center justify-center gap-1.5 active:scale-95 ${
                phone.trim().length > 0 
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md' 
                  : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
              }`}
            >
              <Send className="w-3.5 h-3.5 text-emerald-100 shrink-0" />
              <span>WhatsApp</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
