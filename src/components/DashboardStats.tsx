import React, { useState } from 'react';
import { ResponsiveContainer, PieChart, Pie, Cell, Tooltip, BarChart, Bar, XAxis, YAxis, Legend } from 'recharts';
import { Loan, Client } from '../types';
import { formatCurrency } from '../utils/format';
import { Landmark, Users, DollarSign, Percent, TrendingUp, Calendar, AlertCircle, TrendingDown, Phone, ShieldAlert, Mail } from 'lucide-react';

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

interface DashboardStatsProps {
  loans: Loan[];
  clients: Client[];
  onResetAllData?: () => void;
}

export default function DashboardStats({ loans, clients, onResetAllData }: DashboardStatsProps) {
  // Selected month and year for "Balance por Mes de Vencimiento Seleccionado"
  const [selectedMonth, setSelectedMonth] = useState<number>(() => new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());

  // Reset confirmation states
  const [showConfirmReset, setShowConfirmReset] = useState(false);
  const [inputPassword, setInputPassword] = useState('');
  const [resetError, setResetError] = useState('');
  const [isResetDone, setIsResetDone] = useState(false);
  const [isResetting, setIsResetting] = useState(false);

  // New balance period selection states
  const [balancePeriod, setBalancePeriod] = useState<'mensual' | 'semestral' | 'anual'>('mensual');
  const [showOverdueDetails, setShowOverdueDetails] = useState(false);

  const handlePerformReset = async () => {
    if (inputPassword !== 'Cata2022') {
      setResetError('La clave ingresada es incorrecta.');
      return;
    }
    setResetError('');
    setIsResetting(true);
    try {
      if (onResetAllData) {
        await onResetAllData();
        setIsResetDone(true);
        setShowConfirmReset(false);
        setInputPassword('');
      }
    } catch (e) {
      setResetError('Ocurrió un error al intentar vaciar la base de datos.');
    } finally {
      setIsResetting(false);
    }
  };

  // Balance Range Computations
  const now = new Date();
  
  const getPeriodStartDate = (period: 'mensual' | 'semestral' | 'anual') => {
    const d = new Date(now);
    if (period === 'mensual') {
      d.setDate(d.getDate() - 30);
    } else if (period === 'semestral') {
      d.setDate(d.getDate() - 180);
    } else {
      d.setDate(d.getDate() - 365);
    }
    return d;
  };

  const periodStart = getPeriodStartDate(balancePeriod);

  // 1. Calculate new loans and projected interest inside the period
  let periodNewLoansCount = 0;
  let periodNewLoansPrincipal = 0;
  let periodNewLoansTotalToCollect = 0;
  let periodNewLoansProjectedInterest = 0;

  loans.forEach(l => {
    const cDate = l.createdAt?.toDate ? l.createdAt.toDate() : new Date();
    if (cDate >= periodStart && cDate <= now) {
      periodNewLoansCount++;
      periodNewLoansPrincipal += l.amount;
      periodNewLoansTotalToCollect += l.totalAmountToPay;
      periodNewLoansProjectedInterest += (l.totalAmountToPay - l.amount);
    }
  });

  // 2. Calculate actual collected amount & interest fraction made inside the period
  let periodTotalCollected = 0;
  let periodInterestCollected = 0; // Real cash profit
  let periodPrincipalCollected = 0;

  loans.forEach(l => {
    l.installments.forEach(inst => {
      inst.payments.forEach(pay => {
        const pDate = pay.date?.toDate ? pay.date.toDate() : new Date();
        if (pDate >= periodStart && pDate <= now) {
          periodTotalCollected += pay.amount;
          
          // Proportional profit factor based on the loan interest rate
          const rate = l.interestRate || 0;
          const interestRatio = rate > 0 ? rate / (100 + rate) : 0;
          const interestPart = pay.amount * interestRatio;
          
          periodInterestCollected += interestPart;
          periodPrincipalCollected += (pay.amount - interestPart);
        }
      });
    });
  });

  // 3. Outstanding Debtors
  interface DebtorRecord {
    clientId: string;
    clientName: string;
    clientDni: string;
    totalActiveLoans: number;
    totalOverdueLoans: number;
    remainingAmount: number;
    overdueAmount: number;
    overdueInstallmentsCount: number;
    phone?: string;
    email?: string;
  }

  const debtorsMap: { [id: string]: DebtorRecord } = {};
  
  loans.forEach(l => {
    if (l.status !== 'paid' && l.remainingAmount > 0) {
      const parentClient = clients.find(c => c.id === l.clientId);
      if (!debtorsMap[l.clientId]) {
        debtorsMap[l.clientId] = {
          clientId: l.clientId,
          clientName: l.clientName || 'Cliente',
          clientDni: l.clientDni || (parentClient?.dni || ''),
          totalActiveLoans: 0,
          totalOverdueLoans: 0,
          remainingAmount: 0,
          overdueAmount: 0,
          overdueInstallmentsCount: 0,
          phone: parentClient?.phone,
          email: parentClient?.email
        };
      }
      
      debtorsMap[l.clientId].totalActiveLoans += 1;
      if (l.status === 'overdue') {
        debtorsMap[l.clientId].totalOverdueLoans += 1;
      }
      debtorsMap[l.clientId].remainingAmount += l.remainingAmount;

      // Count and sum overdue installments for this specific debtor
      let overdueCount = 0;
      let overdueSum = 0;
      l.installments.forEach(inst => {
        if (inst.status !== 'paid' && inst.dueDate.toDate() < now) {
          overdueCount++;
          overdueSum += Math.max(0, inst.amount - inst.paidAmount);
        }
      });
      debtorsMap[l.clientId].overdueInstallmentsCount += overdueCount;
      debtorsMap[l.clientId].overdueAmount += overdueSum;
    }
  });

  const periodDebtorsList = Object.values(debtorsMap).sort((a, b) => b.remainingAmount - a.remainingAmount);
  const totalAmountOwedByDebtors = periodDebtorsList.reduce((sum, d) => sum + d.remainingAmount, 0);
  
  // Clients who are strictly "pasados de fecha" (overdue)
  const overdueDebtorsList = periodDebtorsList.filter(d => d.totalOverdueLoans > 0 || d.overdueInstallmentsCount > 0);
  const totalAmountOwedOverdue = overdueDebtorsList.reduce((sum, d) => sum + d.overdueAmount, 0);

  // General metrics
  const totalPrincipal = loans.reduce((sum, l) => sum + l.amount, 0);
  const totalToCollect = loans.reduce((sum, l) => sum + l.totalAmountToPay, 0);
  const totalCollected = loans.reduce((sum, l) => sum + l.totalPaid, 0);
  const totalRemaining = loans.reduce((sum, l) => sum + l.remainingAmount, 0);
  
  const activeLoans = loans.filter(l => l.status === 'active');
  const finishedLoans = loans.filter(l => l.status === 'paid');
  const overdueLoans = loans.filter(l => l.status === 'overdue');

  const globalCollectionRate = totalToCollect > 0 ? (totalCollected / totalToCollect) * 100 : 0;

  // Chart 1: Donut data for collected vs pending
  const portfolioData = [
    { name: 'Cobrado', value: totalCollected, color: '#10b981' },
    { name: 'Pendiente', value: totalRemaining, color: '#f59e0b' },
  ];

  // Chart 2: Loans by status
  const statusData = [
    { name: 'Activos', cantidad: activeLoans.length, color: '#6366f1' },
    { name: 'Saldados', cantidad: finishedLoans.length, color: '#10b981' },
    { name: 'Vencidos', cantidad: overdueLoans.length, color: '#ef4444' },
  ];

  // Search upcoming payments in the next 30 days
  const today = new Date();
  const next30Days = new Date();
  next30Days.setDate(today.getDate() + 30);

  const upcomingPayments: {
    clientName: string;
    installmentNum: number;
    amount: number;
    dueDate: Date;
    daysRem: number;
  }[] = [];

  loans.forEach(loan => {
    if (loan.status !== 'paid') {
      loan.installments.forEach(inst => {
        if (inst.status !== 'paid') {
          const due = inst.dueDate.toDate();
          if (due >= today && due <= next30Days) {
            const diffTime = due.getTime() - today.getTime();
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
            upcomingPayments.push({
              clientName: loan.clientName,
              installmentNum: inst.number,
              amount: inst.amount - inst.paidAmount,
              dueDate: due,
              daysRem: diffDays
            });
          }
        }
      });
    }
  });

  // Sort upcoming payments by date ascending (soonest first)
  upcomingPayments.sort((a, b) => a.dueDate.getTime() - b.dueDate.getTime());

  // Calculate stats for the selected month & year on the control panel
  let selectedMonthPlanned = 0;
  let selectedMonthCollected = 0;
  let selectedMonthPending = 0;
  let selectedMonthInstallmentsCount = 0;

  loans.forEach(loan => {
    loan.installments.forEach(inst => {
      const dueDate = inst.dueDate.toDate();
      if (dueDate.getMonth() === selectedMonth && dueDate.getFullYear() === selectedYear) {
        selectedMonthPlanned += inst.amount;
        selectedMonthCollected += inst.paidAmount;
        selectedMonthInstallmentsCount++;
        
        const isPaid = inst.status === 'paid' || (inst.amount - inst.paidAmount) <= 0.05;
        if (!isPaid) {
          selectedMonthPending += (inst.amount - inst.paidAmount);
        }
      }
    });
  });

  return (
    <div className="space-y-10">
      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-zinc-900/90 border border-zinc-850 p-4 sm:p-6 rounded-3xl relative overflow-hidden group shadow-lg shadow-zinc-950/25">
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 via-transparent to-transparent opacity-50" />
          <div className="absolute top-0 right-0 w-20 h-20 bg-indigo-500/5 rounded-full -mr-6 -mt-6" />
          <div className="w-9 h-9 sm:w-10 sm:h-10 bg-indigo-500/10 rounded-xl flex items-center justify-center text-indigo-400 border border-indigo-500/20 mb-3 sm:mb-4 relative z-10">
            <Landmark className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-indigo-400" />
          </div>
          <p className="text-[10px] sm:text-xs font-bold text-zinc-400 uppercase tracking-wider relative z-10">Total Prestado</p>
          <div className="text-lg xs:text-xl sm:text-2xl md:text-3xl lg:text-2xl xl:text-3xl font-black font-display text-zinc-100 mt-1.5 sm:mt-2 font-mono tracking-tight relative z-10 break-all select-all">
            ${formatCurrency(totalPrincipal)}
          </div>
          <p className="text-[9px] sm:text-[10px] text-zinc-500 mt-1 sm:mt-1.5 relative z-10">Capital inicial colocado</p>
        </div>

        <div className="bg-zinc-900/90 border border-zinc-850 p-4 sm:p-6 rounded-3xl relative overflow-hidden group shadow-lg shadow-zinc-950/25">
          <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 via-transparent to-transparent opacity-50" />
          <div className="absolute top-0 right-0 w-20 h-20 bg-emerald-500/5 rounded-full -mr-6 -mt-6" />
          <div className="w-9 h-9 sm:w-10 sm:h-10 bg-emerald-500/10 rounded-xl flex items-center justify-center text-emerald-400 border border-emerald-500/20 mb-3 sm:mb-4 relative z-10">
            <DollarSign className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-emerald-400" />
          </div>
          <p className="text-[10px] sm:text-xs font-bold text-zinc-400 uppercase tracking-wider relative z-10">Recuperado / Cobrado</p>
          <div className="text-lg xs:text-xl sm:text-2xl md:text-3xl lg:text-2xl xl:text-3xl font-black font-display text-emerald-405 mt-1.5 sm:mt-2 font-mono tracking-tight text-emerald-400 drop-shadow-[0_2px_8px_rgba(16,185,129,0.2)] relative z-10 break-all select-all">
            ${formatCurrency(totalCollected)}
          </div>
          <p className="text-[9px] sm:text-[10px] text-zinc-500 mt-1 sm:mt-1.5 relative z-10">Suma de pagos recibidos</p>
        </div>

        <div className="bg-zinc-900/90 border border-zinc-850 p-4 sm:p-6 rounded-3xl relative overflow-hidden group shadow-lg shadow-zinc-950/25">
          <div className="absolute inset-0 bg-gradient-to-br from-amber-500/5 via-transparent to-transparent opacity-50" />
          <div className="absolute top-0 right-0 w-20 h-20 bg-amber-500/5 rounded-full -mr-6 -mt-6" />
          <div className="w-9 h-9 sm:w-10 sm:h-10 bg-amber-500/10 rounded-xl flex items-center justify-center text-amber-500 border border-amber-500/20 mb-3 sm:mb-4 relative z-10">
            <TrendingUp className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-amber-400" />
          </div>
          <p className="text-[10px] sm:text-xs font-bold text-zinc-400 uppercase tracking-wider relative z-10">Cartera Pendiente</p>
          <div className="text-lg xs:text-xl sm:text-2xl md:text-3xl lg:text-2xl xl:text-3xl font-black font-display text-amber-405 mt-1.5 sm:mt-2 font-mono tracking-tight text-amber-400 drop-shadow-[0_2px_8px_rgba(245,158,11,0.2)] relative z-10 break-all select-all">
            ${formatCurrency(totalRemaining)}
          </div>
          <p className="text-[9px] sm:text-[10px] text-zinc-500 mt-1 sm:mt-1.5 relative z-10">Capital + Interés restante</p>
        </div>

        <div className="bg-zinc-900/90 border border-zinc-850 p-4 sm:p-6 rounded-3xl relative overflow-hidden group shadow-lg shadow-zinc-950/25">
          <div className="absolute inset-0 bg-gradient-to-br from-indigo-500/5 via-transparent to-transparent opacity-50" />
          <div className="absolute top-0 right-0 w-20 h-20 bg-pink-500/5 rounded-full -mr-6 -mt-6" />
          <div className="w-9 h-9 sm:w-10 sm:h-10 bg-pink-500/10 rounded-xl flex items-center justify-center text-pink-400 border border-pink-500/20 mb-3 sm:mb-4 relative z-10">
            <Percent className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-pink-400" />
          </div>
          <p className="text-[10px] sm:text-xs font-bold text-zinc-400 uppercase tracking-wider relative z-10">Tasa de Cobro</p>
          <div className="text-lg xs:text-xl sm:text-2xl md:text-3xl lg:text-2xl xl:text-3xl font-black font-display text-indigo-405 mt-1.5 sm:mt-2 font-mono tracking-tight text-indigo-400 drop-shadow-[0_2px_8px_rgba(99,102,241,0.2)] relative z-10 select-all">
            {globalCollectionRate.toFixed(1)}%
          </div>
          <p className="text-[9px] sm:text-[10px] text-zinc-500 mt-1 sm:mt-1.5 relative z-10">Porcentaje total devuelto</p>
        </div>
      </div>

      {/* --- SECCIÓN CONTROL DE VENCIMIENTOS MENSUALES --- */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-[32px] p-6 sm:p-8 space-y-6 relative overflow-hidden shadow-xl shadow-zinc-950/20">
        <div className="absolute inset-0 bg-gradient-to-tr from-amber-500/5 via-transparent to-transparent opacity-40 pointer-events-none" />
        
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-zinc-805 relative z-10 font-sans">
          <div>
            <h3 className="text-base font-bold text-zinc-150 flex items-center gap-2 font-display">
              📅 Deuda por Mes de Vencimiento
            </h3>
            <p className="text-xs text-zinc-500 mt-1 font-medium">
              Suma todos los saldos pendientes o adeudados planificados para el mes seleccionado.
            </p>
          </div>
          
          <div className="flex gap-2.5 items-center">
            {/* Month selector */}
            <select
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(Number(e.target.value))}
              className="bg-zinc-950 border border-zinc-800 hover:border-zinc-700 text-zinc-105 font-bold text-xs sm:text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500/40 cursor-pointer transition-colors"
            >
              {MONTH_NAMES.map((name, i) => (
                <option key={i} value={i}>
                  {name}
                </option>
              ))}
            </select>

            {/* Year selector */}
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              className="bg-zinc-950 border border-zinc-800 hover:border-zinc-700 text-zinc-105 font-bold text-xs sm:text-sm rounded-xl px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-amber-500/40 cursor-pointer transition-colors font-mono"
            >
              {[2024, 2025, 2026, 2027, 2028].map((yr) => (
                <option key={yr} value={yr}>
                  {yr}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Stats Grid for Selected Month */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 relative z-10 font-sans">
          <div className="bg-zinc-950/50 border border-zinc-850 p-5 rounded-2xl relative">
            <span className="text-[10px] text-zinc-500 font-extrabold uppercase tracking-widest block select-none">
              Cuotas Programadas ({MONTH_NAMES[selectedMonth]})
            </span>
            <span className="font-bold font-mono text-xl sm:text-2xl text-zinc-100 mt-2 block break-all select-all">
              ${formatCurrency(selectedMonthPlanned)}
            </span>
            <span className="text-[9px] text-zinc-500 mt-1 block">
              {selectedMonthInstallmentsCount} {selectedMonthInstallmentsCount === 1 ? 'vencimiento programado' : 'vencimientos programados'}
            </span>
          </div>

          <div className="bg-zinc-950/50 border border-zinc-850 p-5 rounded-2xl relative">
            <span className="text-[10px] text-emerald-500 font-extrabold uppercase tracking-widest block select-none">
              Cobros Realizados
            </span>
            <span className="font-bold font-mono text-xl sm:text-2xl text-emerald-400 mt-2 block break-all select-all">
              ${formatCurrency(selectedMonthCollected)}
            </span>
            <span className="text-[9px] text-zinc-500 mt-1 block">
              Monto ya cobrado de este mes
            </span>
          </div>

          <div className="bg-zinc-950/55 border border-amber-500/10 p-5 rounded-2xl relative bg-gradient-to-br from-amber-500/5 to-transparent">
            <div className="absolute top-2.5 right-2.5 w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
            <span className="text-[10px] text-amber-500 font-extrabold uppercase tracking-widest block select-none">
              Total Restante / Adeudado
            </span>
            <span className="font-bold font-mono text-xl sm:text-2xl text-amber-500 mt-2 block break-all select-all drop-shadow-[0_2px_8px_rgba(245,158,11,0.2)]">
              ${formatCurrency(selectedMonthPending)}
            </span>
            <span className="text-[9px] text-zinc-450 mt-1 block font-medium">
              Suma de todos los saldos pendientes e impagos
            </span>
          </div>
        </div>
      </div>

      {/* --- SECCIÓN BALANCES DE PERÍODO & CLIENTES EN MORA --- */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-[32px] p-6 sm:p-8 space-y-6 relative overflow-hidden shadow-xl shadow-zinc-950/20">
        <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500/5 via-transparent to-transparent opacity-40 pointer-events-none" />
        
        {/* Header and Period Buttons */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-zinc-805 relative z-10">
          <div>
            <h3 className="text-base font-bold text-zinc-150 flex items-center gap-2 font-display">
              🏛️ Balance Financiero Integrado
            </h3>
            <p className="text-xs text-zinc-500 mt-1">
              Consulte el rendimiento, ganancias recaudadas y deudas activas agrupadas por plazos.
            </p>
          </div>
          
          <div className="flex bg-zinc-950 p-1 border border-zinc-805 rounded-xl self-start lg:self-auto shadow-inner">
            {(['mensual', 'semestral', 'anual'] as const).map((period) => (
              <button
                key={period}
                type="button"
                onClick={() => setBalancePeriod(period)}
                className={`px-4 py-2 text-xs font-bold uppercase tracking-wider rounded-lg transition-all cursor-pointer ${
                  balancePeriod === period
                    ? 'bg-zinc-800 text-indigo-300 shadow-md shadow-zinc-950/20'
                    : 'text-zinc-500 hover:text-zinc-300 font-semibold'
                }`}
              >
                {period === 'mensual' && '📆 Mensual'}
                {period === 'semestral' && '🗓️ Semestral'}
                {period === 'anual' && '📊 Anual'}
              </button>
            ))}
          </div>
        </div>

        {/* Balance Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 relative z-10">
          {/* Card 1: Rendimiento y Préstamos Otorgados */}
          <div className="bg-zinc-950/50 border border-zinc-850 p-5 rounded-2xl space-y-3.5">
            <div className="flex items-center gap-2 text-indigo-400">
              <Calendar className="w-4 h-4" />
              <span className="text-[11px] font-bold uppercase tracking-wider">Actividad del Período</span>
            </div>
            
            <div className="space-y-2.5 pt-1">
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-450">Nuevos Préstamos:</span>
                <span className="font-bold text-zinc-200">{periodNewLoansCount} otorgados</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-450">Capital Colocado:</span>
                <span className="font-bold font-mono text-zinc-200">${formatCurrency(periodNewLoansPrincipal)}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-450">Total a Devuelta:</span>
                <span className="font-bold font-mono text-zinc-350">${formatCurrency(periodNewLoansTotalToCollect)}</span>
              </div>
            </div>
            
            <div className="bg-indigo-950/25 border border-indigo-900/40 p-3 rounded-xl">
              <span className="text-[9px] uppercase font-bold text-indigo-400 block tracking-wider">Ganancia Proyectada</span>
              <span className="text-base font-black font-mono text-indigo-305 mt-1 block">
                +${formatCurrency(periodNewLoansProjectedInterest)}
              </span>
              <span className="text-[9px] text-zinc-500 mt-0.5 block">Intereses a devengar de estos créditos</span>
            </div>
          </div>

          {/* Card 2: GANANCIA COBRADA REAL (Efectivo) */}
          <div className="bg-zinc-950/50 border border-zinc-850 p-5 rounded-2xl space-y-3.5">
            <div className="flex items-center gap-2 text-emerald-400">
              <DollarSign className="w-4 h-4" />
              <span className="text-[11px] font-bold uppercase tracking-wider">Flujo de Caja Realizado</span>
            </div>
            
            <div className="space-y-2.5 pt-1">
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-450">Cobros Totales:</span>
                <span className="font-bold font-mono text-zinc-200">${formatCurrency(periodTotalCollected)}</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-450">Capital Recuperado:</span>
                <span className="font-bold font-mono text-zinc-200">${formatCurrency(periodPrincipalCollected)}</span>
              </div>
              <div className="flex justify-between items-center text-xs border-t border-zinc-850/80 pt-2">
                <span className="text-zinc-400 font-medium">Margen Promedio:</span>
                <span className="font-bold text-zinc-350">
                  {periodNewLoansCount > 0 ? (periodNewLoansProjectedInterest / periodNewLoansPrincipal * 100).toFixed(0) : '0'}% interés
                </span>
              </div>
            </div>
            
            <div className="bg-emerald-950/20 border border-emerald-900/40 p-3 rounded-xl shadow-sm">
              <span className="text-[9px] uppercase font-bold text-emerald-400 block tracking-wider">Ganancia Cobrada Real</span>
              <span className="text-lg font-black font-mono text-emerald-400 mt-1 block drop-shadow-[0_1px_4px_rgba(16,185,129,0.15)]">
                +${formatCurrency(periodInterestCollected)}
              </span>
              <span className="text-[9px] text-zinc-500 mt-0.5 block">Ganancia de intereses recibidos en mano</span>
            </div>
          </div>

          {/* Card 3: CARTERA DE GENTE QUE DEBE */}
          <div className="bg-zinc-950/50 border border-zinc-850 p-5 rounded-2xl space-y-3.5">
            <div className="flex items-center gap-2 text-amber-500">
              <Users className="w-4 h-4" />
              <span className="text-[11px] font-bold uppercase tracking-wider">Cartera de Deudores</span>
            </div>
            
            <div className="space-y-2.5 pt-1">
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-450">Clientes que Deben:</span>
                <span className="font-bold text-zinc-200">{periodDebtorsList.length} deudores activos</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-450">En Mora (Con Retraso):</span>
                <span className="font-bold text-rose-400">{overdueDebtorsList.length} pasados de fecha</span>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-zinc-450">Total Cartera Pendiente:</span>
                <span className="font-bold font-mono text-zinc-200">${formatCurrency(totalAmountOwedByDebtors)}</span>
              </div>
            </div>
            
            <div className="bg-red-950/20 border border-red-900/30 p-3 rounded-xl">
              <span className="text-[9px] uppercase font-bold text-rose-400 block tracking-wider">Deuda Pasada de Fecha</span>
              <span className="text-lg font-black font-mono text-rose-400 mt-1 block">
                ${formatCurrency(totalAmountOwedOverdue)}
              </span>
              <span className="text-[9px] text-zinc-505 mt-0.5 block">Monto en mora de cuotas vencidas</span>
            </div>
          </div>
        </div>

        {/* ALERTA DEUDORES PASADOS DE FECHA BUTTON */}
        <div className="pt-2 relative z-10">
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-4 bg-zinc-950 p-4 border border-zinc-805 rounded-2xl">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-rose-500/10 rounded-xl flex items-center justify-center text-rose-400 border border-rose-500/20 shrink-0">
                <ShieldAlert className="w-4.5 h-4.5" />
              </div>
              <div>
                <p className="text-xs font-bold text-rose-400 uppercase tracking-wide">
                  ⚠️ Clientes Pendientes Pasados de Fecha ({overdueDebtorsList.length})
                </p>
                <p className="text-[11px] text-zinc-500 font-medium font-sans">
                  Personas que poseen cuotas vencidas y están atrasados con su cronograma de pago.
                </p>
              </div>
            </div>
            
            <div className="flex flex-wrap items-center gap-3 w-full lg:w-auto justify-between lg:justify-end">
              <div className="bg-red-500/10 px-3.5 py-2.5 rounded-xl border border-red-500/25 font-mono text-xs text-red-400 font-black flex items-center gap-1.5 shadow-lg shadow-red-500/5">
                <span className="font-sans font-bold text-zinc-400">Total Vencido:</span>
                <span>${formatCurrency(totalAmountOwedOverdue)} ARS</span>
              </div>
              <button
                type="button"
                onClick={() => setShowOverdueDetails(!showOverdueDetails)}
                className={`px-4 py-2.5 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95 shrink-0 ${
                  showOverdueDetails
                    ? 'bg-zinc-800 text-white border border-zinc-700'
                    : 'bg-rose-500 text-white hover:bg-rose-600 shadow-md shadow-rose-500/15'
                }`}
              >
                {showOverdueDetails ? 'Ocultar Listado' : 'Ver Quiénes Son 👀'}
              </button>
            </div>
          </div>

          {/* Collapsible details of overdue clients */}
          {showOverdueDetails && (
            <div className="mt-4 border border-zinc-805 rounded-2xl bg-zinc-950 p-4 space-y-3.5 max-h-[400px] overflow-y-auto custom-scrollbar animate-fade-in">
              <div className="flex justify-between items-center pb-2 border-b border-zinc-850">
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                  Cliente / DNI
                </span>
                <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest text-right">
                  Monto Pendiente
                </span>
              </div>
              
              {overdueDebtorsList.length === 0 ? (
                <div className="text-center py-6 text-xs text-zinc-500 italic">
                  ¡Excelente! No hay clientes con cuotas atrasadas o pasadas de fecha en este momento.
                </div>
              ) : (
                <div className="divide-y divide-zinc-850/60 font-sans font-sans">
                  {overdueDebtorsList.map((debtor) => {
                    // pre-build whatsapp template message
                    const whatsappMsg = `Hola ${debtor.clientName.split(',')[1]?.trim() || debtor.clientName}. Te saludamos de SocioPrest. Te recordamos que posees cuotas con vencimiento pendiente por un saldo de $${formatCurrency(debtor.overdueAmount)} (mas intereses acumulados por mora). Te recordamos que de no recibir respuesta o regularizarse a la brevedad, la deuda estará sujeta a recargos e intereses adicionales. Quedamos a tu disposición para registrar tu pago. ¡Muchas gracias!`;
                    const whatsappLink = debtor.phone 
                      ? `https://api.whatsapp.com/send?phone=${debtor.phone.replace(/[^0-9]/g, '')}&text=${encodeURIComponent(whatsappMsg)}`
                      : null;
                    const mailLink = debtor.email
                      ? `mailto:${debtor.email}?subject=${encodeURIComponent('Recordatorio de Pago - SocioPrest')}&body=${encodeURIComponent(whatsappMsg)}`
                      : null;

                    return (
                      <div key={debtor.clientId} className="flex flex-col sm:flex-row justify-between items-start sm:items-center py-3 gap-3 first:pt-0 last:pb-0">
                        <div>
                          <p className="font-bold text-zinc-200 text-xs sm:text-sm">
                            {debtor.clientName}
                          </p>
                          <div className="flex flex-wrap gap-2 items-center mt-1 text-[10px] text-zinc-500 font-medium">
                            <span className="font-mono bg-zinc-900 border border-zinc-850 px-1.5 py-0.2 rounded text-zinc-400">
                              DNI: {debtor.clientDni}
                            </span>
                            <span className="bg-red-500/10 text-red-400 border border-red-500/20 px-1.5 py-0.2 rounded font-bold uppercase">
                              ⚠️ {debtor.overdueInstallmentsCount} {debtor.overdueInstallmentsCount === 1 ? 'cuota vencida' : 'cuotas vencidas'}
                            </span>
                            {debtor.phone && (
                              <span className="text-zinc-400">
                                📞 {debtor.phone}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 self-end sm:self-auto shrink-0 w-full sm:w-auto justify-between sm:justify-end">
                          <div className="text-left sm:text-right">
                            <span className="font-black font-mono text-sm block text-red-400 bg-red-500/5 px-2.5 py-1 rounded border border-red-500/15 text-center">
                              ${formatCurrency(debtor.overdueAmount)}
                            </span>
                            <span className="text-[9px] text-red-400 block uppercase font-bold mt-1 text-center sm:text-right">
                              Cuotas Vencidas
                            </span>
                            <span className="text-[8px] text-zinc-500 block text-left sm:text-right italic mt-0.5">
                              Saldo total crédito: ${formatCurrency(debtor.remainingAmount)}
                            </span>
                          </div>

                          <div className="flex gap-1.5">
                            {mailLink ? (
                              <a
                                href={mailLink}
                                className="px-3.5 py-2 bg-indigo-600/10 hover:bg-indigo-600 text-indigo-400 hover:text-white border border-indigo-500/20 hover:border-transparent rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer shadow-md"
                                title="Enviar recordatorio de cobro por Correo Electrónico"
                              >
                                <Mail className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                                <span>Mail</span>
                              </a>
                            ) : null}

                            {whatsappLink ? (
                              <a
                                href={whatsappLink}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-505 text-white filter brightness-95 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer hover:scale-103 shadow-md"
                                title="Enviar mensaje recordatorio de cobro por WhatsApp"
                              >
                                <Phone className="w-3.5 h-3.5" />
                                <span>WhatsApp</span>
                              </a>
                            ) : (
                              <div className="px-3.5 py-2 bg-zinc-900 border border-zinc-800 text-zinc-500 rounded-xl text-xs font-semibold cursor-not-allowed select-none">
                                Sin Teléfono
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Charts Bento grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left chart card: Recovery breakdown */}
        <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-[32px] md:col-span-1">
          <h3 className="text-sm font-bold tracking-wider uppercase text-zinc-400 mb-6 font-display">Distribución de Cartera</h3>
          <div className="h-44 relative flex items-center justify-center">
            {totalToCollect === 0 ? (
              <div className="text-xs text-zinc-500 italic block">Sin datos de préstamos</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={portfolioData}
                    cx="50%"
                    cy="50%"
                    innerRadius={50}
                    outerRadius={70}
                    paddingAngle={4}
                    dataKey="value"
                  >
                    {portfolioData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    formatter={(val) => `$${formatCurrency(val as number)}`}
                    contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: '12px' }}
                  />
                </PieChart>
              </ResponsiveContainer>
            )}
            {totalToCollect > 0 && (
              <div className="absolute flex flex-col items-center">
                <span className="text-xxs uppercase text-zinc-500 tracking-wider">Deuda Cobrada</span>
                <span className="text-lg font-bold font-mono text-zinc-100">{globalCollectionRate.toFixed(0)}%</span>
              </div>
            )}
          </div>
          <div className="flex justify-center gap-6 mt-4 text-xs font-semibold">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" />
              <span className="text-zinc-300">Cobrado: ${formatCurrency(totalCollected)}</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
              <span className="text-zinc-300">Pendiente: ${formatCurrency(totalRemaining)}</span>
            </div>
          </div>
        </div>

        {/* Center chart card: Loan statuses */}
        <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-[32px] md:col-span-1">
          <h3 className="text-sm font-bold tracking-wider uppercase text-zinc-400 mb-6 font-display">Estado de Préstamos</h3>
          <div className="h-44">
            {loans.length === 0 ? (
              <div className="h-full flex items-center justify-center text-xs text-zinc-500 italic">Por favor, cree un préstamo.</div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={statusData} margin={{ top: 10, right: 10, left: -25, bottom: 5 }}>
                  <XAxis dataKey="name" stroke="#a1a1aa" fontSize={11} tickLine={false} />
                  <YAxis stroke="#a1a1aa" fontSize={11} tickLine={false} allowDecimals={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#18181b', borderColor: '#27272a', borderRadius: '12px' }}
                    cursor={{ fill: 'rgba(255, 255, 255, 0.05)' }}
                  />
                  <Bar dataKey="cantidad" radius={[4, 4, 0, 0]}>
                    {statusData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
          <div className="grid grid-cols-3 gap-2 mt-4 text-center text-2xs uppercase tracking-wider font-bold text-zinc-400">
            <div>
              <span className="text-indigo-400 text-lg font-mono block">{activeLoans.length}</span>
              Activos
            </div>
            <div>
              <span className="text-emerald-400 text-lg font-mono block">{finishedLoans.length}</span>
              Saldados
            </div>
            <div>
              <span className="text-rose-500 text-lg font-mono block">{overdueLoans.length}</span>
              Vencidos
            </div>
          </div>
        </div>

        {/* Right card: Upcoming maturities in next 30 days */}
        <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-[32px] md:col-span-1 flex flex-col justify-between">
          <div>
            <h3 className="text-sm font-bold tracking-wider uppercase text-zinc-400 mb-4 font-display">Próximos Vencimientos (30 días)</h3>
            
            {upcomingPayments.length === 0 ? (
              <div className="py-10 text-center text-xs text-zinc-500 italic">
                No hay vencimientos de cuotas programados para los siguientes 30 días.
              </div>
            ) : (
              <div className="space-y-3 max-h-48 overflow-y-auto pr-1/2 custom-scrollbar">
                {upcomingPayments.slice(0, 4).map((pay, idx) => (
                  <div key={idx} className="p-3 bg-zinc-950 border border-zinc-850 rounded-xl flex justify-between items-center text-xs">
                    <div>
                      <p className="font-bold text-zinc-200 whitespace-nowrap md:whitespace-normal overflow-x-auto md:overflow-visible scrollbar-none pb-0.5 max-w-[120px] sm:max-w-[160px] md:max-w-none block leading-tight">{pay.clientName}</p>
                      <p className="text-[10px] text-zinc-400 mt-0.5">Cuota {pay.installmentNum}</p>
                      <span className={`inline-block text-[9px] font-bold px-1.5 py-0.5 rounded mt-1.5 ${
                        pay.daysRem <= 3 
                          ? 'bg-rose-500/10 text-rose-400 border border-rose-500/20' 
                          : pay.daysRem <= 7 
                            ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20' 
                            : 'bg-zinc-800 text-zinc-400'
                      }`}>
                        {pay.daysRem === 1 ? 'Vence mañana' : `Vence en ${pay.daysRem} días`}
                      </span>
                    </div>
                    <span className="font-bold font-mono text-indigo-400">${formatCurrency(pay.amount)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Dynamic storage status panel explaining to client where the data is kept */}
      <div className="bg-zinc-950/40 border border-zinc-900 rounded-[32px] p-6 sm:p-8 space-y-6">
        <h4 className="text-sm font-bold tracking-wider uppercase text-zinc-400 flex items-center gap-2 font-display">
          🛡️ Arquitectura y Almacenamiento de Datos
        </h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs text-zinc-400 leading-relaxed">
          <div className="space-y-2">
            <p className="font-semibold text-zinc-200">1. Sincronización en la Nube (Google Firebase / Firestore)</p>
            <p>La información de sus clientes, cuotas y cobros se guarda directamente en la base de datos cloud de <b>Google Cloud Firestore</b> vinculada con su cuenta. Esto garantiza que sus registros estén siempre respaldados y en tiempo real.</p>
          </div>
          <div className="space-y-2">
            <p className="font-semibold text-zinc-200">2. Resiliencia y Funcionamiento Offline (Almacenamiento Local)</p>
            <p>Si pierde la conexión a Internet o temporalmente la base de datos está desconectada, nuestra aplicación cuenta con un fallback automático de transferencia local que almacena los registros de forma segura en el <b>Almacenamiento Local (localStorage)</b> de su celular o computadora, permitiéndole operar con total normalidad y sincronizar al volver a estar online.</p>
          </div>
        </div>

        {onResetAllData && (
          <div className="pt-6 border-t border-zinc-900">
            {!showConfirmReset ? (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="space-y-1 text-left w-full">
                  <p className="font-bold text-xs text-red-400 uppercase tracking-wide">⚠️ Zona de Peligro / Borrado de Datos</p>
                  <p className="text-[11px] text-zinc-500 leading-relaxed font-sans">
                    ¿Desea limpiar el sistema y la base de datos por completo para empezar de cero? Esta acción eliminará permanentemente todos sus clientes, préstamos y movimientos ingresados.
                  </p>
                </div>
                <button
                  onClick={() => {
                    setShowConfirmReset(true);
                    setInputPassword('');
                    setResetError('');
                    setIsResetDone(false);
                  }}
                  type="button"
                  className="w-full sm:w-auto px-5 py-3 bg-red-500/10 border border-red-500/20 text-red-305 hover:text-red-200 hover:bg-red-500/15 rounded-2xl text-xs font-bold transition-all active:scale-[0.98] cursor-pointer shrink-0"
                >
                  Borrar Todo y Poner en Cero
                </button>
              </div>
            ) : (
              <div className="bg-red-950/10 border border-red-900/30 p-5 rounded-2xl space-y-4 max-w-xl text-left">
                <div className="flex items-center gap-2">
                  <span className="text-sm">🔐</span>
                  <p className="font-bold text-xs text-red-400 uppercase tracking-wider">Confirmar Acción Irreversible</p>
                </div>
                
                <p className="text-[11px] text-zinc-400 leading-normal">
                  Esta acción eliminará de forma irreversible toda la información en la nube y el dispositivo. Por favor, escriba la clave de seguridad para autorizar el vaciado del sistema.
                </p>

                <div className="space-y-2">
                  <label className="block text-[10px] font-bold text-zinc-500 uppercase tracking-widest">
                    Clave de Confirmación
                  </label>
                  <input
                    type="password"
                    value={inputPassword}
                    onChange={(e) => {
                      setInputPassword(e.target.value);
                      if (resetError) setResetError('');
                    }}
                    placeholder="Ingrese la clave (Cata2022)"
                    className="w-full sm:max-w-xs bg-zinc-950 border border-zinc-850 px-3.5 py-2.5 rounded-xl text-xs font-mono text-zinc-200 focus:outline-none focus:ring-2 focus:ring-red-500/30"
                  />
                  {resetError && (
                    <p className="text-[11px] text-red-400 font-medium">{resetError}</p>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-1 text-xs">
                  <button
                    onClick={handlePerformReset}
                    disabled={isResetting || !inputPassword}
                    type="button"
                    className={`px-4 py-2.5 rounded-xl text-xs font-extrabold transition-all ${
                      inputPassword === 'Cata2022'
                        ? 'bg-red-600 hover:bg-red-550 text-white shadow-lg shadow-red-500/10 active:scale-95 cursor-pointer'
                        : 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                    }`}
                  >
                    {isResetting ? 'Vaciando Base de Datos...' : 'Sí, Borrar Todo en Cero'}
                  </button>
                  <button
                    onClick={() => {
                      setShowConfirmReset(false);
                      setInputPassword('');
                      setResetError('');
                    }}
                    disabled={isResetting}
                    type="button"
                    className="px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl text-xs font-bold transition active:scale-95 cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            )}

            {isResetDone && (
              <div className="mt-3 p-3 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl text-xs font-medium text-left animate-fade-in">
                ✨ ¡El sistema ha sido restablecido con éxito! La base de datos ha quedado completamente en cero.
              </div>
            )}
          </div>
        )}
      </div>

    </div>
  );
}
