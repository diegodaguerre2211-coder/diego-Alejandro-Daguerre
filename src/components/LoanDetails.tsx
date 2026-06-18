import React, { useState } from 'react';
import { 
  X, 
  CheckCircle, 
  Clock, 
  Landmark, 
  DollarSign, 
  Calendar, 
  Sparkles, 
  CreditCard, 
  ChevronRight, 
  Loader2,
  Printer,
  Share2,
  FileText,
  Send,
  Clipboard,
  Check,
  AlertCircle,
  Trash2,
  Mail as MailIcon,
  Edit
} from 'lucide-react';
import { Loan, Client, Installment, Payment } from '../types';
import { formatCurrency } from '../utils/format';
import { Timestamp } from 'firebase/firestore';

interface LoanDetailsProps {
  loan: Loan;
  client?: Client | null;
  onClose: () => void;
  onRegisterPayment: (loanId: string, installmentNumber: number, paymentAmount: number, note?: string) => Promise<void>;
  onToggleInstallmentStatus?: (loanId: string, installmentNumber: number, isPaid: boolean) => Promise<void>;
  onShowPromissoryNote?: (loan: Loan) => void;
  onDeleteLoan?: (loanId: string) => void;
  onEditLoan?: (loan: Loan) => void;
}

export default function LoanDetails({ loan, client, onClose, onRegisterPayment, onToggleInstallmentStatus, onShowPromissoryNote, onDeleteLoan, onEditLoan }: LoanDetailsProps) {
  const [selectedInstallmentNum, setSelectedInstallmentNum] = useState<number>(() => {
    // Default to the first pending or partially paid installment
    const firstActive = loan.installments.find(i => i.status !== 'paid');
    return firstActive ? firstActive.number : 1;
  });

  const [paymentAmountStr, setPaymentAmountStr] = useState('');
  const [paymentNote, setPaymentNote] = useState('');
  const [isRegistering, setIsRegistering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  // New tab and Mora states
  const [activeTab, setActiveTab] = useState<'pay' | 'mora'>('pay');
  const [moraAmount, setMoraAmount] = useState('1000');
  const [moraOption, setMoraOption] = useState<'charge' | 'waive'>('charge');
  const [copiedGeneral, setCopiedGeneral] = useState(false);
  const [copiedMora, setCopiedMora] = useState(false);

  // Overdue calculation helper
  const getDaysOverdue = (dueDateStr: Timestamp): number => {
    const due = dueDateStr.toDate();
    const now = new Date();
    
    // Normalize date boundaries to midnight
    const todayVal = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const dueVal = Date.UTC(due.getFullYear(), due.getMonth(), due.getDate());
    
    const diffTime = todayVal - dueVal;
    const diffDays = Math.floor(diffTime / (1000 * 60 * 60 * 24));
    return diffDays > 0 ? diffDays : 0;
  };

  const selectedInst = loan.installments.find(i => i.number === selectedInstallmentNum);
  const remainingForSelectedInst = selectedInst ? selectedInst.amount - selectedInst.paidAmount : 0;
  const daysOverdue = selectedInst ? getDaysOverdue(selectedInst.dueDate) : 0;

  const handleApplyPercentage = (pct: number) => {
    if (!selectedInst) return;
    const val = (selectedInst.amount * pct) / 100;
    setPaymentAmountStr(val.toFixed(2));
  };

  const handlePayFullInstallment = () => {
    if (!selectedInst) return;
    setPaymentAmountStr(remainingForSelectedInst.toFixed(2));
  };

  const handleSubmitPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const amt = parseFloat(paymentAmountStr) || 0;
    if (amt <= 0) {
      setError('Por favor, ingrese un monto superior a 0.');
      return;
    }

    if (amt > remainingForSelectedInst + 0.05) { // Allow minor floating point wiggle room
      setError(`El pago supera el saldo pendiente de la cuota ($${formatCurrency(remainingForSelectedInst)}).`);
      return;
    }

    setIsRegistering(true);
    try {
      await onRegisterPayment(
        loan.id,
        selectedInstallmentNum,
        amt,
        paymentNote.trim() || undefined
      );
      setSuccess('Pago registrado correctamente.');
      setPaymentAmountStr('');
      setPaymentNote('');
      
      // Auto-set selected installment to next unpaid if this one was fully paid
      setTimeout(() => {
        setSuccess(null);
      }, 3000);
    } catch (err: any) {
      setError(err.message || 'Error al guardar el pago');
    } finally {
      setIsRegistering(false);
    }
  };

  // Generate budget/arrears delay message
  const getMoraNotificationMessage = () => {
    if (!selectedInst) return '';
    const nameStr = loan.clientName || 'Cliente';
    const num = selectedInst.number;
    const remainingVal = formatCurrency(remainingForSelectedInst);
    const baseDueStr = selectedInst.dueDate.toDate().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
    
    let msg = `Hola *${nameStr}*, le acercamos un aviso sobre el estado de su préstamo:\n\n`;
    msg += `📌 *Cuota Nro:* ${num}\n`;
    msg += `📅 *Vencimiento original:* ${baseDueStr}\n`;
    msg += `⚠️ *Retraso acumulado:* ${daysOverdue} días de mora\n\n`;
    
    if (moraOption === 'charge') {
      const moraVal = parseFloat(moraAmount) || 0;
      const totalInstToPay = remainingForSelectedInst + moraVal;
      msg += `El saldo pendiente es de *$${remainingVal}*. Debido a la de demora, se adicionará un cargo de interés/mora por *$${formatCurrency(moraVal)}*.\n\n`;
      msg += `💰 *Monto total a regularizar:* *$${formatCurrency(totalInstToPay)}*\n\n`;
    } else {
      msg += `El saldo pendiente es de *$${remainingVal}*. Entendemos la situación, por lo que *bonificaremos la mora del período* de forma extraordinaria.\n\n`;
      msg += `💰 *Monto a regularizar:* *$${remainingVal}* (Sin recargos)\n\n`;
    }
    
    msg += `Agradecemos que pueda regularizar su situación a la brevedad. Por favor, remítanos el comprobante correspondiente una vez realizado el pago. ¡Muchas gracias!`;
    return msg;
  };

  const getCompleteSummaryMessage = () => {
    const nameStr = loan.clientName || 'Cliente';
    const totalBorrowed = formatCurrency(loan.amount);
    const totalToPay = formatCurrency(loan.totalAmountToPay);
    const totalPaidStr = formatCurrency(loan.totalPaid);
    const remainingStr = formatCurrency(loan.remainingAmount);
    
    // Count paid and unpaid installments
    const paidCount = loan.installments.filter(i => i.status === 'paid').length;
    const totalCount = loan.installments.length;
    
    // Check if there are overdue ones
    const overdueInsts = loan.installments.filter(i => i.status !== 'paid' && getDaysOverdue(i.dueDate) > 0);
    
    let msg = `📊 *ESTADO DE CUENTA - ${nameStr.toUpperCase()}*\n\n`;
    msg += `Le compartimos el informe general de su crédito activo:\n\n`;
    msg += `💵 *Capital Solicitado:* $${totalBorrowed}\n`;
    msg += `📈 *Monto Total a Devolver:* $${totalToPay}\n`;
    msg += `✅ *Monto Devuelto:* $${totalPaidStr}\n`;
    msg += `⏳ *Saldo Deudor Restante:* *$${remainingStr}*\n\n`;
    msg += `📅 *Cuotas pagadas:* ${paidCount} de ${totalCount}\n\n`;
    
    if (overdueInsts.length > 0) {
      msg += `⚠️ *Aviso de Mora / Cuotas Vencidas:*\n`;
      overdueInsts.forEach(i => {
        const days = getDaysOverdue(i.dueDate);
        const rem = i.amount - i.paidAmount;
        msg += `• *Cuota ${i.number}* venció el ${i.dueDate.toDate().toLocaleDateString('es-ES')} (${days} días de retraso) - Pendiente: *$${formatCurrency(rem)}*\n`;
      });
      msg += `\n`;
    } else {
      msg += `✨ *¡Felicitaciones!* Sus cuotas se encuentran al día.\n\n`;
    }
    
    msg += `Por consultas, pagos y transferencias, responda directamente a este chat.`;
    return msg;
  };

  const handleCopyGeneral = async () => {
    try {
      await navigator.clipboard.writeText(getCompleteSummaryMessage());
      setCopiedGeneral(true);
      setTimeout(() => setCopiedGeneral(false), 2000);
    } catch (err) {
      console.error('Failed to copy', err);
    }
  };

  const handleWhatsAppGeneral = () => {
    const textUtf8 = encodeURIComponent(getCompleteSummaryMessage());
    const cleanPhone = client?.phone ? client.phone.replace(/[^0-9]/g, '') : '';
    const url = `https://api.whatsapp.com/send?${cleanPhone ? `phone=${cleanPhone}&` : ''}text=${textUtf8}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleEmailGeneral = () => {
    const emailStr = client?.email || '';
    const subject = encodeURIComponent(`Estado de Cuenta - Préstamo de ${loan.clientName}`);
    const body = encodeURIComponent(getCompleteSummaryMessage());
    const url = `mailto:${emailStr}?subject=${subject}&body=${body}`;
    window.location.href = url;
  };

  const handleCopyMora = async () => {
    try {
      await navigator.clipboard.writeText(getMoraNotificationMessage());
      setCopiedMora(true);
      setTimeout(() => setCopiedMora(false), 2000);
    } catch (err) {
      console.error('Failed to copy', err);
    }
  };

  const handleWhatsAppMora = () => {
    const textUtf8 = encodeURIComponent(getMoraNotificationMessage());
    const cleanPhone = client?.phone ? client.phone.replace(/[^0-9]/g, '') : '';
    const url = `https://api.whatsapp.com/send?${cleanPhone ? `phone=${cleanPhone}&` : ''}text=${textUtf8}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleEmailMora = () => {
    const emailStr = client?.email || '';
    const subject = encodeURIComponent(`Aviso de Mora - Cuota ${selectedInstallmentNum}`);
    const body = encodeURIComponent(getMoraNotificationMessage());
    const url = `mailto:${emailStr}?subject=${subject}&body=${body}`;
    window.location.href = url;
  };

  // Compile history of all payments made to this loan
  const allPayments: (Payment & { installmentNum: number })[] = [];
  loan.installments.forEach(inst => {
    if (inst.payments) {
      inst.payments.forEach(p => {
        allPayments.push({
          ...p,
          installmentNum: inst.number
        });
      });
    }
  });
  // Sort payments by date descending
  allPayments.sort((a, b) => b.date.toMillis() - a.date.toMillis());

  // Calculate percentage paid
  const totalPaidPercent = loan.totalAmountToPay > 0 
    ? (loan.totalPaid / loan.totalAmountToPay) * 100 
    : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-1.5 sm:p-4 animate-fade-in">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-zinc-950/70 backdrop-blur-sm" onClick={onClose} />

      {/* Box */}
      <div className="relative w-full max-w-4xl bg-zinc-950 border border-zinc-800 rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col md:flex-row text-white z-10 h-full max-h-[95vh] md:max-h-[85vh] overflow-y-auto md:overflow-hidden mx-1">
        <button 
          onClick={onClose} 
          className="absolute top-3 right-3 sm:top-5 sm:right-5 p-2 rounded-full hover:bg-zinc-800 text-zinc-400 hover:text-white transition z-30"
          type="button"
        >
          <X className="w-5 h-5" />
        </button>

        {/* LEFT COLUMN: Loan and Client Summary & Instalment List */}
        <div className="flex-1 p-4 sm:p-6 md:p-8 md:overflow-y-auto border-b md:border-b-0 md:border-r border-zinc-850 custom-scrollbar">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 pr-10 sm:pr-0">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-2xl overflow-hidden bg-zinc-800 border border-zinc-700 shrink-0 flex items-center justify-center">
                {client?.avatarUrl ? (
                  <img 
                    src={client.avatarUrl} 
                    alt="" 
                    className="w-full h-full object-cover" 
                    referrerPolicy="no-referrer"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-pink-300 font-bold bg-gradient-to-br from-indigo-500/20 to-pink-500/20 text-lg">
                    {loan.clientName?.[0] || '?'}
                  </div>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <span className="text-[10px] uppercase tracking-widest text-zinc-500 font-bold">Ficha de Préstamo</span>
                <h3 className="text-xl md:text-2xl font-bold font-display mt-0.5 text-zinc-100 whitespace-nowrap md:whitespace-normal overflow-x-auto md:overflow-visible scrollbar-none pb-0.5 block leading-tight">{loan.clientName}</h3>
                <p className="text-xs text-zinc-400 font-mono mt-0.5">DNI: {loan.clientDni}</p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 shrink-0">
              {onShowPromissoryNote && (
                <button
                  onClick={() => onShowPromissoryNote(loan)}
                  type="button"
                  title="Ver, imprimir o enviar el Pagaré de este préstamo"
                  className="px-4 py-2.5 bg-orange-600/10 hover:bg-orange-600/25 border border-orange-500/30 hover:border-orange-500 text-orange-200 hover:text-white rounded-xl text-xs font-bold transition flex items-center gap-2 active:scale-95 duration-150"
                >
                  <FileText className="w-4 h-4 text-orange-400 shrink-0" />
                  <span>Ver Pagaré</span>
                </button>
              )}
              <button
                onClick={() => window.print()}
                type="button"
                title="Imprimir balance / PDF de estado"
                className="px-4 py-2.5 bg-zinc-900 border border-zinc-800 hover:border-zinc-700 rounded-xl hover:bg-zinc-850 text-zinc-300 hover:text-white transition flex items-center gap-2 text-xs font-bold active:scale-95 duration-150"
              >
                <Printer className="w-4 h-4 text-indigo-400 shrink-0" />
                <span>Imprimir PDF</span>
              </button>
              {onEditLoan && (
                <button
                  onClick={() => onEditLoan(loan)}
                  type="button"
                  title="Editar condiciones o fechas de este préstamo"
                  className="px-4 py-2.5 bg-amber-600/10 hover:bg-amber-600 border border-amber-500/20 hover:border-amber-500 text-amber-200 hover:text-white rounded-xl text-xs font-bold transition flex items-center gap-2 active:scale-95 duration-150"
                >
                  <Edit className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Editar Préstamo</span>
                </button>
              )}
              {onDeleteLoan && (
                <button
                  onClick={() => onDeleteLoan(loan.id)}
                  type="button"
                  title="Eliminar este préstamo permanentemente"
                  className="px-4 py-2.5 bg-rose-600/10 hover:bg-rose-600 border border-rose-500/20 hover:border-rose-500 text-rose-450 hover:text-white rounded-xl text-xs font-bold transition flex items-center gap-2 active:scale-95 duration-150"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>Eliminar Préstamo</span>
                </button>
              )}
            </div>
          </div>

          {/* Progress bar info */}
          <div className="mb-6 space-y-2">
            <div className="flex justify-between items-end text-xs font-semibold">
              <span className="text-zinc-400">Progreso de Devolución</span>
              <span className="font-mono text-emerald-400">{totalPaidPercent.toFixed(1)}% Cobrado</span>
            </div>
            <div className="h-2 w-full bg-zinc-800 rounded-full overflow-hidden">
              <div 
                className="h-full bg-emerald-500 rounded-full transition-all duration-500" 
                style={{ width: `${Math.min(totalPaidPercent, 100)}%` }}
              />
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-3 gap-3 mb-6 bg-zinc-900/50 p-4 rounded-2xl border border-zinc-850 text-center">
            <div>
              <span className="text-[10px] uppercase text-zinc-400 tracking-wider">Otorgado</span>
              <div className="text-sm font-bold font-mono mt-1 text-zinc-200">${formatCurrency(loan.amount)}</div>
            </div>
            <div>
              <span className="text-[10px] uppercase text-zinc-400 tracking-wider">Total Deuda</span>
              <div className="text-sm font-bold font-mono mt-1 text-zinc-200">${formatCurrency(loan.totalAmountToPay)}</div>
            </div>
            <div>
              <span className="text-[10px] uppercase text-zinc-400 tracking-wider">Pendiente</span>
              <div className="text-sm font-bold font-mono mt-1 text-orange-400">${formatCurrency(loan.remainingAmount)}</div>
            </div>
          </div>

          {/* Client Details if available */}
          {client && (
            <div className="mb-6 p-4 bg-zinc-900/30 rounded-2xl border border-zinc-850/60 space-y-2 text-sm text-zinc-300">
              <span className="text-[10px] uppercase font-bold text-zinc-500 block mb-1">Contacto del Cliente</span>
              <div><strong className="text-zinc-400">Tel:</strong> {client.phone || 'No especificado'}</div>
              <div><strong className="text-zinc-400">Dir:</strong> {client.address || 'No especificada'}</div>
              <div><strong className="text-zinc-400">Ciudad:</strong> {client.city || 'No especificada'}</div>
            </div>
          )}

          {/* Installment grid list */}
          <div>
            <h4 className="text-xs uppercase font-bold tracking-wider text-zinc-400 mb-3">Plan de Cuotas</h4>
            <div className="space-y-2 max-h-56 overflow-y-auto pr-1.5 custom-scrollbar">
              {loan.installments.map((inst) => {
                const instDaysOverdue = inst.status !== 'paid' ? getDaysOverdue(inst.dueDate) : 0;
                return (
                  <button
                    key={inst.number}
                    onClick={() => setSelectedInstallmentNum(inst.number)}
                    className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all text-left ${
                      selectedInstallmentNum === inst.number
                        ? 'bg-indigo-600/10 border-indigo-500'
                        : 'bg-zinc-900 hover:bg-zinc-850 border-zinc-850'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      {inst.status === 'paid' ? (
                        <CheckCircle className="w-5 h-5 text-emerald-400 shrink-0" />
                      ) : inst.status === 'partially_paid' ? (
                        <Clock className="w-5 h-5 text-orange-400 animate-pulse shrink-0" />
                      ) : (
                        <Clock className="w-5 h-5 text-zinc-500 shrink-0" />
                      )}
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-bold">Cuota {inst.number}</span>
                          {instDaysOverdue > 0 && (
                            <span className="px-2 py-0.5 bg-rose-500/10 text-rose-400 border border-rose-500/20 rounded-md text-[9px] font-bold animate-pulse font-mono shrink-0">
                              ⚠️ Atraso {instDaysOverdue} d.
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-zinc-400 font-mono mt-0.5">
                          Vence: {inst.dueDate.toDate().toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}
                        </div>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-sm font-bold font-mono block">${formatCurrency(inst.amount)}</span>
                      <span className="text-[10px] text-zinc-400">
                        {inst.status === 'paid' 
                          ? 'Saldado' 
                          : inst.paidAmount > 0 
                            ? `Falta: $${formatCurrency(inst.amount - inst.paidAmount)}` 
                            : 'Pendiente'
                        }
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Receive Payment and Payment Logs */}
        <div className="flex-1 p-4 sm:p-6 md:p-8 bg-zinc-900 md:overflow-y-auto flex flex-col justify-between custom-scrollbar">
          <div>
            {/* Elegant Tab Selectors */}
            <div className="flex border-b border-zinc-800 mb-6 font-display text-xs">
              <button
                type="button"
                onClick={() => setActiveTab('pay')}
                className={`flex-1 pb-3 text-center font-bold tracking-wider uppercase border-b-2 transition-all flex items-center justify-center gap-1.5 ${
                  activeTab === 'pay'
                    ? 'border-indigo-500 text-indigo-400'
                    : 'border-transparent text-zinc-500 hover:text-zinc-350'
                }`}
              >
                <CreditCard className="w-3.5 h-3.5 shrink-0" />
                <span>Registrar Cobro</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('mora')}
                className={`flex-1 pb-3 text-center font-bold tracking-wider uppercase border-b-2 transition-all flex items-center justify-center gap-1.5 ${
                  activeTab === 'mora'
                    ? 'border-indigo-500 text-indigo-400'
                    : 'border-transparent text-zinc-500 hover:text-zinc-350'
                }`}
              >
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>Mora y Mensajes</span>
              </button>
            </div>

            {error && (
              <div className="p-3 bg-red-500/15 border border-red-500/30 text-red-300 rounded-xl text-xs mb-4">
                {error}
              </div>
            )}
            {success && (
              <div className="p-3 bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 rounded-xl text-xs mb-4">
                {success}
              </div>
            )}

            {activeTab === 'pay' ? (
              selectedInst ? (
                <div className="space-y-5">
                  {/* Visual state toggle selectors */}
                  <div className="space-y-1.5">
                    <span className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                      Estado rápido de la cuota
                    </span>
                    <div className="bg-zinc-950 p-1 border border-zinc-800 rounded-2xl flex gap-1 shadow-inner">
                      <button
                        type="button"
                        disabled={isRegistering}
                        onClick={async () => {
                          if (onToggleInstallmentStatus) {
                            setIsRegistering(true);
                            setError(null);
                            setSuccess(null);
                            try {
                              await onToggleInstallmentStatus(loan.id, selectedInstallmentNum, false);
                              setSuccess('Cuota revertida a Adeudada.');
                            } catch (err: any) {
                              setError(err.message || 'Error al cambiar estado');
                            } finally {
                              setIsRegistering(false);
                            }
                          }
                        }}
                        className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                          selectedInst.status !== 'paid'
                            ? 'bg-rose-500/15 text-rose-400 border border-rose-500/20 shadow-md'
                            : 'text-zinc-500 hover:text-rose-400 hover:bg-rose-500/5'
                        }`}
                      >
                        <Clock className="w-3.5 h-3.5" />
                        <span>Adeudada</span>
                      </button>
                      <button
                        type="button"
                        disabled={isRegistering}
                        onClick={async () => {
                          if (onToggleInstallmentStatus) {
                            setIsRegistering(true);
                            setError(null);
                            setSuccess(null);
                            try {
                              await onToggleInstallmentStatus(loan.id, selectedInstallmentNum, true);
                              setSuccess('Cuota marcada como Pagada.');
                            } catch (err: any) {
                              setError(err.message || 'Error al cambiar estado');
                            } finally {
                              setIsRegistering(false);
                            }
                          }
                        }}
                        className={`flex-1 py-1.5 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
                          selectedInst.status === 'paid'
                            ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/20 shadow-md'
                            : 'text-zinc-500 hover:text-emerald-400 hover:bg-emerald-500/5'
                        }`}
                      >
                        <CheckCircle className="w-3.5 h-3.5" />
                        <span>Pagada</span>
                      </button>
                    </div>
                  </div>

                  {selectedInst.status === 'paid' ? (
                    <div className="p-6 bg-zinc-950/60 rounded-2xl border border-zinc-800 text-center space-y-2">
                      <CheckCircle className="w-8 h-8 text-emerald-400 mx-auto" />
                      <h4 className="font-bold text-zinc-100">Cuota {selectedInstallmentNum} Cobrada</h4>
                      <p className="text-xs text-zinc-400 leading-relaxed">
                        Esta cuota del préstamo ya ha sido pagada en su totalidad. Puedes cambiar su estado de nuevo a "Adeudada" arriba si lo necesitas.
                      </p>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmitPayment} className="space-y-4">
                      <div className="bg-zinc-950 p-4 rounded-xl border border-zinc-800 flex justify-between items-center text-sm">
                        <div>
                          <span className="text-xs text-zinc-400 block p-0">Cobranza para Cuota {selectedInstallmentNum}</span>
                          <span className="font-bold text-zinc-200">Saldo pendiente</span>
                        </div>
                        <div className="text-right">
                          <span className="font-bold font-mono text-amber-500 text-base">${formatCurrency(remainingForSelectedInst)}</span>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                          Monto a Cobrar ($) *
                        </label>
                        <div className="relative">
                          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 font-bold">$</span>
                          <input
                            type="number"
                            step="0.01"
                            placeholder="Ej. 1500.00"
                            value={paymentAmountStr}
                            onChange={(e) => setPaymentAmountStr(e.target.value)}
                            className="w-full pl-7 pr-24 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm font-mono text-white"
                            required
                          />
                          <button
                            type="button"
                            onClick={handlePayFullInstallment}
                            className="absolute right-2 top-1/2 -translate-y-1/2 bg-indigo-500 hover:bg-indigo-600 text-white text-[10px] px-2.5 py-1 rounded font-bold transition-all"
                          >
                            Pagar Todo
                          </button>
                        </div>
                      </div>

                      {/* Quick helper percentages as requested (pagó el 10%, 20%, etc) */}
                      <div>
                        <span className="block text-[9px] font-bold uppercase tracking-wider text-zinc-400 mb-1.5">Sugerencias rápidas (de la cuota)</span>
                        <div className="flex gap-2">
                          <button 
                            type="button" 
                            onClick={() => handleApplyPercentage(10)}
                            className="px-3 py-1 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700/60 rounded text-xs transition"
                          >
                            10%
                          </button>
                          <button 
                            type="button" 
                            onClick={() => handleApplyPercentage(20)}
                            className="px-3 py-1 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700/60 rounded text-xs transition"
                          >
                            20%
                          </button>
                          <button 
                            type="button" 
                            onClick={() => handleApplyPercentage(50)}
                            className="px-3 py-1 bg-zinc-800 hover:bg-zinc-700 border border-zinc-700/60 rounded text-xs transition"
                          >
                            50%
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                          Nota u Observaciones
                        </label>
                        <input
                          type="text"
                          placeholder="Ej. Pagado en efectivo"
                          value={paymentNote}
                          onChange={(e) => setPaymentNote(e.target.value)}
                          className="w-full px-3 py-2 bg-zinc-800 border border-zinc-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm text-white"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={isRegistering}
                        className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-sm transition-all flex items-center justify-center gap-2"
                      >
                        {isRegistering ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <span>Registrar Pago</span>
                        )}
                      </button>
                    </form>
                  )}
                </div>
              ) : (
                <p className="text-zinc-500 text-sm">Seleccione una cuota del plan a la izquierda para registrar un cobro.</p>
              )
            ) : (
              /* Mora and Message reporting Section as explicitly requested */
              <div className="space-y-5 animate-fade-in text-xs sm:text-sm">
                {/* General Ledger report builder */}
                <div className="p-4 bg-zinc-950/60 rounded-2xl border border-zinc-800 space-y-3">
                  <div className="flex justify-between items-center">
                    <div>
                      <h4 className="font-bold text-zinc-100 text-sm">Informe de Cuenta</h4>
                      <p className="text-[10px] text-zinc-400">Total devuelto, pendiente y cuotas de este préstamo</p>
                    </div>
                    <FileText className="w-5 h-5 text-indigo-400 shrink-0" />
                  </div>
                  
                  <div className="flex gap-2 font-sans">
                    <button
                      type="button"
                      onClick={handleCopyGeneral}
                      className="flex-1 py-2 bg-zinc-900 hover:bg-zinc-850 text-zinc-200 border border-zinc-800 rounded-xl font-bold flex items-center justify-center gap-1.5 transition active:scale-95 duration-100 text-xs cursor-pointer"
                    >
                      {copiedGeneral ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span>¡Copiado!</span>
                        </>
                      ) : (
                        <>
                          <Clipboard className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleEmailGeneral}
                      className="flex-1 py-2 bg-indigo-600/10 hover:bg-indigo-600 text-indigo-455 hover:text-white border border-indigo-500/20 hover:border-transparent rounded-xl font-bold flex items-center justify-center gap-1.5 transition active:scale-95 duration-100 text-xs cursor-pointer text-indigo-400"
                      title="Enviar estado de cuenta por Correo Electrónico"
                    >
                      <MailIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>Email</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleWhatsAppGeneral}
                      className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center justify-center gap-1.5 transition active:scale-95 duration-100 text-xs cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5 shrink-0" />
                      <span>WhatsApp</span>
                    </button>
                  </div>
                </div>

                {/* Overdue alert presets */}
                {selectedInst ? (
                  <div className="space-y-4 pt-1">
                    <div className="flex items-center gap-2 text-zinc-400 text-[10px] tracking-wider uppercase font-bold">
                      <Clock className="w-4 h-4 text-orange-400" />
                      <span>Mora Individual Cuota {selectedInstallmentNum}</span>
                    </div>

                    <div className="bg-zinc-950/40 p-3.5 rounded-xl border border-zinc-800 space-y-2">
                      <div className="flex justify-between items-center text-xs">
                        <span className="text-zinc-400">Estado e historial:</span>
                        {daysOverdue > 0 ? (
                          <span className="font-bold text-rose-400 bg-rose-500/10 px-2.5 py-1 rounded-md border border-rose-500/20 text-[10px] flex items-center gap-1">
                            ⚠️ Vencida por {daysOverdue} días
                          </span>
                        ) : selectedInst.status === 'paid' ? (
                          <span className="font-bold text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-md border border-emerald-500/20 text-[10px]">
                            Cobrada
                          </span>
                        ) : (
                          <span className="font-bold text-zinc-400 bg-zinc-800 px-2.5 py-1 rounded-md border border-zinc-700 text-[10px]">
                            Al día (No vencida)
                          </span>
                        )}
                      </div>
                      
                      {daysOverdue > 0 && (
                        <div className="text-[10px] leading-relaxed text-zinc-400 mt-1 bg-zinc-950 p-2.5 rounded-xl border border-zinc-800 font-sans">
                          Aviso de mora basado en la fecha límite (<strong className="text-zinc-200">{selectedInst.dueDate.toDate().toLocaleDateString('es-ES')}</strong>). Despúes de este término, se contabilizan los días impagos.
                        </div>
                      )}
                    </div>

                    {selectedInst.status !== 'paid' && (
                      <div className="space-y-4">
                        {/* Late fee settings toggle buttons */}
                        <div className="space-y-2">
                          <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                            Decisión de Cargo Extra por Mora
                          </label>
                          <div className="grid grid-cols-2 gap-2 bg-zinc-950 p-1 rounded-xl border border-zinc-800">
                            <button
                              type="button"
                              onClick={() => setMoraOption('charge')}
                              className={`py-2 px-3 text-xs font-bold rounded-lg transition-all ${
                                moraOption === 'charge'
                                  ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                                  : 'text-zinc-500 hover:text-zinc-300'
                              }`}
                            >
                              Adicionar Recargo
                            </button>
                            <button
                              type="button"
                              onClick={() => setMoraOption('waive')}
                              className={`py-2 px-3 text-xs font-bold rounded-lg transition-all ${
                                moraOption === 'waive'
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                                  : 'text-zinc-500 hover:text-zinc-300'
                              }`}
                            >
                              Condonar / Sin Mora
                            </button>
                          </div>
                        </div>

                        {moraOption === 'charge' && (
                          <div className="space-y-1.5 animate-fade-in">
                            <div className="flex justify-between text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
                              <span>Monto de Mora ($)</span>
                              <span className="text-rose-400 font-mono">se cobrará</span>
                            </div>
                            <div className="relative">
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 font-bold">$</span>
                              <input
                                type="number"
                                value={moraAmount}
                                onChange={(e) => setMoraAmount(e.target.value)}
                                className="w-full bg-zinc-800 border border-zinc-700 pl-7 pr-3 py-2 px-2.5 rounded-xl font-bold font-mono text-zinc-100 text-xs focus:outline-none focus:ring-1 focus:ring-indigo-500"
                              />
                            </div>
                            {/* Fast presets for Late Fees */}
                            <div className="flex gap-1.5 pt-1">
                              {['300', '500', '1000', '1500', '2000'].map(preset => (
                                <button
                                  type="button"
                                  key={preset}
                                  onClick={() => setMoraAmount(preset)}
                                  className={`px-2.5 py-1 text-[10px] font-mono font-bold rounded border transition ${
                                    moraAmount === preset
                                      ? 'bg-indigo-600/10 text-indigo-400 border-indigo-500'
                                      : 'bg-zinc-950 text-zinc-400 border-zinc-800 hover:border-zinc-700'
                                  }`}
                                >
                                  ${preset}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Live message notification preview */}
                        <div className="space-y-1.5">
                          <span className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider">Vista previa de mensaje:</span>
                          <div className="bg-zinc-950 rounded-xl p-3 border border-zinc-850 max-h-40 overflow-y-auto font-mono text-[10px] text-zinc-300 whitespace-pre-line leading-normal custom-scrollbar select-all">
                            {getMoraNotificationMessage()}
                          </div>
                        </div>

                        {/* Copy / Message trigger links */}
                        <div className="flex gap-2 font-sans">
                          <button
                            type="button"
                            onClick={handleCopyMora}
                            className="flex-1 py-2 bg-zinc-900 hover:bg-zinc-850 text-zinc-200 border border-zinc-800 rounded-xl font-bold flex items-center justify-center gap-1.5 transition active:scale-95 duration-100 text-xs cursor-pointer"
                          >
                            {copiedMora ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                <span>¡Copiado!</span>
                              </>
                            ) : (
                              <>
                                <Clipboard className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                                <span>Copiar</span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={handleEmailMora}
                            className="flex-1 py-2 bg-indigo-600/10 hover:bg-indigo-600 text-indigo-400 hover:text-white border border-indigo-500/20 hover:border-transparent rounded-xl font-bold flex items-center justify-center gap-1.5 transition active:scale-95 duration-100 text-xs cursor-pointer"
                            title="Enviar aviso de mora por Correo Electrónico"
                          >
                            <MailIcon className="w-3.5 h-3.5 shrink-0" />
                            <span>Email</span>
                          </button>
                          <button
                            type="button"
                            onClick={handleWhatsAppMora}
                            className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold flex items-center justify-center gap-1.5 transition active:scale-95 duration-100 text-xs cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5 shrink-0" />
                            <span>WhatsApp</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {selectedInst.status === 'paid' && (
                      <div className="p-5 bg-zinc-950/40 rounded-xl border border-zinc-800 text-center space-y-2 text-zinc-400">
                        <CheckCircle className="w-7 h-7 text-emerald-400 mx-auto" />
                        <h4 className="font-semibold text-zinc-300 text-xs">Cuota completada</h4>
                        <p className="text-[10px] leading-relaxed">
                          La cuota {selectedInstallmentNum} se encuentra cobrada y líquida, por lo que no requiere cálculo de mora. Puede seleccionar otra cuota impaga a la izquierda.
                        </p>
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-zinc-500 text-xs text-center italic">Seleccione una cuota a la izquierda para ver su mora acumulada.</p>
                )}
              </div>
            )}
          </div>

          {/* Payment Logs List - only visible under Pay tab to keep Mora section clean */}
          {activeTab === 'pay' && (
            <div className="mt-6 pt-6 border-t border-zinc-800/80">
              <h4 className="text-xs uppercase font-bold tracking-wider text-zinc-400 mb-3">Historial de Cobros de este Préstamo</h4>
              {allPayments.length === 0 ? (
                <p className="text-zinc-500 text-xs italic">Aún no se registraron cobros para este préstamo.</p>
              ) : (
                <div className="space-y-2 max-h-36 overflow-y-auto pr-1.5 custom-scrollbar">
                  {allPayments.map((pay) => (
                    <div key={pay.id} className="p-2.5 bg-zinc-950 rounded-lg text-xs flex justify-between items-center">
                      <div>
                        <div className="flex items-center gap-1.5 font-semibold text-zinc-300">
                          <span>Pago Recibido (Cuota {pay.installmentNum})</span>
                        </div>
                        {pay.note && <div className="text-[10px] text-zinc-400 mt-0.5">Nota: {pay.note}</div>}
                        <div className="text-[9px] text-zinc-550 mt-0.5 font-mono">
                          {pay.date.toDate().toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </div>
                      </div>
                      <span className="font-bold text-emerald-400 font-mono">+${formatCurrency(pay.amount)}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Absolute high-fidelity printable state of account statement (only visible in print mode) */}
      <div id="printable-statement" className="hidden print:block p-8 bg-white text-black font-sans w-full max-w-4xl mx-auto">
        <style dangerouslySetInnerHTML={{ __html: `
          @media print {
            body {
              background: white !important;
              color: black !important;
            }
            body > * {
              display: none !important;
            }
            #printable-statement {
              display: block !important;
              position: absolute;
              left: 20px;
              top: 20px;
              width: calc(100% - 40px);
              background: white !important;
              color: black !important;
              z-index: 9999999 !important;
            }
            #printable-statement table {
              width: 100% !important;
              border-collapse: collapse !important;
            }
            #printable-statement table th, #printable-statement table td {
              border: 1px solid #ddd !important;
              padding: 8px !important;
            }
            #printable-statement table th {
              background-color: #f2f2f2 !important;
              color: #000 !important;
            }
          }
        ` }} />
        
        <div className="border-b-2 border-zinc-900 pb-4 mb-6 flex justify-between items-start">
          <div>
            <h1 className="text-2xl font-black uppercase tracking-tight">Estado de Cuenta de Préstamo</h1>
            <p className="text-xs text-zinc-500 font-mono mt-1">Informe Emitido: {new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
          </div>
          <div className="text-right">
            <h2 className="text-lg font-bold uppercase text-indigo-700">Sistema Cartera Préstamos</h2>
            <p className="text-xs text-zinc-500">Gestión Integral de Cobranza</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-6 mb-8 text-xs bg-zinc-50 p-4 rounded-xl border border-zinc-200">
          <div>
            <h3 className="font-bold text-zinc-400 uppercase text-[9px] tracking-wide mb-1">Datos del Cliente</h3>
            <p className="text-sm font-bold text-zinc-900">{loan.clientName}</p>
            <p className="mt-0.5"><strong>DNI:</strong> {loan.clientDni}</p>
            {client?.phone && <p className="mt-0.5"><strong>Teléfono:</strong> {client.phone}</p>}
            {client?.address && <p className="mt-0.5"><strong>Dirección:</strong> {client.address}</p>}
          </div>
          <div>
            <h3 className="font-bold text-zinc-400 uppercase text-[9px] tracking-wide mb-1">Resumen del Crédito</h3>
            <p className="text-sm font-bold text-indigo-900">Monto Otorgado: ${formatCurrency(loan.amount)}</p>
            <p className="mt-0.5"><strong>Total a Devolver:</strong> ${formatCurrency(loan.totalAmountToPay)} (Interés: {loan.interestRate}%)</p>
            <p className="mt-0.5"><strong>Total Cobrado:</strong> ${formatCurrency(loan.totalPaid)}</p>
            <p className="mt-0.5"><strong>Saldo Pendiente:</strong> ${formatCurrency(loan.remainingAmount)}</p>
          </div>
        </div>

        <h3 className="text-xs font-bold uppercase tracking-wide text-zinc-500 mb-2">Cronograma y Estado de Cuotas</h3>
        <table className="w-full text-left text-xs border-collapse border border-zinc-200">
          <thead>
            <tr className="bg-zinc-150 text-zinc-700 font-bold border-b border-zinc-300">
              <th className="p-2 border border-zinc-200">Cuota</th>
              <th className="p-2 border border-zinc-200">Vencimiento</th>
              <th className="p-2 border border-zinc-200 text-right">Monto Cuota</th>
              <th className="p-2 border border-zinc-200 text-right">Monto Pagado</th>
              <th className="p-2 border border-zinc-200 text-right">Saldo Restante</th>
              <th className="p-2 border border-zinc-200">Estado / Mora</th>
            </tr>
          </thead>
          <tbody>
            {loan.installments.map(inst => {
              const overdueDays = inst.status !== 'paid' ? getDaysOverdue(inst.dueDate) : 0;
              const remaining = inst.amount - inst.paidAmount;
              return (
                <tr key={inst.number} className="border-b border-zinc-200">
                  <td className="p-2 font-bold border border-zinc-200">Cuota {inst.number}</td>
                  <td className="p-2 border border-zinc-200">{inst.dueDate.toDate().toLocaleDateString('es-ES')}</td>
                  <td className="p-2 text-right font-mono border border-zinc-200">${formatCurrency(inst.amount)}</td>
                  <td className="p-2 text-right font-mono text-emerald-700 border border-zinc-200">${formatCurrency(inst.paidAmount)}</td>
                  <td className="p-2 text-right font-mono text-amber-600 border border-zinc-200">${formatCurrency(remaining)}</td>
                  <td className="p-2 border border-zinc-200 font-bold">
                    {inst.status === 'paid' ? (
                      <span className="text-emerald-700">PAGADO</span>
                    ) : overdueDays > 0 ? (
                      <span className="text-red-600">⚠️ VENCIDO (Atraso: {overdueDays} d.)</span>
                    ) : (
                      <span className="text-zinc-500 font-normal">PENDIENTE</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {allPayments.length > 0 && (
          <div className="mt-6">
            <h3 className="text-xs font-bold uppercase tracking-wide text-zinc-500 mb-2">Registro Histórico de Cobros</h3>
            <table className="w-full text-left text-xs border-collapse border border-zinc-200">
              <thead>
                <tr className="bg-zinc-150 text-zinc-700 font-bold border-b border-zinc-300">
                  <th className="p-2 border border-zinc-200">Fecha de Cobro</th>
                  <th className="p-2 border border-zinc-200">Aplicado A</th>
                  <th className="p-2 border border-zinc-200 font-normal">Nota / Detalle</th>
                  <th className="p-2 border border-zinc-200 text-right">Monto Recibido</th>
                </tr>
              </thead>
              <tbody>
                {allPayments.map(p => (
                  <tr key={p.id} className="border-b border-zinc-250">
                    <td className="p-2 border border-zinc-200">{p.date.toDate().toLocaleDateString('es-ES', { day: 'numeric', month: 'numeric', year: 'numeric' })}</td>
                    <td className="p-2 border border-zinc-200 font-bold">Cuota {p.installmentNum}</td>
                    <td className="p-2 border border-zinc-200 text-zinc-500 italic">{p.note || 'Sin especificación'}</td>
                    <td className="p-2 text-right font-bold text-emerald-700 border border-zinc-200 font-mono">${formatCurrency(p.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="mt-12 flex justify-between text-xs pt-8 border-t border-dashed border-zinc-350">
          <div className="text-center w-40">
            <div className="border-t border-zinc-400 mt-8 pt-1">Firma del Responsable</div>
          </div>
          <div className="text-center w-40">
            <div className="border-t border-zinc-400 mt-8 pt-1 font-normal text-zinc-500">Firma de Conformidad Cliente</div>
          </div>
        </div>
      </div>
    </div>
  );
}
