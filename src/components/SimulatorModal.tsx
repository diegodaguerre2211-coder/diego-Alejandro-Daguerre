import React, { useState, useEffect } from 'react';
import { X, Sparkles, Copy, Check, Share2, Calculator, Calendar, Landmark, MessageSquare, Search } from 'lucide-react';
import { Client } from '../types';
import { formatCurrency } from '../utils/format';

interface SimulatorModalProps {
  clients: Client[];
  onClose: () => void;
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

export default function SimulatorModal({ clients, onClose }: SimulatorModalProps) {
  const [selectedClientId, setSelectedClientId] = useState<string>('custom');
  const [clientSearchQuery, setClientSearchQuery] = useState('');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [customClientName, setCustomClientName] = useState('');
  const [customClientPhone, setCustomClientPhone] = useState('');
  
  const [amount, setAmount] = useState('');
  const [installmentsCount, setInstallmentsCount] = useState<number | ''>('');
  const [interestRate, setInterestRate] = useState<number | ''>('');
  const [firstDueDate, setFirstDueDate] = useState(() => {
    const d = new Date();
    d.setMonth(d.getMonth() + 1);
    return d.toISOString().split('T')[0];
  });

  const [copied, setCopied] = useState(false);

  // Sync interest rate with preset on installments count change
  useEffect(() => {
    if (installmentsCount) {
      if (DEFAULT_INTEREST_RATES[Number(installmentsCount)] !== undefined) {
        setInterestRate(DEFAULT_INTEREST_RATES[Number(installmentsCount)]);
      } else {
        const rate = Math.round(Number(installmentsCount) * 3.33);
        setInterestRate(rate);
      }
    } else {
      setInterestRate('');
    }
  }, [installmentsCount]);

  // Filter clients based on clientSearchQuery
  const filteredClients = clients.filter(c => {
    const term = clientSearchQuery.toLowerCase().trim();
    if (!term) return true;
    const fullName = `${c.firstName} ${c.lastName}`.toLowerCase();
    const reverseFullName = `${c.lastName} ${c.firstName}`.toLowerCase();
    const phone = (c.phone || '').toLowerCase();
    const dni = (c.dni || '').toLowerCase();
    return fullName.includes(term) || reverseFullName.includes(term) || phone.includes(term) || dni.includes(term);
  });

  const handleSelectClient = (client: Client) => {
    setSelectedClientId(client.id);
    const fullName = `${client.lastName}, ${client.firstName}`;
    setCustomClientName(`${client.firstName} ${client.lastName}`);
    setCustomClientPhone(client.phone || '');
    setClientSearchQuery(fullName);
    setDropdownOpen(false);
    
    // "siempre cuando cargo un cliente tiene que estar en nada"
    setAmount('');
    setInstallmentsCount('');
    setInterestRate('');
  };

  const handleSelectManual = () => {
    setSelectedClientId('custom');
    setCustomClientName('');
    setCustomClientPhone('');
    setClientSearchQuery('');
    setDropdownOpen(false);

    setAmount('');
    setInstallmentsCount('');
    setInterestRate('');
  };

  const numAmount = parseFloat(amount) || 0;
  const numInterestRate = parseFloat(String(interestRate)) || 0;
  const totalInterest = (numAmount * numInterestRate) / 100;
  const totalToPay = numAmount + totalInterest;
  const numInstallments = parseInt(String(installmentsCount)) || 0;
  const installmentVal = numInstallments > 0 ? totalToPay / numInstallments : 0;

  // Build simulated due dates
  const simulationList = [];
  const baseDate = new Date(firstDueDate || new Date());
  for (let i = 1; i <= numInstallments; i++) {
    const dueDate = new Date(baseDate);
    dueDate.setMonth(baseDate.getMonth() + (i - 1));
    simulationList.push({
      number: i,
      amount: installmentVal,
      date: dueDate
    });
  }

  // Clear simulator form back to pristine state
  const handleReset = () => {
    setSelectedClientId('custom');
    setClientSearchQuery('');
    setCustomClientName('');
    setCustomClientPhone('');
    setAmount('');
    setInstallmentsCount('');
    setInterestRate('');
  };

  // Generate budget text message - interest rate/percentage is EXCLUDED as requested
  const getBudgetMessage = () => {
    const nameStr = customClientName.trim() ? customClientName.trim() : 'Cliente';
    const amountStr = formatCurrency(numAmount);
    const instStr = numInstallments || 0;
    const instValStr = formatCurrency(installmentVal);
    const totalPayStr = formatCurrency(totalToPay);

    return `Estimado/a *${nameStr}*, le envío la simulación del préstamo solicitado:\n\n` +
      `💵 *Monto del préstamo:* $${amountStr}\n` +
      `📅 *Plan de pagos:* ${instStr} cuotas fijas de *$${instValStr}* cada una\n` +
      `💰 *Total a devolver:* $${totalPayStr}\n\n` +
      `La primera cuota vencería el *${baseDate.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}*.\n\n` +
      `Quedo a su entera disposición ante cualquier duda o para confirmar el alta del mismo. ¡Muchas gracias!`;
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(getBudgetMessage());
      setCopied(true);
      setTimeout(() => {
        setCopied(false);
        handleReset(); // returns to clean state after copying/sending
      }, 1500);
    } catch (err) {
      console.error('Failed to copy text', err);
    }
  };

