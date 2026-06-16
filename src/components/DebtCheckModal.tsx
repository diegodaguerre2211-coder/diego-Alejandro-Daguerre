import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Calendar, DollarSign, AlertCircle, CheckCircle, Clock, Search, MessageCircle, FileText, Share2 } from 'lucide-react';
import { Client, Loan, Installment } from '../types';
import { formatCurrency } from '../utils/format';

interface DebtCheckModalProps {
  client: Client;
  loans: Loan[];
  onClose: () => void;
  creditorName?: string;
  initialMonth?: number;
  initialYear?: number;
}

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

export default function DebtCheckModal({ 
  client, 
  loans, 
  onClose,
  creditorName = 'Diego Alejandro Daguerre',
  initialMonth,
  initialYear
 }: DebtCheckModalProps) {
  const [filterMode, setFilterMode] = useState<'month' | 'total'>('month');
  const [selectedMonth, setSelectedMonth] = useState<number>(() => initialMonth ?? new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(() => initialYear ?? new Date().getFullYear());
  const [sendWithoutDetails, setSendWithoutDetails] = useState(false);
  const [whatsappMessage, setWhatsappMessage] = useState('');

  // Safeguard to check Firestore Timestamp and serialize dates
  const getDueDateObject = (dueDate: any): Date => {
    if (!dueDate) return new Date();
    if (typeof dueDate.toDate === 'function') {
      return dueDate.toDate();
    }
    if (dueDate.seconds) {
      return new Date(dueDate.seconds * 1000);
    }
    return new Date(dueDate);
  };

  // Find active or overdue loans for this client
  const clientLoans = loans.filter(l => l.clientId === client.id);

  // Compile list of matching installments
  const targetInstallments: {
    loan: Loan;
    installment: Installment;
    dueDateObj: Date;
    remainingAmount: number;
    isPaid: boolean;
    isOverdue: boolean;
  }[] = [];

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  clientLoans.forEach(loan => {
    loan.installments.forEach(inst => {
      const dDate = getDueDateObject(inst.dueDate);
      const remaining = Math.max(0, inst.amount - inst.paidAmount);
      const isPaid = inst.status === 'paid' || remaining <= 0.05;
      
      const isOverdue = !isPaid && dDate < today;

      if (filterMode === 'month') {
        if (dDate.getMonth() === selectedMonth && dDate.getFullYear() === selectedYear) {
          targetInstallments.push({
            loan,
            installment: inst,
            dueDateObj: dDate,
            remainingAmount: remaining,
            isPaid,
            isOverdue
          });
        }
      } else {
        // Mode total: Show everything that has outstanding balance OR show all active installments
        // If loan is paid, skip entirely. If it's active/overdue, show its installments
        if (loan.status !== 'paid') {
          targetInstallments.push({
            loan,
            installment: inst,
            dueDateObj: dDate,
            remainingAmount: remaining,
            isPaid,
            isOverdue
          });
        }
      }
    });
  });

  // Sort installments by due date ascending
  targetInstallments.sort((a, b) => a.dueDateObj.getTime() - b.dueDateObj.getTime());

  // Calculates sums
  let totalPlannedLimit = 0;
  let totalCollectedLimit = 0;
  let totalPendingOwed = 0;
  let totalOverdueOwed = 0;
  let pendingCount = 0;

  targetInstallments.forEach(item => {
    totalPlannedLimit += item.installment.amount;
    totalCollectedLimit += item.installment.paidAmount;
    if (!item.isPaid) {
      totalPendingOwed += item.remainingAmount;
      pendingCount++;
      if (item.isOverdue) {
        totalOverdueOwed += item.remainingAmount;
      }
    }
  });

  // Generate Whatsapp Reminder text
  useEffect(() => {
    const periodStr = filterMode === 'month' 
      ? `para *${MONTH_NAMES[selectedMonth]} de ${selectedYear}*`
      : 'de su cuenta consolidada';

    let text = `Estimado/a *${client.firstName} ${client.lastName}*,\n\n`;
    text += `Le enviamos la consulta de saldo de deudas pendientes ${periodStr} en nuestro sistema.\n\n`;

    const unpaidEntries = targetInstallments.filter(item => !item.isPaid);

    if (unpaidEntries.length === 0) {
      text += `¡Buenas noticias! No registra cuotas pendientes para el período consultado.\n`;
    } else {
      if (!sendWithoutDetails) {
        text += `*Detalle de cuotas adeudadas:*\n`;
        unpaidEntries.forEach((item, index) => {
          const loanShortId = item.loan.id.replace('loan_', '').substring(0, 6).toUpperCase();
          const instNumber = item.installment.number;
          const totalInsts = item.loan.installmentsCount;
          const roundedRemaining = item.remainingAmount;
          const limitDateStr = item.dueDateObj.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
          
          text += `${index + 1}) 📌 *Préstamo Ref #${loanShortId}* \n`;
          text += `   ↳ Cuota *${instNumber}/${totalInsts}* | Vencimiento: *${limitDateStr}*\n`;
          text += `   ↳ Saldo Pendiente: *$${formatCurrency(roundedRemaining)}* ARS\n\n`;
        });
      }

      text += `*Monto Total Neto que Debe Realmente:* \n`;
      text += `💵 *$${formatCurrency(totalPendingOwed)}* ARS (más intereses acumulados por mora).\n`;
      text += `\n⚠️ *Nota:* Le recordamos que al encontrarse en mora o de no recibir respuesta/regularización a la brevedad, la deuda estará sujeta a cargos e intereses punitorios adicionales.\n`;
    }

    text += `\nPara acreditar sus pagos, por favor transfiera o abone la cuota correspondiente y envíenos el comprobante.\n\n¡Muchas gracias!\n\nAtentamente,\n${creditorName}`;
    setWhatsappMessage(text);
  }, [client, targetInstallments, filterMode, selectedMonth, selectedYear, totalPendingOwed, creditorName, sendWithoutDetails]);

  const handleSendWhatsApp = () => {
    const cleanedPhone = client.phone.replace(/[^0-9]/g, '');
    let finalPhone = cleanedPhone;
    
    // Simple localization checks
    if (cleanedPhone.length === 10 && !cleanedPhone.startsWith('54')) {
      finalPhone = '549' + cleanedPhone;
    } else if (cleanedPhone.startsWith('15')) {
      finalPhone = '549' + cleanedPhone.substring(2);
    } else if (cleanedPhone.length === 11 && cleanedPhone.startsWith('9')) {
      finalPhone = '54' + cleanedPhone;
    }

    const encodedText = encodeURIComponent(whatsappMessage);
    const url = `https://wa.me/${finalPhone}?text=${encodedText}`;
    window.open(url, '_blank');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-black/80 backdrop-blur-sm"
      />

      {/* Main Container */}
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 15 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 15 }}
        transition={{ type: 'spring', duration: 0.4 }}
        className="w-full max-w-3xl bg-zinc-900 border border-zinc-800 rounded-[32px] overflow-hidden shadow-2xl z-10 max-h-[90vh] flex flex-col font-sans"
      >
        {/* Header */}
        <div className="p-6 bg-zinc-950 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-2xl flex items-center justify-center shrink-0">
              <DollarSign className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <h3 className="font-bold text-base text-zinc-100 font-display flex items-center gap-2">
                ¿Cuánto Debe? <span className="text-zinc-500">|</span> <span className="text-indigo-400 text-sm">{client.lastName}, {client.firstName}</span>
              </h3>
              <p className="text-xs text-zinc-500 font-medium font-mono">DNI: {client.dni}</p>
            </div>
          </div>
          <button 
            type="button"
            onClick={onClose}
            className="p-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 rounded-xl transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action controls & filter toggles */}
        <div className="p-5 bg-zinc-905 border-b border-zinc-850 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex bg-zinc-950 p-1 border border-zinc-800 rounded-xl w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setFilterMode('month')}
              className={`flex-1 sm:flex-initial px-4 py-2 text-xs font-bold rounded-lg transition-all ${
                filterMode === 'month' 
                  ? 'bg-zinc-800 text-indigo-300 border border-zinc-700/60' 
                  : 'text-zinc-500 hover:text-zinc-300 font-medium'
              }`}
            >
              📅 Filtrar un Mes
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('total')}
              className={`flex-1 sm:flex-initial px-4 py-2 text-xs font-bold rounded-lg transition-all ${
                filterMode === 'total' 
                  ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20 font-bold' 
                  : 'text-zinc-500 hover:text-zinc-300 font-medium'
              }`}
            >
              💼 Toda la Deuda
            </button>
          </div>

          {filterMode === 'month' && (
            <div className="flex gap-2 w-full sm:w-auto">
              <select
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(Number(e.target.value))}
                className="flex-1 bg-zinc-950 border border-zinc-800 hover:border-zinc-700 text-zinc-100 font-semibold text-xs rounded-xl px-3 py-2 cursor-pointer transition focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                {MONTH_NAMES.map((name, i) => (
                  <option key={i} value={i}>{name}</option>
                ))}
              </select>
              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="w-24 bg-zinc-950 border border-zinc-800 hover:border-zinc-700 text-zinc-100 font-semibold text-xs rounded-xl px-3 py-2 cursor-pointer transition focus:outline-none focus:ring-1 focus:ring-indigo-500 font-mono"
              >
                {[2024, 2025, 2026, 2027, 2028].map(yr => (
                  <option key={yr} value={yr}>{yr}</option>
                ))}
              </select>
            </div>
          )}

          {filterMode === 'total' && (
            <span className="text-[11px] font-bold text-amber-500 bg-amber-500/10 border border-amber-500/20 px-3 py-1.5 rounded-xl block text-center sm:text-left">
              💼 Viendo todos los préstamos activos
            </span>
          )}
        </div>

        {/* Content body / breakdown */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {targetInstallments.length === 0 ? (
            <div className="text-center py-12 px-6 bg-zinc-950/40 border border-zinc-850 rounded-2xl">
              <div className="w-12 h-12 bg-zinc-900 rounded-2xl flex items-center justify-center mx-auto mb-3 text-zinc-650">
                <Calendar className="w-6 h-6" />
              </div>
              <p className="text-zinc-450 font-medium text-sm">
                No se registraron cuotas o vencimientos para este cliente en el período seleccionado.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <h4 className="text-[10px] font-extrabold text-zinc-500 uppercase tracking-widest px-1">
                Lista de Cuotas Evaluadas
              </h4>
              <div className="space-y-2.5 max-h-[260px] overflow-y-auto pr-1">
                {targetInstallments.map((item, idx) => {
                  const loanShortId = item.loan.id.replace('loan_', '').substring(0, 6).toUpperCase();
                  const dateText = item.dueDateObj.toLocaleDateString('es-AR', { day: '2-digit', month: '2-digit', year: 'numeric' });
                  
                  return (
                    <div 
                      key={`${item.loan.id}_${item.installment.number}_${idx}`}
                      className={`p-3.5 border rounded-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 transition-colors ${
                        item.isPaid 
                          ? 'bg-emerald-500/[0.015] border-emerald-500/10' 
                          : item.isOverdue 
                            ? 'bg-rose-500/[0.03] border-rose-500/15'
                            : 'bg-zinc-950/40 border-zinc-800/80'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        {item.isPaid ? (
                          <div className="w-6 h-6 rounded-lg bg-emerald-500/10 text-emerald-400 flex items-center justify-center mt-0.5 shrink-0">
                            <CheckCircle className="w-3.5 h-3.5" />
                          </div>
                        ) : item.isOverdue ? (
                          <div className="w-6 h-6 rounded-lg bg-rose-500/15 text-rose-400 flex items-center justify-center mt-0.5 shrink-0">
                            <AlertCircle className="w-3.5 h-3.5 animate-pulse" />
                          </div>
                        ) : (
                          <div className="w-6 h-6 rounded-lg bg-amber-500/10 text-amber-400 flex items-center justify-center mt-0.5 shrink-0">
                            <Clock className="w-3.5 h-3.5" />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-zinc-200">
                            Préstamo #{loanShortId} <span className="text-zinc-550 font-normal">|</span> Cuota {item.installment.number}/{item.loan.installmentsCount}
                          </p>
                          <p className="text-[10px] text-zinc-500 mt-0.5 font-medium">
                            Vencimiento: <span className="font-mono text-zinc-400">{dateText}</span>
                            {item.isOverdue && <span className="text-rose-450 ml-1.5 font-bold">⚠️ Vencido</span>}
                            {item.isPaid && <span className="text-emerald-500 ml-1.5 font-bold">✓ Pagado</span>}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between w-full sm:w-auto border-t sm:border-t-0 border-zinc-850 pt-2 sm:pt-0 gap-2 shrink-0">
                        <div className="text-left sm:text-right">
                          <span className="text-[8px] uppercase tracking-wider text-zinc-500 block">Saldos</span>
                          <span className="text-xs font-semibold text-zinc-400 block font-mono">
                            ${formatCurrency(item.installment.amount)} original
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="text-[8px] uppercase tracking-wider text-zinc-500 block">Debe Real</span>
                          <span className={`text-sm font-bold block font-mono ${
                            item.isPaid ? 'text-emerald-450' : 'text-amber-500'
                          }`}>
                            ${formatCurrency(item.isPaid ? 0 : item.remainingAmount)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quick Metrics & Financial Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Total calculated box */}
            <div className="bg-zinc-950/60 p-4 border border-zinc-850 rounded-2xl relative overflow-hidden flex flex-col justify-between min-h-[100px]">
              <span className="text-[9px] text-zinc-500 uppercase tracking-widest block font-extrabold select-none">
                Total para el Período Evaluado
              </span>
              <div className="mt-2.5">
                <span className="text-xs text-zinc-400 font-mono block">Planificado: ${formatCurrency(totalPlannedLimit)}</span>
                <span className="text-xs text-emerald-400 font-mono block mt-0.5">Cobrado: ${formatCurrency(totalCollectedLimit)}</span>
              </div>
              <span className="text-[8px] text-zinc-550 block mt-2">Suma de las cuotas listadas arriba</span>
            </div>

            {/* Total real outstanding debt box */}
            <div className="bg-gradient-to-br from-amber-500/[0.03] to-transparent p-4 border border-amber-500/15 rounded-2xl relative overflow-hidden flex flex-col justify-between min-h-[100px]">
              <div className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-amber-500 animate-ping" />
              <span className="text-[9px] text-amber-500 uppercase tracking-widest block font-extrabold select-none">
                Debe Neto (Saldos Impagos)
              </span>
              <div className="mt-1">
                <span className="text-2xl font-extrabold font-mono text-amber-500 block drop-shadow-[0_2px_8px_rgba(245,158,11,0.25)]">
                  ${formatCurrency(totalPendingOwed)}
                </span>
                {totalOverdueOwed > 0 && (
                  <span className="text-[10px] text-rose-400 font-mono font-bold block mt-1">
                    ↳ De los cuales vencieron: ${formatCurrency(totalOverdueOwed)}
                  </span>
                )}
              </div>
              <span className="text-[8.5px] text-amber-500/80 block mt-1.5">
                {pendingCount} {pendingCount === 1 ? 'cuota con saldo pendiente' : 'cuotas con saldos pendientes'} (Excluye pagadas)
              </span>
            </div>
          </div>

          {/* Message Format Configuration */}
          <div className="flex items-center justify-between p-4 bg-zinc-950/40 border border-zinc-850 rounded-2xl">
            <div className="flex flex-col gap-0.5 min-w-0 pr-2">
              <span className="text-xs font-bold text-zinc-200">
                💬 Formato de Mensaje Compacto
              </span>
              <span className="text-[10px] text-zinc-500 font-medium">
                Envía solo el saldo total adeudado del mes o período, omitiendo la lista detallada de cuotas individuales.
              </span>
            </div>
            <label className="relative inline-flex items-center cursor-pointer shrink-0 select-none">
              <input
                type="checkbox"
                checked={sendWithoutDetails}
                onChange={(e) => setSendWithoutDetails(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-10 h-5.5 bg-zinc-800 rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-[3px] after:left-[3px] after:bg-zinc-400 after:border-zinc-600 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-500 peer-checked:after:bg-zinc-900 peer-checked:after:border-zinc-900" />
            </label>
          </div>

          {/* Dynamic Interactive Clipboard/Previsualizer */}
          <div className="p-4 bg-zinc-950 border border-zinc-850 rounded-2xl space-y-2.5">
            <span className="text-[10px] font-extrabold text-zinc-450 uppercase tracking-widest block">
              Mensaje Listo para Whatsapp / Recordatorio de Cobro:
            </span>
            <pre className="p-3.5 bg-zinc-900 border border-zinc-850 rounded-xl text-xs text-zinc-300 font-sans whitespace-pre-wrap leading-relaxed max-h-[140px] overflow-y-auto font-medium select-all">
              {whatsappMessage}
            </pre>
          </div>
        </div>

        {/* Footer */}
        <div className="p-6 bg-zinc-950 border-t border-zinc-800 flex flex-col sm:flex-row gap-3 justify-between items-center">
          <p className="text-xs text-zinc-500 text-center sm:text-left">
            Haz clic en <b>Enviar Recordatorio</b> para enviarle esta pre-evaluación directamente.
          </p>
          <div className="flex gap-2.5 w-full sm:w-auto justify-end">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 text-xs font-bold rounded-xl transition cursor-pointer border border-zinc-800"
            >
              Cerrar
            </button>
            <button
              type="button"
              onClick={handleSendWhatsApp}
              disabled={pendingCount === 0}
              className={`px-5 py-2.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 shrink-0 ${
                pendingCount === 0 
                  ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed border border-zinc-850'
                  : 'bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer hover:shadow-lg hover:shadow-emerald-500/10 active:scale-95'
              }`}
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>Enviar Recordatorio</span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
