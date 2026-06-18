import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { 
  X, 
  Send, 
  Mail as MailIcon, 
  Check, 
  Copy,
  AlertCircle,
  FileText,
  Clock,
  MessageSquare,
  HelpCircle,
  Save
} from 'lucide-react';
import { Client, Loan, Installment } from '../types';
import { formatCurrency } from '../utils/format';

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

interface DebtorReminderModalProps {
  client: Client;
  installments: { loan: Loan; installment: Installment }[];
  month: number;
  year: number;
  onClose: () => void;
  creditorName?: string;
  onUpdateClientContact?: (clientId: string, phone: string, email: string) => Promise<void>;
  isConsolidated?: boolean;
}

export default function DebtorReminderModal({ 
  client, 
  installments, 
  month, 
  year, 
  onClose,
  creditorName = 'Diego Alejandro Daguerre',
  onUpdateClientContact,
  isConsolidated = false
}: DebtorReminderModalProps) {
  const [phone, setPhone] = useState(client.phone || '');
  const [email, setEmail] = useState(client.email || '');
  const [message, setMessage] = useState('');
  const [copied, setCopied] = useState(false);
  const [savingContact, setSavingContact] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const isContactChanged = phone !== (client.phone || '') || email !== (client.email || '');

  const totalAmountThisMonth = installments.reduce((sum, item) => sum + item.installment.amount, 0);
  const totalPaidThisMonth = installments.reduce((sum, item) => sum + item.installment.paidAmount, 0);
  const totalRemainingThisMonth = Math.max(0, totalAmountThisMonth - totalPaidThisMonth);

  // Generate initial professional template
  useEffect(() => {
    const monthName = MONTH_NAMES[month];
    let text = `Estimado/a *${client.firstName} ${client.lastName}*,\n\n`;
    
    if (isConsolidated) {
      text += `Le recordamos que registra un saldo total de deudas pendientes en nuestro sistema por un importe total a cancelar de *$${formatCurrency(totalRemainingThisMonth)}* ARS (más intereses acumulados por mora).\n\n`;
    } else {
      if (installments.length === 1) {
        text += `Le recordamos que para el mes de *${monthName} de ${year}* tiene una cuota próxima a vencer o vencida en nuestro sistema, por un saldo de *$${formatCurrency(totalRemainingThisMonth)}* ARS (más intereses acumulados por mora).\n\n`;
      } else {
        text += `Le recordamos que para el mes de *${monthName} de ${year}* registra un total de *${installments.length}* cuotas con saldos pendientes, sumando un importe total a cancelar de *$${formatCurrency(totalRemainingThisMonth)}* ARS (más intereses acumulados por mora).\n\n`;
      }
    }

    text += `⚠️ *Nota:* Le recordamos que al encontrarse en mora o de no recibir respuesta/regularización a la brevedad, la deuda estará sujeta a cargos e intereses punitorios adicionales.\n\n`;
    text += `*Detalle de vencimientos y préstamos activos:*\n`;
    installments.forEach((item, index) => {
      const loanShortId = item.loan.id.replace('loan_', '').substring(0, 6).toUpperCase();
      const instNumber = item.installment.number;
      const totalInst = item.loan.installmentsCount;
      const dueDate = item.installment.dueDate.toDate().toLocaleDateString('es-ES', { day: 'numeric', month: 'short' });
      const amount = item.installment.amount;
      const paid = item.installment.paidAmount;
      const remaining = Math.max(0, amount - paid);

      text += `${index + 1}) Préstamo #${loanShortId}, Cuota ${instNumber}/${totalInst}: `;
      if (paid > 0) {
        text += `Valor $${formatCurrency(amount)} (abonó $${formatCurrency(paid)} - *Falta pagar: $${formatCurrency(remaining)}*)`;
      } else {
        text += `*Valor: $${formatCurrency(remaining)}*`;
      }
      text += ` | Vto: ${dueDate}\n`;
    });

    text += `\nPara acreditar sus pagos, por favor transfiera o abone la cuota correspondiente y envíenos el comprobante por este medio o respondiendo a este contacto.\n\n¡Muchas gracias de antemano por su compromiso y puntualidad habitual!\n\nAtentamente,\n${creditorName}`;
    
    setMessage(text);
  }, [client, installments, month, year, creditorName, totalRemainingThisMonth, isConsolidated]);

  const handleSaveContact = async () => {
    if (onUpdateClientContact && isContactChanged) {
      setSavingContact(true);
      try {
        await onUpdateClientContact(client.id, phone, email);
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2500);
      } catch (err) {
        console.error("Error saving client details", err);
      } finally {
        setSavingContact(false);
      }
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(message);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendWhatsApp = async () => {
    if (onUpdateClientContact && isContactChanged) {
      await onUpdateClientContact(client.id, phone, email);
    }

    let cleanPhone = phone.replace(/\D/g, '');
    
    // Autocut Argentine mobile localisms if matching typical patterns
    if (cleanPhone.length === 10 && !cleanPhone.startsWith('54')) {
      cleanPhone = `549${cleanPhone}`;
    } else if (cleanPhone.length === 11 && cleanPhone.startsWith('15')) {
      cleanPhone = `549${cleanPhone.substring(2)}`;
    } else if (cleanPhone.length === 10 && cleanPhone.startsWith('15')) {
      cleanPhone = `549${cleanPhone.substring(2)}`;
    }

    const encodedText = encodeURIComponent(message);
    const url = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodedText}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleSendEmail = async () => {
    if (onUpdateClientContact && isContactChanged) {
      await onUpdateClientContact(client.id, phone, email);
    }

    const monthName = MONTH_NAMES[month];
    const subject = encodeURIComponent(`Recordatorio de Pago - Cuota ${monthName} ${year}`);
    // Replace newlines with URL encodings correctly
    const body = encodeURIComponent(message);
    const url = `mailto:${email}?subject=${subject}&body=${body}`;
    window.location.href = url;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-1.5 sm:p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-zinc-950/85 backdrop-blur-sm" onClick={onClose} />

      {/* Modal Container */}
      <div className="relative w-full max-w-xl bg-zinc-900 border border-zinc-800 rounded-[28px] sm:rounded-[36px] shadow-2xl flex flex-col text-white z-10 h-auto max-h-[96vh] sm:max-h-[92vh] overflow-hidden animate-fade-in mx-1">
        
        {/* Header */}
        <div className="p-5 sm:p-6 pb-4 border-b border-zinc-850 bg-zinc-900 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-base text-zinc-100 font-display">
                {isConsolidated ? "Avisar Deuda Unificada" : "Avisar Saldo Pendiente"}
              </h3>
              <p className="text-[10px] sm:text-xs text-zinc-500 font-medium">
                {isConsolidated 
                  ? "Consolidado total de todos sus préstamos activos" 
                  : `Recordatorio de cuotas para ${MONTH_NAMES[month]} de ${year}`}
              </p>
            </div>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="p-1 px-3 py-1.5 bg-zinc-800 hover:bg-zinc-750 rounded-xl text-zinc-400 hover:text-white transition text-[11px] sm:text-xs shrink-0 font-bold"
          >
            Cerrar
          </button>
        </div>

        {/* Content */}
        <div className="p-5 sm:p-6 space-y-4 overflow-y-auto flex-1">
          
          {/* Quick Metrics */}
          <div className="p-4 bg-zinc-950/60 border border-zinc-850 rounded-2xl grid grid-cols-2 sm:grid-cols-3 gap-3.5">
            <div className="col-span-2 sm:col-span-1">
              <span className="text-[9px] uppercase tracking-wider font-extrabold text-zinc-500">Cliente Deudor</span>
              <p className="text-xs sm:text-sm font-black text-zinc-200 whitespace-nowrap md:whitespace-normal overflow-x-auto md:overflow-visible scrollbar-none pb-0.5 mt-0.5 block leading-tight">{client.lastName}, {client.firstName}</p>
              <p className="text-[10px] font-mono text-zinc-405">DNI: {client.dni}</p>
            </div>
            <div>
              <span className="text-[9px] uppercase tracking-wider font-extrabold text-zinc-500 font-sans">
                {isConsolidated ? "Cuotas Pendientes" : "Cuotas este Mes"}
              </span>
              <p className="text-xs sm:text-sm font-bold text-zinc-300 mt-0.5">{installments.length} {installments.length === 1 ? 'vencimiento' : 'vencimientos'}</p>
            </div>
            <div>
              <span className="text-[9px] uppercase tracking-wider font-extrabold text-amber-500">
                {isConsolidated ? "Deuda Unificada" : "Pendiente Total"}
              </span>
              <p className="text-sm sm:text-base font-extrabold text-amber-500 font-mono mt-0.5">
                ${formatCurrency(totalRemainingThisMonth)}
              </p>
            </div>
          </div>

          {/* Form fields for contact */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[10px] font-extrabold text-zinc-400 uppercase tracking-wider">Teléfono (WhatsApp)</label>
                {!client.phone && <span className="text-[9px] bg-amber-550/15 text-amber-400 font-bold px-1.5 py-0.5 rounded-md">No Registrado</span>}
              </div>
              <input 
                type="text" 
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Por ej: 2991234567"
                className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-xs font-bold text-zinc-200 font-mono focus:border-zinc-500 focus:outline-none transition-colors"
              />
            </div>
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-[10px] font-extrabold text-zinc-400 uppercase tracking-wider">Correo Electrónico (Email)</label>
                {!client.email && <span className="text-[9px] bg-amber-550/15 text-amber-400 font-bold px-1.5 py-0.5 rounded-md">No Registrado</span>}
              </div>
              <input 
                type="email" 
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="correo@ejemplo.com"
                className="w-full px-3.5 py-2.5 bg-zinc-950 border border-zinc-800 rounded-xl text-xs font-bold text-zinc-200 focus:border-zinc-500 focus:outline-none transition-colors"
              />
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
                    <Check className="w-3.5 h-3.5" />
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

          {/* Text Message Area */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center">
              <label className="block text-[10px] font-extrabold text-zinc-400 uppercase tracking-wider font-sans">Mensaje de Recordatorio</label>
              <span className="text-[9px] text-zinc-500 font-bold font-mono">{message.length} caract.</span>
            </div>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full h-44 sm:h-52 px-4 py-3 bg-zinc-950 border border-zinc-800 rounded-2xl text-xs font-medium text-zinc-300 focus:border-zinc-550 focus:outline-none transition-colors leading-relaxed font-sans"
            />
          </div>

          {/* Helper Tips */}
          <div className="p-3 bg-indigo-500/5 border border-indigo-500/10 rounded-xl flex gap-2.5 items-start text-[10px] sm:text-xs text-zinc-400 font-medium">
            <AlertCircle className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
            <span>
              La opción de <b>Email</b> preparará su cliente de correo predeterminado (por ej. Outlook, Gmail) con el asunto y este mensaje automático. La opción de <b>WhatsApp</b> abrirá la aplicación del destinatario. Cualquier cambio que realices se guardará automáticamente al enviar.
            </span>
          </div>

        </div>

        {/* Footer Actions */}
        <div className="p-5 sm:p-6 bg-zinc-950 border-t border-zinc-850 flex flex-wrap gap-2.5 justify-between items-center">
          <button
            type="button"
            onClick={handleCopy}
            className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-2 border cursor-pointer active:scale-95 ${
              copied 
                ? 'bg-emerald-600/10 border-emerald-500/30 text-emerald-400' 
                : 'bg-zinc-900 hover:bg-zinc-850 border-zinc-800 text-zinc-300'
            }`}
          >
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4 opacity-75" />}
            <span>{copied ? '¡Copiado!' : 'Copiar Texto'}</span>
          </button>

          <div className="flex gap-2 w-full sm:w-auto mt-2 sm:mt-0">
            <button
              type="button"
              onClick={handleSendEmail}
              disabled={email.trim().length < 5}
              className="flex-1 sm:flex-none px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-30 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-2 active:scale-95 cursor-pointer shadow-lg shadow-indigo-500/10"
              title={email.trim().length < 5 ? "Debe ingresar un correo electrónico" : "Enviar recordatorio por Correo Electrónico"}
            >
              <MailIcon className="w-4 h-4" />
              <span>Enviar por Mail</span>
            </button>

            <button
              type="button"
              onClick={handleSendWhatsApp}
              disabled={phone.trim().length < 5}
              className="flex-1 sm:flex-none px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-30 disabled:cursor-not-allowed text-white text-xs font-bold rounded-xl transition flex items-center justify-center gap-2 active:scale-95 cursor-pointer shadow-lg shadow-emerald-500/10"
              title={phone.trim().length < 5 ? "Debe ingresar un número de teléfono" : "Enviar recordatorio por WhatsApp"}
            >
              <Send className="w-4 h-4" />
              <span>Enviar WhatsApp</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