  const handleWhatsApp = () => {
    const textUtf8 = encodeURIComponent(getBudgetMessage());
    let cleanPhone = customClientPhone.replace(/\D/g, '');
    
    // Add default international prefix if missing but looks like a standard Argentine / Latam number
    if (cleanPhone.length === 10) {
      // Often in Argentina 10 digits cell. Prefil with 54
      cleanPhone = '54' + cleanPhone;
    }
    
    const url = `https://api.whatsapp.com/send?${cleanPhone ? `phone=${cleanPhone}&` : ''}text=${textUtf8}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    
    // returns to clean state after opening WhatsApp
    handleReset();
  };

  // Build installment counts list based exactly on the interest rate chart
  const installmentOptions = [1, 2, 3, 4, 5, 6, 8, 10, 12, 14, 15, 16, 18, 20, 22, 24];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-1.5 sm:p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-zinc-950/65 backdrop-blur-sm" onClick={onClose} />
      
      {/* Container */}
      <div className="relative w-full max-w-3xl bg-zinc-900 border border-zinc-805 rounded-2xl sm:rounded-3xl shadow-2xl text-white z-10 flex flex-col h-auto max-h-[96vh] sm:max-h-[92vh] overflow-hidden animate-fade-in mx-1">
        
        {/* Close Button */}
        <button 
          onClick={onClose} 
          className="absolute top-3 right-3 sm:top-5 sm:right-5 p-1.5 sm:p-2 rounded-full hover:bg-zinc-805 text-zinc-400 hover:text-white transition z-30"
          type="button"
        >
          <X className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>

        {/* Modal Header */}
        <div className="p-4 sm:p-6 border-b border-zinc-850 bg-zinc-900/95 flex items-center gap-2.5 sm:gap-3 shrink-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-amber-500/10 rounded-xl flex items-center justify-center text-amber-400 border border-amber-500/20 shrink-0">
            <Calculator className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="pr-8 sm:pr-0">
            <h3 className="text-sm sm:text-lg font-bold font-display leading-tight">Simulador de Préstamos</h3>
            <p className="text-[10px] sm:text-xs text-zinc-400">Calcule e envíe presupuestos personalizados por WhatsApp</p>
          </div>
        </div>

        {/* Scrollable Simulator Form */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 custom-scrollbar space-y-4 sm:space-y-6">
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
            
            {/* Input Column */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-widest border-b border-zinc-800 pb-2 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-indigo-400" />
                <span>Configuración de Datos</span>
              </h4>

              {/* Searchable Client Selector */}
              <div className="relative">
                <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Buscar y Cargar Cliente
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Search className="h-4 w-4 text-zinc-500" />
                  </div>
                  <input
                    type="text"
                    placeholder="Buscar cliente por nombre o teléfono..."
                    value={clientSearchQuery}
                    onChange={(e) => {
                      setClientSearchQuery(e.target.value);
                      setDropdownOpen(true);
                    }}
                    onFocus={() => setDropdownOpen(true)}
                    className="w-full pl-9 pr-8 py-2.5 bg-zinc-850 border border-zinc-750 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs text-white placeholder-zinc-500 font-medium"
                  />
                  {clientSearchQuery && (
                    <button
                      type="button"
                      onClick={handleSelectManual}
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-zinc-500 hover:text-white transition"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* Dropdown list */}
                {dropdownOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setDropdownOpen(false)} />
                    <div className="absolute left-0 right-0 mt-1.5 max-h-56 overflow-y-auto bg-zinc-850 border border-zinc-750 rounded-xl shadow-2xl z-20 divide-y divide-zinc-805 custom-scrollbar">
                      {filteredClients.length > 0 ? (
                        filteredClients.map((c) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => handleSelectClient(c)}
                            className="w-full text-left px-4 py-3 hover:bg-zinc-800 transition flex items-center justify-between text-xs font-medium"
                          >
                            <div className="flex flex-col">
                              <span className="text-white font-semibold">
                                {c.lastName}, {c.firstName}
                              </span>
                              {c.dni && (
                                <span className="text-zinc-500 text-[10px]">
                                  DNI: {c.dni}
                                </span>
                              )}
                            </div>
                            {c.phone && (
                              <span className="text-zinc-400 font-mono text-[10px] bg-zinc-900/50 px-2 py-0.5 rounded border border-zinc-800">
                                📞 {c.phone}
                              </span>
                            )}
                          </button>
                        ))
                      ) : (
                        <div className="px-4 py-3 text-zinc-500 text-xs text-center flex flex-col gap-1">
                          <span>No se encontraron resultados</span>
                          <button
                            type="button"
                            onClick={handleSelectManual}
                            className="mt-1 text-indigo-400 hover:underline hover:text-indigo-300 font-bold"
                          >
                            Ingresar manualmente nuevo cliente
                          </button>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Custom Input Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                    Nombre Destinatario
                  </label>
                  <input
                    type="text"
                    placeholder="Ej. Germán Toto"
                    value={customClientName}
                    onChange={(e) => {
                      if (selectedClientId !== 'custom') setSelectedClientId('custom');
                      setCustomClientName(e.target.value);
                    }}
                    className="w-full px-3.5 py-2.5 bg-zinc-850 border border-zinc-750 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                    Teléfono Celular
                  </label>
                  <input
                    type="tel"
                    placeholder="Ej. 1123456789 (WhatsApp)"
                    value={customClientPhone}
                    onChange={(e) => {
                      if (selectedClientId !== 'custom') setSelectedClientId('custom');
                      setCustomClientPhone(e.target.value);
                    }}
                    className="w-full px-3.5 py-2.5 bg-zinc-850 border border-zinc-750 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs text-white"
                  />
                </div>
              </div>

              {/* Amount and Installments and Interest */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                    Monto Principal ($) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-500 font-bold text-xs">$</span>
                    <input
                      type="number"
                      step="1000"
                      placeholder="0"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="w-full pl-6 pr-3 py-2.5 bg-zinc-850 border border-zinc-750 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs font-mono font-bold"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                    Cantidad de Cuotas
                  </label>
                  <select
                    value={installmentsCount}
                    onChange={(e) => setInstallmentsCount(e.target.value !== '' ? parseInt(e.target.value) : '')}
                    className="w-full px-3 py-2.5 bg-zinc-850 border border-zinc-750 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs font-medium"
                    required
                  >
                    <option value="" className="bg-zinc-900 text-zinc-400">Seleccionar...</option>
                    {installmentOptions.map(num => (
                      <option key={num} value={num} className="bg-zinc-900 text-white">
                        {num} {num === 1 ? 'Cuota' : 'Cuotas'}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                    Tasa Interés (%)
                  </label>
                  <div className="relative">
                    <input
                      type="text"
                      readOnly
                      value={interestRate !== '' ? `${interestRate}` : ''}
                      placeholder="Automatico"
                      className="w-full pl-3 pr-6 py-2.5 bg-zinc-800 border border-zinc-750/80 rounded-xl text-xs font-mono font-bold text-indigo-300 focus:outline-none select-none cursor-not-allowed"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-indigo-400 font-bold text-xs">%</span>
                  </div>
                </div>
              </div>

              {/* Start Date / First installment Due */}
              <div>
                <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                  Fecha de Primer Vencimiento *
                </label>
                <div className="relative">
                  <input
                    type="date"
                    value={firstDueDate}
                    onChange={(e) => setFirstDueDate(e.target.value)}
                    className="w-full pl-10 pr-3 py-2.5 bg-zinc-850 border border-zinc-750 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500 text-xs text-white"
                    required
                  />
                  <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" />
                </div>
              </div>

              {/* Live Mathematical Indicators */}
              <div className="p-4 bg-zinc-950/40 border border-zinc-800 rounded-2xl space-y-2.5">
                <span className="text-[9px] font-bold text-zinc-500 uppercase tracking-widest block">Resumen del Plan</span>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <span className="text-[10px] text-zinc-400 block">Total de Interés ({interestRate}%):</span>
                    <span className="text-sm font-bold font-mono text-zinc-200">+${formatCurrency(totalInterest)}</span>
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-400 block">Total a devolver:</span>
                    <span className="text-sm font-bold font-mono text-emerald-400">${formatCurrency(totalToPay)}</span>
                  </div>
                </div>
                <div className="border-t border-zinc-850 pt-2 flex items-center justify-between">
                  <span className="text-[10px] font-bold text-orange-400">VALOR CUOTA (x {installmentsCount}):</span>
                  <span className="text-base font-bold font-mono text-orange-400">${formatCurrency(installmentVal)}</span>
                </div>
              </div>

            </div>

            {/* Simulated Preview and Budget message */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold text-zinc-400 uppercase tracking-widest border-b border-zinc-800 pb-2 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-indigo-400" />
                <span>Mensaje / Presupuesto para Whatsapp</span>
              </h4>

              {/* Simulated chat container */}
              <div className="bg-zinc-950 border border-zinc-805 rounded-2xl p-4 text-xs space-y-3 relative">
                <div className="flex items-center justify-between border-b border-zinc-900 pb-2">
                  <span className="font-semibold text-zinc-400 text-[10px] uppercase">Vista de mensaje</span>
                  <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                </div>
                <div className="max-h-[170px] overflow-y-auto font-sans leading-relaxed text-zinc-300 select-all whitespace-pre-wrap whitespace-pre custom-scrollbar bg-zinc-900/40 p-3 rounded-xl border border-zinc-900">
                  {getBudgetMessage()}
                </div>
                
                {/* Actions inside Chat component */}
                <div className="flex gap-2.5 pt-1">
                  <button
                    onClick={handleCopy}
                    className="flex-1 py-2.5 bg-zinc-800 border border-zinc-700 hover:bg-zinc-700 text-zinc-200 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 active:scale-95"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-400" />
                        <span className="text-emerald-400">¡Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 text-indigo-400" />
                        <span>Copiar Presupuesto</span>
                      </>
                    )}
                  </button>
                  <button
                    onClick={handleWhatsApp}
                    className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-lg shadow-emerald-600/10 active:scale-95"
                  >
                    <Share2 className="w-4 h-4" />
                    <span>WhatsApp</span>
                  </button>
                </div>
              </div>

              {/* Installments Breakdown schedule */}
              <div>
                <span className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-2 flex items-center gap-1">
                  <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                  <span>Distribución de Vencimientos</span>
                </span>
                <div className="max-h-32 overflow-y-auto border border-zinc-800 rounded-xl divide-y divide-zinc-800 custom-scrollbar bg-zinc-950/10 text-xs">
                  {simulationList.map((simInst) => (
                    <div key={simInst.number} className="flex justify-between items-center p-2.5">
                      <span className="font-semibold text-zinc-400">Cuota {simInst.number}</span>
                      <div className="flex items-center gap-4">
                        <span className="text-zinc-500 font-mono text-[10px]">
                          {simInst.date.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}
                        </span>
                        <span className="font-bold font-mono text-indigo-400">${formatCurrency(simInst.amount)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>

          </div>

        </div>

        {/* Modal Footer */}
        <div className="p-3.5 sm:p-5 border-t border-zinc-850 bg-zinc-950 flex items-center justify-between gap-3 shrink-0">
          <p className="text-[9px] sm:text-[10px] text-zinc-500 leading-normal flex items-center gap-1 max-w-[65%] sm:max-w-[60%]">
            <Landmark className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-zinc-600 shrink-0" />
            <span>Este simulador no guarda datos en el sistema.</span>
          </p>
          <button
            onClick={onClose}
            type="button"
            className="px-4 py-2 sm:px-6 sm:py-2.5 bg-zinc-805 hover:bg-zinc-700 text-zinc-300 rounded-xl font-bold transition-all text-xs active:scale-95"
          >
            Cerrar
          </button>
        </div>

      </div>
    </div>
  );
}
