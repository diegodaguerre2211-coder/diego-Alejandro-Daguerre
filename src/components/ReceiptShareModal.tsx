import React, { useState, useEffect } from 'react';
import { 
  X, 
  Send, 
  Smartphone, 
  Mail as MailIcon, 
  Check, 
  Copy,
  AlertCircle,
  FileCheck,
  Save
} from 'lucide-react';
import { formatCurrency } from '../utils/format';

export interface ReceiptData {
  clientId?: string;
  clientName: string;
  clientPhone: string;
  clientEmail: string;
  loanId: string;
  loanAmount: number;
  loanStartDate: Date;
  installmentNumber: number;
  totalInstallments: number;
  amountToPayThisInstallment: number;
  paidAmountThisTime: number;
  paidAmountTotalThisInstallment: number;
  isPartial: boolean;
  isCompleted: boolean;
  isLastPaidAndSaldado: boolean;
  paymentDate: Date;
}

interface ReceiptShareModalProps {
  receipt: ReceiptData;
  onClose: () => void;
  onUpdateClientContact?: (clientId: string, phone: string, email: string) => Promise<void>;
}

export default function ReceiptShareModal({ receipt, onClose, onUpdateClientContact }: ReceiptShareModalProps) {
  const [phone, setPhone] = useState(receipt.clientPhone || '');
  const [email, setEmail] = useState(receipt.clientEmail || '');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [savingContact, setSavingContact] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const isContactChanged = phone !== (receipt.clientPhone || '') || email !== (receipt.clientEmail || '');

  // Generate initial message
  useEffect(() => {
    const loanShortId = receipt.loanId.replace('loan_', '').substring(0, 6).toUpperCase();
    const startDateFormatted = receipt.loanStartDate.toLocaleDateString('es-ES', { 
      day: 'numeric', 
      month: 'long', 
      year: 'numeric' 
    });
    
    let text = '';
    
    if (receipt.isLastPaidAndSaldado) {
      text = `Fin del préstamo número #${loanShortId} de fecha ${startDateFormatted}: fue pagado en su totalidad. ¡Muchísimas gracias por su confianza y puntualidad! 🙌 No registra deudas activas.`;
    } else if (receipt.isPartial) {
      const remaining = receipt.amountToPayThisInstallment - receipt.paidAmountTotalThisInstallment;
      text = `Hola ${receipt.clientName}.\n\nRegistramos un *PAGO PARCIAL* de ${formatCurrency(receipt.paidAmountThisTime)} para la cuota número ${receipt.installmentNumber} (de ${receipt.totalInstallments}) del préstamo número #${loanShortId}.\n\nSaldo cobrado de esta cuota: ${formatCurrency(receipt.paidAmountTotalThisInstallment)}\nSaldo restante en esta cuota: ${formatCurrency(remaining > 0 ? remaining : 0)} de ${formatCurrency(receipt.amountToPayThisInstallment)}.\n\n¡Muchas gracias!`;
    } else {
      text = `Hola ${receipt.clientName}.\n\nLe informamos que la cuota número ${receipt.installmentNumber} (de ${receipt.totalInstallments}) del préstamo número #${loanShortId} de valor ${formatCurrency(receipt.amountToPayThisInstallment)} fue pagada con éxito.\n\n¡Muchas gracias por su puntualidad!`;
    }
    
    setMessage(text);
  }, [receipt]);

  const handleCopy = () => {
    navigator.clipboard.writeText(message);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSaveContact = async () => {
    if (onUpdateClientContact && receipt.clientId && isContactChanged) {
      setSavingContact(true);
      try {
        await onUpdateClientContact(receipt.clientId, phone, email);
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2500);
      } catch (err) {
        console.error("Error saving client details", err);
      } finally {
        setSavingContact(false);
      }
    }
  };

  const handleSendWhatsApp = async () => {
    if (onUpdateClientContact && receipt.clientId && isContactChanged) {
      await onUpdateClientContact(receipt.clientId, phone, email);
    }

    // Sanitize phone number (keep only digits)
    let cleanPhone = phone.replace(/\D/g, '');
    
    // Auto prefix if phone looks like a local Argentine mobile without country code
    // Often 15, 11, etc. Argentina country code is 54, mobile prefix is 9
    if (cleanPhone.length === 10 && !cleanPhone.startsWith('54')) {
      // e.g. 1165432109 -> 5491165432109
      cleanPhone = `549${cleanPhone}`;
    } else if (cleanPhone.length === 11 && cleanPhone.startsWith('15')) {
      // strip 15 for international dial
      cleanPhone = `549${cleanPhone.substring(2)}`;
    }

    const encodedText = encodeURIComponent(message);
    const url = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodedText}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleSendEmail = async () => {
    if (onUpdateClientContact && receipt.clientId && isContactChanged) {
      await onUpdateClientContact(receipt.clientId, phone, email);
    }

    const loanShortId = receipt.loanId.replace('loan_', '').substring(0, 6).toUpperCase();
    const subject = encodeURIComponent(`Comprobante Préstamo #${loanShortId} - Cuota ${receipt.installmentNumber}`);
    const body = encodeURIComponent(message);
    const url = `mailto:${email}?subject=${subject}&body=${body}`;
    window.location.href = url;
  };

  const isPhoneValid = phone.trim().length > 5;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-1.5 sm:p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-zinc-950/80 backdrop-blur-sm" onClick={onClose} />

      {/* Modal Box */}
      <div className="relative w-full max-w-xl bg-zinc-900 border border-zinc-800 rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col text-white z-10 h-auto max-h-[96vh] sm:max-h-[92vh] overflow-hidden animate-fade-in mx-1">
        
        {/* Modal Header */}
        <div className="p-4 sm:p-6 pb-3 sm:pb-4 border-b border-zinc-850 bg-zinc-900 flex items-center justify-between">
          <div className="flex items-center gap-2.5 sm:gap-3">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 shrink-0">
              <FileCheck className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-lg text-zinc-100 font-display">Enviar Notificación de Pago</h3>
              <p className="text-[10px] sm:text-xs text-zinc-500 font-medium">Arme y comparta el recibo de este cobro al instante.</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1 px-2 py-1.5 bg-zinc-800/80 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-white transition text-[11px] sm:text-xs shrink-0"
          >
            Cerrar
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-4 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto flex-1">
          {/* Summary metrics of the payment */}
          <div className="p-3.5 sm:p-4 bg-zinc-950/60 border border-zinc-850 rounded-xl sm:rounded-2xl grid grid-cols-2 gap-3 sm:gap-4">
            <div>
              <span className="text-[9px] sm:text-[10px] text-zinc-500 uppercase font-bold">Cliente</span>
              <p className="text-xs sm:text-sm font-bold text-zinc-200 mt-0.5">{receipt.clientName}</p>
            </div>
            <div>
              <span className="text-[9px] sm:text-[10px] text-zinc-500 uppercase font-bold">Cuota Cobrada</span>
              <p className="text-xs sm:text-sm font-bold text-zinc-200 mt-0.5">
                Cuota {receipt.installmentNumber} (de {receipt.totalInstallments})
              </p>
            </div>
            <div>
              <span className="text-[9px] sm:text-[10px] text-zinc-500 uppercase font-bold">Cobrado</span>
              <p className="text-xs sm:text-sm font-extrabold text-emerald-400 mt-0.5 font-mono">
                ${formatCurrency(receipt.paidAmountThisTime)}
              </p>
            </div>
            <div>
              <span className="text-[9px] sm:text-[10px] text-zinc-500 uppercase font-bold">Estado Préstamo</span>
              <p className="text-xs sm:text-sm font-bold mt-0.5">
                {receipt.isLastPaidAndSaldado ? (
                  <span className="text-emerald-400 font-extrabold bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded text-[9px] uppercase">
                    🏆 Saldado
                  </span>
                ) : receipt.isPartial ? (
                  <span className="text-amber-400 font-bold bg-amber-500/10 border border-amber-500/20 px-1.5 py-0.5 rounded text-[9px] uppercase">
                    Parcial
                  </span>
                ) : (
                  <span className="text-indigo-400 font-bold bg-indigo-500/10 border border-indigo-500/20 px-1.5 py-0.5 rounded text-[9px] uppercase">
                    Saldada
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Recipient Destination Contacts Form */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[10px] sm:text-xs font-bold text-zinc-400 uppercase tracking-widest">
                  Celular / WhatsApp
                </label>
                {!receipt.clientPhone && <span className="text-[9px] bg-amber-500/15 text-amber-400 font-bold px-1.5 py-0.5 rounded-md">No Registrado</span>}
              </div>
              <div className="relative">
                <Smartphone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                <input 
                  type="text" 
                  value={phone} 
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="Ej: 5491165432109"
                  className="w-full bg-zinc-950 border border-zinc-805 text-xs sm:text-sm py-2 sm:py-2.5 pl-9 pr-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-zinc-200 font-mono"
                />
              </div>
              <p className="text-[9px] text-zinc-500 mt-1">Con código de país (ej. 549 para AR).</p>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[10px] sm:text-xs font-bold text-zinc-400 uppercase tracking-widest">
                  Correo Electrónico
                </label>
                {!receipt.clientEmail && <span className="text-[9px] bg-amber-500/15 text-amber-400 font-bold px-1.5 py-0.5 rounded-md">No Registrado</span>}
              </div>
              <div className="relative">
                <MailIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                <input 
                  type="email" 
                  value={email} 
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ejemplo@correo.com"
                  className="w-full bg-zinc-950 border border-zinc-805 text-xs sm:text-sm py-2 sm:py-2.5 pl-9 pr-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-zinc-200"
                />
              </div>
            </div>
          </div>

          {/* Explicit Save Contact Option if fields changed */}
          {isContactChanged && (
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl flex items-center justify-between gap-3 animate-fade-in">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-500 shrink-0" />
                <span className="text-[11px] text-zinc-300 font-medium">Has modificado los datos de contacto.</span>
              </div>
              <button
                type="button"
                onClick={handleSaveContact}
                disabled={savingContact}
                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 text-[10px] font-black uppercase rounded-lg transition-all active:scale-95 flex items-center gap-1 shrink-0 cursor-pointer"
              >
                {savingContact ? (
                  <span>Guardando...</span>
                ) : saveSuccess ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-zinc-950" />
                    <span>¡Guardado!</span>
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5" />
                    <span>Guardar en Ficha</span>
                  </>
                )}
              </button>
            </div>
          )}

          {/* Plain Message Text Area */}
          <div>
            <div className="flex justify-between items-center mb-1">
              <label className="block text-[10px] sm:text-xs font-bold text-zinc-400 uppercase tracking-widest">
                Mensaje editables
              </label>
              <button 
                type="button" 
                onClick={handleCopy}
                className="text-[9px] sm:text-[10px] font-bold text-indigo-400 hover:text-indigo-300 flex items-center gap-1 bg-indigo-500/10 px-2 py-0.5 rounded"
              >
                {copied ? (
                  <>
                    <Check className="w-3 h-3 text-emerald-400" />
                    <span>¡Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copiar texto</span>
                  </>
                )}
              </button>
            </div>
            <textarea 
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={4}
              className="w-full bg-zinc-950 border border-zinc-805 rounded-xl p-3 text-xs text-zinc-200 focus:outline-none focus:ring-2 focus:ring-indigo-500/30 leading-relaxed font-sans"
            />
          </div>

          {/* Reminder / Hinweis */}
          <div className="p-3 bg-zinc-950/40 border border-zinc-850 rounded-xl flex items-start gap-2 text-[10px] text-zinc-500 leading-normal">
            <AlertCircle className="w-3.5 h-3.5 text-indigo-400 shrink-0 mt-0.5" />
            <span>
              Al presionar "Enviar por WhatsApp", se abrirá una pestaña con el texto preconfigurado para enviar directamente por WhatsApp Web o aplicación.
            </span>
          </div>

        </div>

        {/* Modal Footer (Action Buttons) */}
        <div className="p-3.5 sm:p-5 border-t border-zinc-850 bg-zinc-950 flex flex-col sm:flex-row gap-2.5 justify-between shrink-0">
          <button 
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-3.5 py-2 sm:px-4 sm:py-2.5 bg-zinc-850 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl text-[11px] sm:text-xs font-bold transition order-2 sm:order-1 active:scale-95"
          >
            Cerrar, omitir envío
          </button>

          <div className="grid grid-cols-2 sm:flex sm:flex-row gap-2 order-1 sm:order-2 w-full sm:w-auto">
            {/* Email send action */}
            <button 
              type="button"
              onClick={handleSendEmail}
              disabled={email.trim().length < 5}
              className="w-full sm:w-auto px-3 py-2 sm:px-4 sm:py-2.5 bg-zinc-800 hover:bg-zinc-700/80 disabled:opacity-30 disabled:cursor-not-allowed text-zinc-300 rounded-xl text-[11px] sm:text-xs font-bold transition flex items-center justify-center gap-1.5 border border-zinc-700/60 active:scale-95 animate-fade-in"
              title={email.trim().length < 5 ? "Debe ingresar un correo electrónico" : "Enviar comprobante por Correo Electrónico"}
            >
              <MailIcon className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>Correo</span>
            </button>

            {/* WA send action */}
            <button 
              type="button"
              onClick={handleSendWhatsApp}
              disabled={!isPhoneValid}
              className={`w-full sm:w-auto px-3 py-2 sm:px-4 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition flex items-center justify-center gap-1.5 active:scale-95 ${
                isPhoneValid 
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md' 
                  : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
              }`}
            >
              <Send className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
              <span>WhatsApp</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
