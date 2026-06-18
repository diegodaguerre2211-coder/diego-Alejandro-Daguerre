import React, { useState } from 'react';
import { 
  X, 
  CheckCircle, 
  Clock, 
  AlertCircle, 
  Landmark, 
  Loader2, 
  Coins, 
  Smartphone, 
  Mail, 
  MapPin, 
  Notebook,
  DollarSign,
  FileText,
  Trash2
} from 'lucide-react';
import { Client, Loan, Installment } from '../types';
import { formatCurrency } from '../utils/format';
import { Timestamp } from 'firebase/firestore';

interface ClientLoansExplorerProps {
  client: Client;
  loans: Loan[];
  onClose: () => void;
  onRegisterPayment: (loanId: string, installmentNumber: number, paymentAmount: number, note?: string) => Promise<void>;
  onToggleInstallmentStatus: (loanId: string, installmentNumber: number, isPaid: boolean) => Promise<void>;
  onShowPromissoryNote?: (loan: Loan) => void;
  onDeleteLoan?: (loanId: string) => void;
}

export default function ClientLoansExplorer({ 
  client, 
  loans, 
  onClose, 
  onRegisterPayment, 
  onToggleInstallmentStatus,
  onShowPromissoryNote,
  onDeleteLoan
}: ClientLoansExplorerProps) {
  const clientLoans = loans.filter(l => l.clientId === client.id);
  
  // Aggregate statistics
  const totalBorrowed = clientLoans.reduce((sum, l) => sum + l.amount, 0);
  const totalToPay = clientLoans.reduce((sum, l) => sum + l.totalAmountToPay, 0);
  const totalPaid = clientLoans.reduce((sum, l) => sum + l.totalPaid, 0);
  const totalRemaining = clientLoans.reduce((sum, l) => sum + l.remainingAmount, 0);

  // States for partial payments
  const [showOnlyActive, setShowOnlyActive] = useState<boolean>(false);
  const [payingInstallmentKey, setPayingInstallmentKey] = useState<string | null>(null); // "loanId_installmentNum"
  const [partialAmount, setPartialAmount] = useState<string>('');
  const [partialNote, setPartialNote] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const displayedLoans = showOnlyActive 
    ? clientLoans.filter(l => l.status !== 'paid')
    : clientLoans;

  const handleQuickToggle = async (loanId: string, instNum: number, isPaid: boolean) => {
    setActionError(null);
    setActionSuccess(null);
    try {
      await onToggleInstallmentStatus(loanId, instNum, isPaid);
      setActionSuccess(`Cuota ${instNum} marcada como ${isPaid ? 'Pagada' : 'Adeudada'}.`);
      setTimeout(() => setActionSuccess(null), 3000);
    } catch (err: any) {
      setActionError(err.message || 'Error al cambiar estado de la cuota');
    }
  };

  const handlePartialPaymentSubmit = async (e: React.FormEvent, loanId: string, instNum: number, currentRemainingValue: number) => {
    e.preventDefault();
    setActionError(null);
    setActionSuccess(null);

    const amt = parseFloat(partialAmount) || 0;
    if (amt <= 0) {
      setActionError('Monto de pago inválido.');
      return;
    }
    if (amt > currentRemainingValue + 0.05) {
      setActionError(`El monto excede el saldo pendiente de $${formatCurrency(currentRemainingValue)}.`);
      return;
    }

    setIsSubmitting(true);
    try {
      await onRegisterPayment(loanId, instNum, amt, partialNote.trim() || 'Cobrado desde explorador de cliente.');
      setActionSuccess(`Pago registrado para Cuota ${instNum}.`);
      setPayingInstallmentKey(null);
      setPartialAmount('');
      setPartialNote('');
      setTimeout(() => setActionSuccess(null), 3000);
    } catch (err: any) {
      setActionError(err.message || 'Error al procesar el pago.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-1.5 sm:p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-zinc-950/70 backdrop-blur-sm" onClick={onClose} />

      {/* Modal Card */}
      <div className="relative w-full max-w-4xl bg-zinc-900 border border-zinc-800 rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col text-white z-10 h-full max-h-[95vh] sm:max-h-[90vh] overflow-hidden mx-1 animate-fade-in">
        
        {/* Close Button */}
        <button 
          onClick={onClose} 
          className="absolute top-3 right-3 sm:top-5 sm:right-5 p-2 rounded-xl hover:bg-zinc-850 text-zinc-400 hover:text-white transition z-30"
          type="button"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="p-4 sm:p-6 pb-3 sm:pb-4 border-b border-zinc-800/80 bg-zinc-900/60 flex flex-col sm:flex-row sm:items-center justify-between gap-4 pr-12 sm:pr-14">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-zinc-850 rounded-2xl overflow-hidden border border-zinc-750 flex items-center justify-center shrink-0">
              {client.avatarUrl ? (
                <img 
                  src={client.avatarUrl} 
                  alt="" 
                  className="w-full h-full object-cover" 
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-pink-300 font-bold bg-gradient-to-br from-indigo-500/20 to-pink-500/20 text-xl">
                  {client.firstName[0].toUpperCase()}
                </div>
              )}
            </div>
            <div>
              <span className="text-[10px] uppercase font-bold text-indigo-400 tracking-wider">Historial y Préstamos del Cliente</span>
              <h3 className="text-xl font-bold text-zinc-100 font-display mt-0.5">{client.lastName}, {client.firstName}</h3>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400 mt-1 font-mono">
                <span>DNI: {client.dni}</span>
                {client.city && <span>• 📍 {client.city}</span>}
              </div>
            </div>
          </div>
          
          {/* Quick contact details if present */}
          <div className="flex gap-2 text-xs text-zinc-400 max-w-xs self-start sm:self-center">
            {client.phone && (
              <span className="flex items-center gap-1 bg-zinc-850 px-2.5 py-1.5 rounded-xl border border-zinc-800">
                <Smartphone className="w-3.5 h-3.5 text-zinc-500" />
                <span>{client.phone}</span>
              </span>
            )}
            {client.email && (
              <span className="flex items-center gap-1 bg-zinc-850 px-2.5 py-1.5 rounded-xl border border-zinc-800 truncate" title={client.email}>
                <Mail className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                <span className="truncate max-w-[120px]">{client.email}</span>
              </span>
            )}
          </div>
        </div>

        {/* Aggregate statistics ribbon */}
        <div className="grid grid-cols-2 sm:grid-cols-4 p-3 sm:p-4 bg-zinc-950/40 border-b border-zinc-850/60 gap-y-3 gap-x-1 divide-zinc-850 text-center">
          <div className="py-1">
            <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block">Créditos Otorgados</span>
            <span className="font-bold text-sm sm:text-base text-zinc-200 mt-0.5 block">{clientLoans.length} préstamos</span>
          </div>
          <div className="py-1">
            <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block">Capital Prestado</span>
            <span className="font-bold text-sm sm:text-base text-zinc-200 mt-0.5 block font-mono">${formatCurrency(totalBorrowed)}</span>
          </div>
          <div className="py-1">
            <span className="text-[10px] text-emerald-500 font-bold uppercase tracking-wider block">Total devuelto</span>
            <span className="font-bold text-sm sm:text-base text-emerald-400 mt-0.5 block font-mono">${formatCurrency(totalPaid)}</span>
          </div>
          <div className="py-1">
            <span className="text-[10px] text-amber-500 font-bold uppercase tracking-wider block">Saldo Deudor</span>
            <span className="font-bold text-sm sm:text-base text-amber-400 mt-0.5 block font-mono">${formatCurrency(totalRemaining)}</span>
          </div>
        </div>

        {/* Modal Core Content */}
        <div className="flex-1 p-3.5 sm:p-6 overflow-y-auto space-y-4 sm:space-y-6">
          
          {actionError && (
            <div className="p-3 bg-red-500/10 border border-red-500/30 text-red-400 text-xs rounded-xl flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{actionError}</span>
            </div>
          )}

          {actionSuccess && (
            <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs rounded-xl flex items-center gap-2">
              <CheckCircle className="w-4 h-4 shrink-0" />
              <span>{actionSuccess}</span>
            </div>
          )}

          {clientLoans.length === 0 ? (
            <div className="text-center py-16 bg-zinc-950/40 p-8 border border-zinc-850 rounded-2xl">
              <Landmark className="w-12 h-12 text-zinc-600 mx-auto mb-3" />
              <p className="text-sm text-zinc-400 font-medium">Este cliente no posee préstamos registrados en su historial.</p>
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-zinc-800/60 pb-3">
                <h4 className="text-sm font-bold uppercase tracking-wider text-zinc-400">Préstamos Registrados</h4>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowOnlyActive(false)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border shrink-0 cursor-pointer ${
                      !showOnlyActive 
                        ? 'bg-zinc-800 text-white border-zinc-700' 
                        : 'bg-zinc-900 text-zinc-400 border-zinc-850 hover:text-zinc-200'
                    }`}
                  >
                    Todos ({clientLoans.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowOnlyActive(true)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all border shrink-0 cursor-pointer flex items-center gap-1.5 ${
                      showOnlyActive 
                        ? 'bg-emerald-650 bg-emerald-600/20 text-emerald-400 border-emerald-500/30 font-bold' 
                        : 'bg-zinc-900 text-zinc-400 border-zinc-850 hover:text-zinc-200'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                    Solo Activos ({clientLoans.filter(l => l.status !== 'paid').length})
                  </button>
                </div>
              </div>

              <div className="space-y-6">
                {displayedLoans.length === 0 ? (
                  <div className="text-center py-12 bg-zinc-950/40 border border-zinc-850 rounded-2xl">
                    <p className="text-xs text-zinc-500">No se encontraron préstamos activos para este cliente.</p>
                  </div>
                ) : (
                  displayedLoans.map((loan) => {
                    const idx = clientLoans.indexOf(loan);
                    const percentPaid = loan.totalAmountToPay > 0 
                      ? (loan.totalPaid / loan.totalAmountToPay) * 100 
                      : 0;

                  return (
                    <div 
                      key={loan.id}
                      className="bg-zinc-950 border border-zinc-800 rounded-3xl overflow-hidden transition-all duration-200"
                    >
                      {/* Loan Core Specs */}
                      <div className="p-4 sm:p-5 bg-zinc-900/40 border-b border-zinc-850 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                            <span className="text-zinc-500 font-mono text-xs">#{idx + 1}</span>
                            <span className="font-bold text-zinc-100 font-display">
                              Préstamo de ${formatCurrency(loan.amount)}
                            </span>
                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                              loan.status === 'paid' 
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                                : loan.status === 'overdue' 
                                  ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' 
                                  : 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20'
                            }`}>
                              {loan.status === 'paid' ? 'Saldado' : loan.status === 'overdue' ? 'Vencido' : 'Adeudado/Activo'}
                            </span>
                            {onShowPromissoryNote && (
                              <button
                                type="button"
                                onClick={() => onShowPromissoryNote(loan)}
                                className="px-2 py-0.5 rounded text-[10px] font-bold bg-orange-600/10 hover:bg-orange-655/20 border border-orange-500/30 text-orange-400 hover:text-orange-355 transition flex items-center gap-1 active:scale-95 shrink-0"
                                title="Ver / Enviar Pagaré de este préstamo"
                              >
                                <FileText className="w-3 h-3 text-orange-400 shrink-0 font-bold" />
                                <span>Pagaré</span>
                              </button>
                            )}
                            {onDeleteLoan && (
                              <button
                                type="button"
                                onClick={() => onDeleteLoan(loan.id)}
                                className="px-2 py-0.5 rounded text-[10px] font-bold bg-rose-600/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/20 transition flex items-center gap-1 active:scale-95 shrink-0"
                                title="Eliminar este préstamo permanentemente"
                              >
                                <Trash2 className="w-3 h-3 shrink-0" />
                                <span>Eliminar</span>
                              </button>
                            )}
                          </div>
                          
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-400 mt-1 font-mono">
                            <span>Otorgado: {loan.startDate.toDate().toLocaleDateString('es') || 'N/A'}</span>
                            <span>•</span>
                            <span>Tasa: {loan.interestRate}%</span>
                            <span>•</span>
                            <span>Cuotas: {loan.installmentsCount} de ${formatCurrency(loan.totalAmountToPay / loan.installmentsCount)}</span>
                          </div>
                        </div>

                        {/* Summary Metrics */}
                        <div className="flex items-center gap-4 sm:gap-6 text-xs text-left sm:text-right shrink-0">
                          <div>
                            <span className="text-zinc-500 font-bold block uppercase text-[8px]">Devuelto</span>
                            <span className="font-bold text-emerald-400 font-mono block">${formatCurrency(loan.totalPaid)}</span>
                          </div>
                          <div>
                            <span className="text-zinc-500 font-bold block uppercase text-[8px]">Saldo Restante</span>
                            <span className="font-bold text-amber-500 font-mono block">${formatCurrency(loan.remainingAmount)}</span>
                          </div>
                        </div>
                      </div>

                      {/* Loan Recovery Gauge */}
                      <div className="px-4 sm:px-5 py-2 sm:py-2.5 bg-zinc-900/10 border-b border-zinc-850">
                        <div className="flex justify-between items-center text-[10px] font-bold text-zinc-500 mb-1">
                          <span>RECUPERACIÓN</span>
                          <span className="font-mono text-emerald-400">{percentPaid.toFixed(1)}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-zinc-900 border border-zinc-800/80 rounded-full overflow-hidden">
                          <div 
                            className="h-full bg-emerald-500 transition-all duration-300"
                            style={{ width: `${percentPaid}%` }}
                          />
                        </div>
                      </div>

                      {/* Installments Sublist */}
                      <div className="p-3 sm:p-4 bg-zinc-950/80">
                        <span className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider mb-2.5">
                          Listado de Cuotas
                        </span>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {loan.installments.map((inst) => {
                            const remaining = Math.max(0, inst.amount - inst.paidAmount);
                            const installmentKey = `${loan.id}_${inst.number}`;
                            const isPayingThis = payingInstallmentKey === installmentKey;

                            return (
                              <div 
                                key={inst.number}
                                className={`p-3 bg-zinc-900 rounded-2xl border transition-all ${
                                  inst.status === 'paid' 
                                    ? 'border-emerald-500/15 bg-emerald-500/[0.01]' 
                                    : 'border-zinc-800 hover:border-zinc-750'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2.5">
                                  <div>
                                    <div className="flex items-center gap-1.5 font-bold text-zinc-200 text-xs">
                                      <span>Cuota {inst.number}</span>
                                      <span className={`px-1.5 py-0.5 rounded text-[8px] uppercase tracking-wider ${
                                        inst.status === 'paid'
                                          ? 'bg-emerald-500/10 text-emerald-400'
                                          : inst.status === 'partially_paid'
                                            ? 'bg-amber-500/10 text-amber-400'
                                            : 'bg-rose-500/10 text-rose-400'
                                      }`}>
                                        {inst.status === 'paid' ? 'Pagada' : inst.status === 'partially_paid' ? 'Parcial' : 'Adeudada'}
                                      </span>
                                    </div>
                                    <span className="text-[10px] text-zinc-400 font-mono block mt-1">
                                      Vence: {inst.dueDate.toDate().toLocaleDateString('es')}
                                    </span>
                                  </div>

                                  <div className="text-right shrink-0">
                                    <span className="text-[10px] text-zinc-500 font-bold block uppercase">Valor</span>
                                    <span className="font-bold text-zinc-200 text-xs font-mono">${formatCurrency(inst.amount)}</span>
                                    {remaining > 0 && remaining < inst.amount && (
                                      <span className="text-[9px] text-amber-500 font-bold font-mono block mt-0.5">
                                        Falta: ${formatCurrency(remaining)}
                                      </span>
                                    )}
                                  </div>
                                </div>

                                {/* Quick actions selectors */}
                                <div className="mt-3 pt-2.5 border-t border-zinc-800/80 flex flex-wrap justify-between items-center gap-2">
                                  {/* Fast paid / unpaid toggle buttons */}
                                  <div className="flex flex-wrap gap-1.5">
                                    {inst.status !== 'paid' ? (
                                      <button
                                        type="button"
                                        onClick={() => handleQuickToggle(loan.id, inst.number, true)}
                                        className="px-2.5 py-1.5 bg-zinc-800 hover:bg-emerald-500/15 hover:text-emerald-400 border border-zinc-700/80 rounded-xl text-[10px] font-bold transition flex items-center gap-1"
                                        title="Marcar como cobrada totalmente"
                                      >
                                        <CheckCircle className="w-3 h-3" />
                                        <span>Cobrada</span>
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        onClick={() => handleQuickToggle(loan.id, inst.number, false)}
                                        className="px-2.5 py-1.5 bg-zinc-800 hover:bg-rose-500/15 hover:text-rose-400 border border-zinc-700/80 rounded-xl text-[10px] font-bold transition flex items-center gap-1"
                                        title="Revertir cuota a Adeudada"
                                      >
                                        <Clock className="w-3 h-3" />
                                        <span>Habilitar</span>
                                      </button>
                                    )}
                                    
                                    {inst.status !== 'paid' && !isPayingThis && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setPayingInstallmentKey(installmentKey);
                                          setPartialAmount(remaining.toFixed(2));
                                          setActionError(null);
                                        }}
                                        className="px-2 py-1 bg-indigo-600/15 text-indigo-400 hover:bg-indigo-600 hover:text-white rounded-lg text-[9px] font-bold transition"
                                      >
                                        Monto parcial...
                                      </button>
                                    )}
                                  </div>

                                  <div className="text-[10px] text-zinc-500 font-mono">
                                    Pagado: ${formatCurrency(inst.paidAmount)}
                                  </div>
                                </div>

                                {/* Form to register partial/custom payment inline */}
                                {isPayingThis && (
                                  <form 
                                    onSubmit={(e) => handlePartialPaymentSubmit(e, loan.id, inst.number, remaining)}
                                    className="mt-3 p-3 bg-zinc-950/60 rounded-xl border border-zinc-800/80 space-y-2 animate-fade-in"
                                  >
                                    <div className="flex justify-between items-center text-[10px] text-zinc-400">
                                      <span className="font-bold">Monto a cobrar:</span>
                                      <button 
                                        type="button" 
                                        onClick={() => setPayingInstallmentKey(null)}
                                        className="text-zinc-500 hover:text-white font-semibold"
                                      >
                                        Cancelar
                                      </button>
                                    </div>
                                    <div className="flex gap-2">
                                      <div className="relative flex-1">
                                        <span className="absolute left-2 top-1/2 -translate-y-1/2 text-[10px] font-bold text-zinc-500">$</span>
                                        <input
                                          type="number"
                                          step="0.01"
                                          value={partialAmount}
                                          onChange={(e) => setPartialAmount(e.target.value)}
                                          className="w-full bg-zinc-900 border border-zinc-750 pl-5 pr-2 py-1 rounded-lg text-xs font-mono focus:outline-none focus:ring-1 focus:ring-indigo-500"
                                          required
                                        />
                                      </div>
                                      <button
                                        type="submit"
                                        disabled={isSubmitting}
                                        className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold flex items-center gap-1 shrink-0"
                                      >
                                        {isSubmitting ? <Loader2 className="w-3 h-3 animate-spin" /> : 'Confirmar'}
                                      </button>
                                    </div>
                                    <input 
                                      type="text"
                                      placeholder="Nota (ej: transf. Perez)"
                                      value={partialNote}
                                      onChange={(e) => setPartialNote(e.target.value)}
                                      className="w-full bg-zinc-900/60 border border-zinc-800 px-2 py-1 rounded-lg text-[10px]"
                                    />
                                  </form>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-zinc-950 border-t border-zinc-850 flex justify-end">
          <button 
            onClick={onClose}
            className="px-5 py-2.5 bg-zinc-850 hover:bg-zinc-800 text-zinc-300 rounded-xl text-xs font-bold transition"
          >
            Cerrar panel
          </button>
        </div>

      </div>
    </div>
  );
}
