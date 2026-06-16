import React, { useState, useEffect } from 'react';
import { X, Loader2, Landmark, Sparkles, Calendar } from 'lucide-react';
import { Client, Loan, Installment } from '../types';
import { formatCurrency } from '../utils/format';
import { Timestamp } from 'firebase/firestore';

interface LoanFormProps {
  clients: Client[];
  onClose: () => void;
  onSave: (loanData: Omit<Loan, 'id' | 'createdBy' | 'createdAt'>) => Promise<void>;
  preselectedClientId?: string | null;
  loanToEdit?: Loan | null;
}

const DEFAULT_INTEREST_RATES: { [key: number]: number } = {
  1: 78,
  2: 95,
  3: 120,
  4: 150,
  5: 180,
  6: 195,
  8: 215,
  10: 229,
  12: 238,
  14: 249,
  15: 261,
  16: 279,
  18: 291,
  20: 310,
  22: 323,
  24: 330,
};

const parseLocalDate = (dateStr: string) => {
  const parts = dateStr.split('-');
  if (parts.length === 3) {
    return new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
  }
  return new Date(dateStr);
};

export default function LoanForm({ clients, onClose, onSave, preselectedClientId, loanToEdit }: LoanFormProps) {
  const [clientId, setClientId] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [amount, setAmount] = useState('');
  const [installmentsCount, setInstallmentsCount] = useState(6);
  const [interestRate, setInterestRate] = useState(20);
  const [startDate, setStartDate] = useState(() => {
    return new Date().toISOString().split('T')[0];
  });
  const [firstDueDate, setFirstDueDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1); // Default to exactly 1 month from now
    return d.toISOString().split('T')[0];
  });
  const [paymentFrequency, setPaymentFrequency] = useState<'monthly' | 'weekly' | 'biweekly'>('monthly');
  
  const [customInstallmentDates, setCustomInstallmentDates] = useState<{ [key: number]: string }>({});
  const [isLoadedLoan, setIsLoadedLoan] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // States to keep track of loaded original values when editing a loan
  // This allows us to detect actual user modifications vs initial load, avoiding auto-overwrites
  const [originalStartDate, setOriginalStartDate] = useState<string | null>(null);
  const [originalInstallmentsCount, setOriginalInstallmentsCount] = useState<number | null>(null);
  const [originalFirstDueDate, setOriginalFirstDueDate] = useState<string | null>(null);
  const [originalPaymentFrequency, setOriginalPaymentFrequency] = useState<'monthly' | 'weekly' | 'biweekly' | null>(null);

  const lastPreselectedIdRef = React.useRef<string | null | undefined>(undefined);

  // Load configuration if loanToEdit exists
  useEffect(() => {
    if (loanToEdit && !isLoadedLoan) {
      setClientId(loanToEdit.clientId);
      const found = clients.find(c => c.id === loanToEdit.clientId);
      if (found) {
        setSearchQuery(`${found.lastName}, ${found.firstName} (DNI: ${found.dni})`);
      } else {
        setSearchQuery(`${loanToEdit.clientName} (DNI: ${loanToEdit.clientDni})`);
      }
      setAmount(loanToEdit.amount.toString());
      setInstallmentsCount(loanToEdit.installmentsCount);
      setOriginalInstallmentsCount(loanToEdit.installmentsCount);
      setInterestRate(loanToEdit.interestRate);
      
      const loadedStartDate = loanToEdit.startDate.toDate().toISOString().split('T')[0];
      setStartDate(loadedStartDate);
      setOriginalStartDate(loadedStartDate);
      
      const freq = loanToEdit.paymentFrequency || 'monthly';
      setPaymentFrequency(freq);
      setOriginalPaymentFrequency(freq);
      
      const initialDates: { [key: number]: string } = {};
      loanToEdit.installments.forEach(inst => {
        initialDates[inst.number] = inst.dueDate.toDate().toISOString().split('T')[0];
      });
      setCustomInstallmentDates(initialDates);
      
      if (loanToEdit.installments && loanToEdit.installments[0]) {
        const loadedFirstDue = loanToEdit.installments[0].dueDate.toDate().toISOString().split('T')[0];
        setFirstDueDate(loadedFirstDue);
        setOriginalFirstDueDate(loadedFirstDue);
      }
      setIsLoadedLoan(true);
    }
  }, [loanToEdit, clients, isLoadedLoan]);

  useEffect(() => {
    // If we have a loanToEdit, the client is locked and should never be preselected or wiped
    if (loanToEdit) return;

    // If preselectedClientId changed, or if we haven't resolved the preselected client name yet
    const hasIdChanged = lastPreselectedIdRef.current !== preselectedClientId;
    
    if (hasIdChanged) {
      lastPreselectedIdRef.current = preselectedClientId;
      if (preselectedClientId) {
        setClientId(preselectedClientId);
        const found = clients.find(c => c.id === preselectedClientId);
        if (found) {
          setSearchQuery(`${found.lastName}, ${found.firstName} (DNI: ${found.dni})`);
        } else {
          setSearchQuery('');
        }
      } else {
        setClientId('');
        setSearchQuery('');
      }
    } else if (preselectedClientId && !clientId) {
      // If we had a preselected id but didn't resolve it yet (e.g. clients array was empty during initial mount)
      const found = clients.find(c => c.id === preselectedClientId);
      if (found) {
        setClientId(preselectedClientId);
        setSearchQuery(`${found.lastName}, ${found.firstName} (DNI: ${found.dni})`);
      }
    }
  }, [preselectedClientId, clients, clientId, loanToEdit, isLoadedLoan]);

  // Adjust interest rate when installment count changes
  useEffect(() => {
    if (loanToEdit) {
      if (!isLoadedLoan) return;
      // In edit mode, only auto-assign if the installments count actually changed from its original DB value
      if (installmentsCount === originalInstallmentsCount) return;
    }
    if (DEFAULT_INTEREST_RATES[installmentsCount] !== undefined) {
      setInterestRate(DEFAULT_INTEREST_RATES[installmentsCount]);
    } else {
      // Linear extrapolation as safe fallback
      const rate = Math.round(installmentsCount * 3.33);
      setInterestRate(rate);
    }
  }, [installmentsCount, loanToEdit, isLoadedLoan, originalInstallmentsCount]);

  // Synchronize firstDueDate when user changes the loan startDate
  useEffect(() => {
    if (loanToEdit) {
      if (!isLoadedLoan) return;
      // Only shift dates if the startDate was actually edited from the original DB value
      if (startDate === originalStartDate) return;
    }
    if (!startDate) return;

    const base = parseLocalDate(startDate);
    if (paymentFrequency === 'weekly') {
      base.setDate(base.getDate() + 7);
    } else if (paymentFrequency === 'biweekly') {
      base.setDate(base.getDate() + 15);
    } else {
      base.setMonth(base.getMonth() + 1);
    }
    setFirstDueDate(base.toISOString().split('T')[0]);
  }, [startDate, paymentFrequency, loanToEdit, isLoadedLoan, originalStartDate]);

  // Automatically compute / shift installment dates when firstDueDate, installmentsCount or paymentFrequency changes
  useEffect(() => {
    if (loanToEdit) {
      if (!isLoadedLoan) return;
      // In edit mode, only auto-recalculate individual dates if the user actually changed firstDueDate,
      // installmentsCount or paymentFrequency from their original database values.
      if (
        firstDueDate === originalFirstDueDate &&
        installmentsCount === originalInstallmentsCount &&
        paymentFrequency === originalPaymentFrequency
      ) {
        return;
      }
    }
    if (!firstDueDate) return;

    const baseDate = parseLocalDate(firstDueDate);
    const newDates: { [key: number]: string } = {};
    for (let i = 1; i <= installmentsCount; i++) {
      const dueDate = new Date(baseDate);
      if (paymentFrequency === 'weekly') {
        dueDate.setDate(baseDate.getDate() + (i - 1) * 7);
      } else if (paymentFrequency === 'biweekly') {
        dueDate.setDate(baseDate.getDate() + (i - 1) * 15);
      } else {
        dueDate.setMonth(baseDate.getMonth() + (i - 1));
      }
      newDates[i] = dueDate.toISOString().split('T')[0];
    }
    setCustomInstallmentDates(newDates);
  }, [firstDueDate, installmentsCount, isLoadedLoan, loanToEdit, paymentFrequency, originalFirstDueDate, originalInstallmentsCount, originalPaymentFrequency]);

  const numAmount = parseFloat(amount) || 0;
  const totalInterest = (numAmount * interestRate) / 100;
  const totalToPay = numAmount + totalInterest;
  const installmentVal = installmentsCount > 0 ? totalToPay / installmentsCount : 0;

  const simulateInstallments = (): Omit<Installment, 'payments'>[] => {
    if (numAmount <= 0) return [];
    const list = [];
    
    for (let i = 1; i <= installmentsCount; i++) {
      let dueDateObj: Date;
      if (customInstallmentDates[i]) {
        dueDateObj = parseLocalDate(customInstallmentDates[i]);
      } else {
        const baseDate = parseLocalDate(firstDueDate);
        if (paymentFrequency === 'weekly') {
          baseDate.setDate(baseDate.getDate() + (i - 1) * 7);
        } else if (paymentFrequency === 'biweekly') {
          baseDate.setDate(baseDate.getDate() + (i - 1) * 15);
        } else {
          baseDate.setMonth(baseDate.getMonth() + (i - 1));
        }
        dueDateObj = baseDate;
      }
      
      list.push({
        number: i,
        amount: parseFloat(installmentVal.toFixed(2)),
        paidAmount: 0,
        status: 'pending' as const,
        dueDate: Timestamp.fromDate(dueDateObj),
      });
    }
    return list;
  };

  const simulation = simulateInstallments();

  const selectedClientDisplay = clientId ? (() => {
    const found = clients.find(c => c.id === clientId);
    return found ? `${found.lastName}, ${found.firstName} (DNI: ${found.dni})` : '';
  })() : '';

  const filteredClients = clients.filter(c => {
    if (!c) return false;

    // If this client is selected and the input is exactly their display string, include them
    const selectStr = `${c.lastName}, ${c.firstName} (DNI: ${c.dni})`.toLowerCase();
    if (clientId === c.id && searchQuery.toLowerCase().trim() === selectStr.trim()) {
      return true;
    }

    const clean = (val: any) => {
      if (val === null || val === undefined) return '';
      return val.toString().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
    };
    
    const query = clean(searchQuery);
    if (!query) return true;

    const queryWords = query.split(/\s+/).filter(w => w.length > 0);
    if (queryWords.length === 0) return true;

    const targetFields = [
      clean(c.firstName),
      clean(c.lastName),
      clean(c.dni),
      clean(c.city),
      clean(c.phone),
      clean(c.email),
      clean(c.address)
    ];

    return queryWords.every(word => 
      targetFields.some(field => field.includes(word))
    );
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId) {
      setError('Por favor, registre o seleccione un cliente.');
      return;
    }
    if (numAmount <= 0) {
      setError('Monto inválido.');
      return;
    }

    const selectedClient = clients.find(c => c.id === clientId);
    if (!loanToEdit && !selectedClient) {
      setError('Cliente no encontrado.');
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      // Build installments array
      const installmentsList: Installment[] = simulation.map(sim => {
        if (loanToEdit) {
          const existingInst = loanToEdit.installments.find(i => i.number === sim.number);
          if (existingInst) {
            const paid = existingInst.paidAmount || 0;
            let status: 'pending' | 'partially_paid' | 'paid' = 'pending';
            if (paid >= sim.amount - 0.05) {
              status = 'paid';
            } else if (paid > 0.05) {
              status = 'partially_paid';
            }
            return {
              ...sim,
              paidAmount: paid,
              status,
              payments: existingInst.payments || []
            };
          }
        }
        return {
          ...sim,
          payments: []
        };
      });

      // Start date set to selected startDate
      const parsedStart = parseLocalDate(startDate);
      const startTimestamp = Timestamp.fromDate(parsedStart);
      
      // Final due date is the date of the last installment
      const finalDueDate = installmentsList.length > 0 
        ? installmentsList[installmentsList.length - 1].dueDate 
        : Timestamp.fromDate(parseLocalDate(firstDueDate));

      // Recalculate totalPaid & remainingAmount if editing
      const totalPaid = installmentsList.reduce((sum, inst) => sum + inst.paidAmount, 0);
      const totalToPayVal = parseFloat(totalToPay.toFixed(2));
      const remainingAmount = Math.max(0, parseFloat((totalToPayVal - totalPaid).toFixed(2)));

      // If fully paid
      let updatedStatus = loanToEdit ? loanToEdit.status : 'active' as const;
      if (remainingAmount <= 0.05) {
        updatedStatus = 'paid' as const;
      } else if (updatedStatus === 'paid') {
        updatedStatus = 'active' as const;
      }

      await onSave({
        clientId,
        clientName: loanToEdit ? loanToEdit.clientName : `${selectedClient.lastName}, ${selectedClient.firstName}`,
        clientDni: loanToEdit ? loanToEdit.clientDni : selectedClient.dni,
        amount: numAmount,
        installmentsCount,
        interestRate,
        totalAmountToPay: totalToPayVal,
        totalPaid,
        remainingAmount,
        status: updatedStatus,
        startDate: startTimestamp,
        dueDate: finalDueDate,
        installments: installmentsList,
        paymentFrequency,
      });

      onClose();
    } catch (err: any) {
      setError(err.message || 'Error al guardar el préstamo');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-1.5 sm:p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-zinc-950/70 backdrop-blur-sm" onClick={onClose} />
      
      <div className="relative w-full max-w-2xl bg-zinc-900 border border-zinc-805 rounded-2xl sm:rounded-3xl shadow-2xl text-white z-10 flex flex-col h-auto max-h-[96vh] sm:max-h-[92vh] overflow-hidden animate-fade-in mx-1">
        <button 
          onClick={onClose} 
          className="absolute top-3 right-3 sm:top-5 sm:right-5 p-2 rounded-full hover:bg-zinc-805 text-zinc-400 hover:text-white transition z-30"
          type="button"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="p-4 sm:p-6 border-b border-zinc-850/80 bg-zinc-900/95 flex items-center gap-2.5 sm:gap-3 shrink-0 pr-10 sm:pr-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-indigo-500/10 rounded-xl flex items-center justify-center text-indigo-400 border border-indigo-500/20 shrink-0">
            <Landmark className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-indigo-405" />
          </div>
          <div>
            <h3 className="text-sm sm:text-xl font-bold font-display leading-tight">
              {loanToEdit ? 'Editar Préstamo' : 'Otorgar Préstamo'}
            </h3>
            <p className="text-[10px] sm:text-xs text-zinc-400">
              {loanToEdit ? 'Modifique las condiciones o fechas del préstamo' : 'Configure el nuevo préstamo amortizable'}
            </p>
          </div>
        </div>

        {/* Scrollable Form Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 custom-scrollbar">
          {error && (
            <div className="p-4 bg-red-500/15 border border-red-500/30 text-red-300 rounded-2xl text-sm mb-4">
              {error}
            </div>
          )}

          {clients.length === 0 ? (
            <div className="text-center p-8 bg-zinc-850/55 rounded-2xl border border-dashed border-zinc-700">
              <p className="text-zinc-400 mb-4 font-medium text-sm">Primero debe registrar al menos un cliente en la sección "Clientes" para poder otorgar un préstamo.</p>
              <button 
                onClick={onClose}
                type="button"
                className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold text-xs sm:text-sm transition-all"
              >
                Entendido
              </button>
            </div>
          ) : (
            <form id="loan-form" onSubmit={handleSubmit} className="space-y-5">
              {/* Client selection */}
              <div className="relative">
                <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5 flex justify-between items-center">
                  <span>Buscar y Seleccionar Cliente *</span>
                  <span className="text-[9px] text-zinc-500 font-normal lowercase italic">puede buscar por apellido, nombre o dni</span>
                </label>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Escriba el apellido, nombre o DNI del cliente..."
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setIsDropdownOpen(true);
                      // When cleared, unset client
                      if (!e.target.value.trim()) {
                        setClientId('');
                      }
                    }}
                    onFocus={() => !loanToEdit && setIsDropdownOpen(true)}
                    className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm font-medium pr-36 text-white disabled:opacity-75 disabled:cursor-not-allowed placeholder-zinc-500"
                    required
                    disabled={!!loanToEdit}
                  />
                  {clientId ? (
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5 bg-zinc-900 border border-zinc-700/60 rounded-lg p-1 shadow-md">
                      <span className="text-[9px] sm:text-[10px] uppercase font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                        {loanToEdit ? 'Cliente' : '✓ Seleccionado'}
                      </span>
                      {!loanToEdit && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setClientId('');
                            setSearchQuery('');
                            setIsDropdownOpen(true);
                          }}
                          className="p-1 hover:bg-zinc-800 rounded text-zinc-400 hover:text-rose-405 transition cursor-pointer"
                          title="Quitar selección para buscar otro"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ) : searchQuery ? (
                    <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setClientId('');
                          setSearchQuery('');
                          setIsDropdownOpen(true);
                        }}
                        className="p-1.5 bg-zinc-900 border border-zinc-850 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-white transition cursor-pointer"
                        title="Borrar texto para comenzar de nuevo"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                      <span className="text-[9px] sm:text-[10px] uppercase font-bold text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 font-sans">
                        ⚠ Seleccione
                      </span>
                    </div>
                  ) : (
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[9px] sm:text-[10px] uppercase font-bold text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-md border border-amber-500/20 font-sans">
                      ⚠ Requerido
                    </span>
                  )}
                </div>

                {isDropdownOpen && (!clientId || searchQuery !== selectedClientDisplay) && (
                  <>
                    {/* Overlay background to close suggestions */}
                    <div className="fixed inset-0 z-10" onClick={() => setIsDropdownOpen(false)} />
                    
                    <div className="absolute left-0 right-0 mt-1 max-h-52 overflow-y-auto bg-zinc-950 border border-zinc-700 rounded-xl shadow-2xl z-20 divide-y divide-zinc-800 custom-scrollbar opacity-100">
                      {filteredClients.length === 0 ? (
                        <div className="p-3.5 text-xs text-zinc-500 text-center italic">
                          No se encontraron clientes para "{searchQuery}"
                        </div>
                      ) : (
                        filteredClients.map(c => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => {
                              setClientId(c.id);
                              setSearchQuery(`${c.lastName}, ${c.firstName} (DNI: ${c.dni})`);
                              setIsDropdownOpen(false);
                            }}
                            className={`w-full text-left p-3.5 text-xs hover:bg-indigo-600/20 transition-colors flex items-center justify-between ${
                              clientId === c.id ? 'bg-indigo-600/35 text-indigo-200' : 'text-zinc-200'
                            }`}
                          >
                            <div className="z-30 relative">
                              <span className="font-bold text-sm block text-zinc-100">{c.lastName}, {c.firstName}</span>
                              <span className="text-zinc-500 block text-[10px] mt-0.5 font-mono">DNI: {c.dni}</span>
                            </div>
                            {c.phone && (
                              <span className="text-[10px] text-zinc-400 font-mono bg-zinc-800 px-2 py-0.5 rounded border border-zinc-700 z-30 relative">
                                {c.phone}
                              </span>
                            )}
                          </button>
                        ))
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Amount / installments */}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                    Monto Principal ($) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400 font-bold text-sm">$</span>
                    <input
                      type="number"
                      step="500"
                      placeholder="10000"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="w-full pl-8 pr-4 py-3 bg-zinc-800/50 border border-zinc-700/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                    Cant. de Cuotas *
                  </label>
                  <select
                    value={installmentsCount}
                    onChange={(e) => setInstallmentsCount(parseInt(e.target.value))}
                    className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm font-medium"
                    required
                  >
                    <option value={1} className="bg-zinc-900 text-white">1 Pago</option>
                    <option value={2} className="bg-zinc-900 text-white">2 Cuotas</option>
                    <option value={3} className="bg-zinc-900 text-white">3 Cuotas</option>
                    <option value={4} className="bg-zinc-900 text-white">4 Cuotas</option>
                    <option value={5} className="bg-zinc-900 text-white">5 Cuotas</option>
                    <option value={6} className="bg-zinc-900 text-white">6 Cuotas</option>
                    <option value={8} className="bg-zinc-900 text-white">8 Cuotas</option>
                    <option value={10} className="bg-zinc-900 text-white">10 Cuotas</option>
                    <option value={12} className="bg-zinc-900 text-white">12 Cuotas</option>
                    <option value={14} className="bg-zinc-900 text-white">14 Cuotas</option>
                    <option value={15} className="bg-zinc-900 text-white">15 Cuotas</option>
                    <option value={16} className="bg-zinc-900 text-white">16 Cuotas</option>
                    <option value={18} className="bg-zinc-900 text-white">18 Cuotas</option>
                    <option value={20} className="bg-zinc-900 text-white">20 Cuotas</option>
                    <option value={22} className="bg-zinc-900 text-white">22 Cuotas</option>
                    <option value={24} className="bg-zinc-900 text-white">24 Cuotas</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                    Frecuencia *
                  </label>
                  <select
                    value={paymentFrequency}
                    onChange={(e) => setPaymentFrequency(e.target.value as 'monthly' | 'weekly' | 'biweekly')}
                    className="w-full px-4 py-3 bg-zinc-800 border border-zinc-700/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm font-medium"
                    required
                  >
                    <option value="monthly" className="bg-zinc-900 text-white">Mensual</option>
                    <option value="biweekly" className="bg-zinc-900 text-white">Quincenal (cada 15 días)</option>
                    <option value="weekly" className="bg-zinc-900 text-white">Semanal</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                    Tasa Interés (%)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      value={interestRate}
                      onChange={(e) => setInterestRate(parseFloat(e.target.value) || 0)}
                      className="w-full pl-4 pr-8 py-3 bg-zinc-800/50 border border-zinc-700/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm"
                      required
                    />
                    <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 font-bold text-sm">%</span>
                  </div>
                </div>
              </div>

              {/* Dates row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                    <span>Fecha Préstamo (Inicio) *</span>
                    {loanToEdit && <span className="text-[9px] text-zinc-500 font-normal italic">original: {loanToEdit.startDate.toDate().toLocaleDateString('es-ES')}</span>}
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-zinc-800/50 border border-zinc-700/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm font-mono text-zinc-200"
                      required
                    />
                    <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                    <span>Primer Vencimiento *</span>
                    {loanToEdit && <span className="text-[9px] text-zinc-500 font-normal italic">primer pago</span>}
                  </label>
                  <div className="relative">
                    <input
                      type="date"
                      value={firstDueDate}
                      onChange={(e) => setFirstDueDate(e.target.value)}
                      className="w-full pl-10 pr-4 py-3 bg-zinc-800/50 border border-zinc-700/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm font-mono text-zinc-200"
                      required
                    />
                    <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-400" />
                  </div>
                </div>
              </div>

              {/* Interactive Simulation Summary Box */}
              <div className="p-4 sm:p-5 bg-indigo-950/20 rounded-2xl border border-indigo-500/10 space-y-3">
                <div className="flex items-center gap-1.5 text-indigo-400 font-semibold text-xs uppercase tracking-wider">
                  <Sparkles className="w-4 h-4" />
                  <span>Simulación de Pago</span>
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2">
                  <div>
                    <div className="text-[10px] text-zinc-400 uppercase">Principal</div>
                    <div className="text-sm sm:text-base font-bold font-mono text-zinc-100">${formatCurrency(numAmount)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-zinc-400 uppercase">Interés ({interestRate}%)</div>
                    <div className="text-sm sm:text-base font-bold font-mono text-indigo-400">+${formatCurrency(totalInterest)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-zinc-400 uppercase">Total a Devolver</div>
                    <div className="text-sm sm:text-base font-bold font-mono text-emerald-400">${formatCurrency(totalToPay)}</div>
                  </div>
                  <div>
                    <div className="text-[10px] text-zinc-400 uppercase font-bold text-orange-400">Valor Cuota (x {installmentsCount})</div>
                    <div className="text-sm sm:text-base font-bold font-mono text-orange-400">${formatCurrency(installmentVal)}</div>
                  </div>
                </div>
              </div>

              {/* Loan installment schedule table */}
              {simulation.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider">Cronograma de Vencimientos</span>
                    <span className="text-[9px] text-zinc-500 italic">Puede editar las fechas de vencimiento de cada cuota individualmente</span>
                  </div>
                  <div className="max-h-48 overflow-y-auto border border-zinc-805 rounded-xl divide-y divide-zinc-800 custom-scrollbar bg-zinc-950/20">
                    {simulation.map((inst) => {
                      const due = inst.dueDate as Timestamp;
                      const formattedDateString = due.toDate().toISOString().split('T')[0];
                      
                      // Extra label if there is already payments or status
                      let statusBadge = null;
                      if (loanToEdit) {
                        const existingInst = loanToEdit.installments.find(i => i.number === inst.number);
                        if (existingInst && existingInst.paidAmount > 0) {
                          statusBadge = (
                            <span className="text-[9px] font-semibold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-1.5 py-0.5 rounded leading-none shrink-0">
                              Cobrado: ${formatCurrency(existingInst.paidAmount)}
                            </span>
                          );
                        }
                      }

                      return (
                        <div key={inst.number} className="flex flex-wrap sm:flex-nowrap justify-between items-center p-3 text-xs sm:text-sm gap-2 bg-zinc-900/10">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-zinc-300">Cuota {inst.number} / {installmentsCount}</span>
                            {statusBadge}
                          </div>
                          <div className="flex items-center gap-3 w-full sm:w-auto justify-between sm:justify-end">
                            <div className="flex items-center gap-1.5 text-zinc-400 text-xs">
                              <span className="text-[10px] text-zinc-500">Vence:</span>
                              <input
                                type="date"
                                value={formattedDateString}
                                onChange={(e) => {
                                  const newDateVal = e.target.value;
                                  if (newDateVal) {
                                    setCustomInstallmentDates(prev => ({
                                      ...prev,
                                      [inst.number]: newDateVal
                                    }));
                                  }
                                }}
                                className="px-2 py-1 bg-zinc-900 border border-zinc-700/60 rounded-lg text-xs font-mono text-zinc-300 focus:outline-none focus:border-indigo-500"
                              />
                            </div>
                            <span className="font-bold font-mono text-indigo-400 shrink-0">${formatCurrency(inst.amount)}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Sticky/Fixed Footer Action Panel */}
        {clients.length > 0 && (
          <div className="p-5 border-t border-zinc-850 bg-zinc-950 flex gap-3 shrink-0">
            <button
              onClick={onClose}
              type="button"
              className="flex-1 py-3 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl font-bold transition-all text-xs sm:text-sm active:scale-95 border border-zinc-800"
            >
              Cancelar
            </button>
            <button
              form="loan-form"
              type="submit"
              disabled={isSaving || numAmount <= 0}
              className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold transition-all text-xs sm:text-sm flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95 shadow-lg shadow-indigo-500/10"
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <span>{loanToEdit ? 'Guardar Cambios' : 'Crear Préstamo'}</span>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
