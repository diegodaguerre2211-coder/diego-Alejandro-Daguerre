import React, { useState, useEffect } from 'react';
import { 
  X, 
  Download, 
  Send, 
  FileText, 
  Info, 
  Check, 
  Copy,
  CheckCircle,
  HelpCircle,
  AlertCircle,
  Edit,
  Printer,
  Smartphone,
  Search,
  Palette
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import { Loan, Client } from '../types';
import { formatCurrency } from '../utils/format';
import { numberToLetters } from '../utils/numberToLetters';

interface PromissoryNoteModalProps {
  loan: Loan;
  client?: Client;
  onClose: () => void;
}

export default function PromissoryNoteModal({ loan, client, onClose }: PromissoryNoteModalProps) {
  // Format dates
  const emissionDate = loan.startDate?.toDate ? loan.startDate.toDate() : new Date();
  const dueDate = loan.dueDate?.toDate ? loan.dueDate.toDate() : new Date();

  const formattedEmissionDate = emissionDate.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const formattedDueDate = dueDate.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  const defaultClientFullName = client 
    ? `${client.lastName}, ${client.firstName}` 
    : loan.clientName;
  const defaultClientDni = client?.dni || loan.clientDni;
  const defaultClientAddress = client?.address || 'No declarada';
  const defaultClientCity = client?.city || 'Neuquén';

  const [activeTab, setActiveTab] = useState<'view' | 'edit' | 'guide'>('view');
  const [includeSignatureGuide, setIncludeSignatureGuide] = useState(true);
  const [copied, setCopied] = useState(false);
  const [phone, setPhone] = useState(client?.phone || '');

  // Editable fields initialized from props values
  const [customEmissionPlace, setCustomEmissionPlace] = useState('Neuquén');
  const [customEmissionDate, setCustomEmissionDate] = useState(formattedEmissionDate);
  const [customDueDate, setCustomDueDate] = useState(formattedDueDate);
  const [customAmountStr, setCustomAmountStr] = useState(String(loan.totalAmountToPay || loan.amount));
  const [customAmountInLetters, setCustomAmountInLetters] = useState(numberToLetters(loan.totalAmountToPay || loan.amount));
  
  // Confirmed Creditor info
  const [creditorName, setCreditorName] = useState('Diego Alejandro Daguerre');
  const [creditorDni, setCreditorDni] = useState('27.741.148');
  const [creditorAddress, setCreditorAddress] = useState('Neuquén');

  // Confirmed Debtor info
  const [debtorName, setDebtorName] = useState(defaultClientFullName);
  const [debtorDni, setDebtorDni] = useState(defaultClientDni);
  const [debtorAddress, setDebtorAddress] = useState(defaultClientAddress);
  const [debtorCity, setDebtorCity] = useState(defaultClientCity);

  // Recalculates letter number words automatically
  const handleAmountChange = (valStr: string) => {
    setCustomAmountStr(valStr);
    const valNum = parseFloat(valStr) || 0;
    if (valNum > 0) {
      setCustomAmountInLetters(numberToLetters(valNum));
    }
  };

  const currentAmount = parseFloat(customAmountStr) || 0;

  const getPromissoryPaymentTermText = (inUppercase: boolean = false) => {
    if (!loan.installments || loan.installments.length <= 1) {
      return `el día ${customDueDate}`;
    }

    const segments = loan.installments.map((inst) => {
      const dateVal = inst.dueDate?.toDate ? inst.dueDate.toDate() : new Date(inst.dueDate as any);
      const formatted = dateVal.toLocaleDateString('es-ES', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
      const currencyStr = `$${formatCurrency(inst.amount)}`;
      return `Cuota ${inst.number} de ${currencyStr} con vto. el ${formatted}`;
    });

    const frequencyWord = loan.paymentFrequency === 'weekly' 
      ? 'semanales' 
      : loan.paymentFrequency === 'biweekly'
        ? 'quincenales'
        : 'mensuales';
    const prefix = `a ser cancelada en ${loan.installmentsCount} cuotas ${frequencyWord} consecutivas de la siguiente manera: `;
    const fullText = prefix + segments.join('; ');
    return inUppercase ? fullText.toUpperCase() : fullText;
  };

  // Construct official Promissory Note Text
  const promissoryNoteText = `PAGARÉ

En ${customEmissionPlace}, a ${customEmissionDate}.

Debo y pagaré sin protesto, conforme a la Ley 5965, a la orden de ${creditorName}, DNI ${creditorDni}, domiciliado en ${creditorAddress}, la suma de $${formatCurrency(currentAmount)} (${customAmountInLetters}) ${getPromissoryPaymentTermText()}.

Cláusula de Mora / Retraso: En caso de mora, atraso o incumplimiento de pago en tiempo y forma de cualquiera de las cuotas o plazos aquí asumidos, se aplicará de pleno derecho un recargo punitorio del 10% (diez por ciento) sobre el saldo total adeudado.

Firma: ______________________
Nombre del deudor: ${debtorName}
DNI: ${debtorDni}
Domicilio: ${debtorAddress}, ${debtorCity}`;

  // WhatsApp legend requested by client:
  const signatureInstructionsText = `

📱 PASO A PASO PARA FIRMAR EL PAGARÉ DESDE TU CELULAR
Seguí estas instrucciones para firmar el documento digitalmente en un minuto:

1. Abrí el PDF: Tocá el archivo del pagaré que te mandé acá en el chat.
2. Elegí la aplicación: Si te pregunta con qué abrirlo, elegí Lector de PDF de Samsung (o el que te aparezca por defecto) y poné "Solo una vez".
3. Buscá el sector de firma: Andá hasta la segunda página, abajo de todo, donde dice "Firma del Deudor". Si querés, podés agrandar la pantalla con los dedos para ver mejor.
4. Activá el lápiz: Arriba a la derecha, vas a ver el ícono de un lápiz con una hoja (o la palabra Editar). Tocalo para que se activen las herramientas.
5. Configurá el trazo: Tocá de nuevo el ícono del lápiz que apareció arriba a la izquierda. Asegurate de que esté seleccionada la primera pluma y elegí el color negro.
6. Firmá: Con tu dedo, hacé tu firma directamente sobre la línea que dice "Firma del Deudor".
7. Guardá el documento: Cuando termines, tocá el botón "Guardar" arriba a la derecha. Te va a llevar a una carpeta de tu teléfono; volvé a tocar "Guardar" abajo y listo.`;

  const whatsappMessage = `Hola ${debtorName}.
Se adjunta el PAGARÉ correspondiente al préstamo de forma digital. Por favor, devuélvalo firmado vía foto y respondiendo a este mensaje con la frase: "Acepto el pagaré y los términos legales".

---------------------------------
Detalles del Préstamo #${loan.id.replace('loan_', '').substring(0, 6).toUpperCase()}:
Capital neto prestado: $${formatCurrency(loan.amount)}
Cuotas: ${loan.installmentsCount} x $${formatCurrency(loan.installments[0]?.amount || (loan.totalAmountToPay / loan.installmentsCount))} (${loan.paymentFrequency === 'weekly' ? 'semanal' : loan.paymentFrequency === 'biweekly' ? 'quincenal' : 'mensual'})
Total a devolver (Pagaré): $${formatCurrency(loan.totalAmountToPay)}
---------------------------------
${includeSignatureGuide ? signatureInstructionsText + '\n---------------------------------' : ''}

Texto del Pagaré:
${promissoryNoteText}`;

  // Copy WhatsApp layout helper
  const handleCopy = () => {
    navigator.clipboard.writeText(whatsappMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const renderAmountBaseSelector = () => {
    const isTotalActive = Math.abs(currentAmount - loan.totalAmountToPay) < 1;
    const isPrincipalActive = Math.abs(currentAmount - loan.amount) < 1;
    
    return (
      <div className="bg-zinc-950 p-4 rounded-2xl border border-zinc-850 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-zinc-400 uppercase tracking-wider">Monto a Certificar en Pagaré:</span>
          {isTotalActive && (
            <span className="text-[10px] text-indigo-400 font-bold bg-indigo-500/10 px-2 py-0.5 rounded-full border border-indigo-500/25">
              Recomendado (Total a Devolver)
            </span>
          )}
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={() => {
              setCustomAmountStr(String(loan.totalAmountToPay));
              setCustomAmountInLetters(numberToLetters(loan.totalAmountToPay));
            }}
            className={`py-2.5 px-4 rounded-xl text-xs font-bold transition flex flex-col items-center justify-center border text-center relative ${
              isTotalActive
                ? 'bg-indigo-600/10 border-indigo-500 text-indigo-400'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-300 hover:bg-zinc-850'
            }`}
          >
            <span className="text-[10px] uppercase font-bold tracking-wider opacity-75">Total a Devolver (Con Intereses)</span>
            <span className="text-sm font-extrabold font-mono mt-1">${formatCurrency(loan.totalAmountToPay)}</span>
          </button>
          
          <button
            type="button"
            onClick={() => {
              setCustomAmountStr(String(loan.amount));
              setCustomAmountInLetters(numberToLetters(loan.amount));
            }}
            className={`py-2.5 px-4 rounded-xl text-xs font-bold transition flex flex-col items-center justify-center border text-center relative ${
              isPrincipalActive
                ? 'bg-indigo-600/10 border-indigo-500 text-indigo-400'
                : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-300 hover:bg-zinc-850'
            }`}
          >
            <span className="text-[10px] uppercase font-bold tracking-wider opacity-75">Capital Otorgado (Neto)</span>
            <span className="text-sm font-extrabold font-mono mt-1">${formatCurrency(loan.amount)}</span>
          </button>
        </div>
      </div>
    );
  };

  // WhatsApp action
  const handleSendWhatsApp = () => {
    let cleanPhone = phone.replace(/\D/g, '');
    if (cleanPhone.length === 10 && !cleanPhone.startsWith('54')) {
      cleanPhone = `549${cleanPhone}`;
    } else if (cleanPhone.length === 11 && cleanPhone.startsWith('15')) {
      cleanPhone = `549${cleanPhone.substring(2)}`;
    }
    const url = `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(whatsappMessage)}`;
    window.open(url, '_blank', 'noreferrer,noopener');
  };

  // Helper to compile the jsPDF document
  const getCompiledPDFDocument = () => {
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    });

    // Outer Border Frame
    doc.setDrawColor(30, 41, 59); // zinc-800
    doc.setLineWidth(0.5);
    doc.rect(10, 10, 190, 277);

    // Document Title Heading
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(24);
    doc.setTextColor(17, 24, 39);
    doc.text('PAGARÉ', 105, 30, { align: 'center' });

    // Underline subtitle accent
    doc.setDrawColor(79, 70, 229); // indigo-600
    doc.setLineWidth(1.5);
    doc.line(85, 33, 125, 33);

    // Body content setup
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(11);
    doc.setTextColor(55, 65, 81);

    // Place and Date of issue
    doc.text(`${customEmissionPlace}, ${customEmissionDate}`, 15, 45);

    // Document Text Clause formatted with line wrapping
    const textClause = `En ${customEmissionPlace}, a la fecha arriba mencionada, debo y pagaré sin protesto, conforme al Decreto Ley 5965, a la orden de ${creditorName}, DNI ${creditorDni}, domiciliado en ${creditorAddress}, la suma total de $${formatCurrency(currentAmount)} ARS (${customAmountInLetters.toUpperCase()}) ${getPromissoryPaymentTermText()}.

Cláusula de Mora / Retraso: En caso de mora, atraso o incumplimiento de pago en tiempo y forma de cualquiera de las cuotas o plazos aquí asumidos, se aplicará de pleno derecho un recargo punitorio del 10% (diez por ciento) sobre el saldo total adeudado.`;
    
    // Auto wrapped text block (170mm max margin)
    const splitClause = doc.splitTextToSize(textClause, 175);
    doc.text(splitClause, 15, 55);

    // Dynamic Y position calculation based on text Clause length, starting from 55mm
    const clauseHeight = splitClause.length * 5.2;
    let currentY = Math.max(105, Math.ceil(55 + clauseHeight + 10));

    // Table divider line
    doc.setDrawColor(209, 213, 219);
    doc.setLineWidth(0.2);
    doc.line(15, currentY, 195, currentY);
    currentY += 10;

    // Schedule of Installments (Cronograma de Cuotas)
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(13);
    doc.setTextColor(17, 24, 39);
    doc.text('CRONOGRAMA DE CUOTAS AMORTIZABLES', 15, currentY);
    currentY += 8;

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(107, 114, 128);
    doc.text('Es responsabilidad del firmante abonar cada cuota en la fecha de vencimiento especificada más abajo.', 15, currentY);
    currentY += 10;

    // Installment Table Headers
    doc.setFillColor(243, 244, 246);
    doc.rect(15, currentY, 180, 8, 'F');
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(31, 41, 55);
    doc.text('Nro. Cuota', 20, currentY + 5);
    doc.text('Fecha de Vencimiento', 60, currentY + 5);
    doc.text('Monto de la Cuota', 140, currentY + 5);
    currentY += 8;

    // Record list
    loan.installments.forEach((inst, idx) => {
      const instDueDate = inst.dueDate.toDate().toLocaleDateString('es-ES', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });

      // Background alternating colors
      if (idx % 2 === 1) {
        doc.setFillColor(249, 250, 251);
        doc.rect(15, currentY, 180, 8, 'F');
      }

      doc.setFont('Helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(55, 65, 81);
      doc.text(`Cuota ${inst.number} / ${loan.installmentsCount}`, 20, currentY + 5);
      doc.text(instDueDate, 60, currentY + 5);
      doc.setFont('Helvetica', 'bold');
      doc.text(`$${formatCurrency(inst.amount)}`, 140, currentY + 5);
      currentY += 8;
    });

    // Ensure there is enough space (e.g. 75mm needed for debtor card + signatures + footer)
    let isSecondPage = false;
    if (currentY > 175) {
      doc.addPage();
      isSecondPage = true;
      // Outer Border Frame
      doc.setDrawColor(30, 41, 59); // zinc-800
      doc.setLineWidth(0.5);
      doc.rect(10, 10, 190, 277);
      currentY = 20;
    } else {
      currentY += 15;
    }

    // Debtor information card box
    doc.setFillColor(249, 250, 251);
    doc.setDrawColor(229, 231, 235);
    doc.rect(15, currentY, 180, 32, 'DF');

    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(31, 41, 55);
    doc.text('DATOS COMPLETO DEL DEUDOR', 20, currentY + 6);

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(9);
    doc.text(`Nombre completo: ${debtorName}`, 20, currentY + 12);
    doc.text(`Documento Nacional de Identidad (DNI): ${debtorDni}`, 20, currentY + 18);
    doc.text(`Domicilio legal: ${debtorAddress}, ${debtorCity}`, 20, currentY + 24);

    // Signatures layout block at bottom
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(10);
    doc.setTextColor(75, 85, 99);
    
    // Position signature lines dynamically if on page 2, or fixed at bottom if on page 1
    const signatureY = isSecondPage ? currentY + 50 : 240;
    const disclaimerY = isSecondPage ? currentY + 80 : 270;
    
    doc.text('__________________________________', 110, signatureY);
    doc.setFont('Helvetica', 'bold');
    doc.setTextColor(31, 41, 55);
    doc.text('Firma del Deudor', 110, signatureY + 5);
    
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(156, 163, 175);
    doc.text(`Aclaración: ${debtorName} - DNI: ${debtorDni}`, 110, signatureY + 10);

    // Disclaimer foot
    doc.text('Documento firmado en carácter de Pagaré Digital bajo compromiso legal.', 15, disclaimerY);

    return doc;
  };

  // PDF Download Trigger
  const handleDownloadPDF = () => {
    const doc = getCompiledPDFDocument();
    const safeName = debtorName.replace(/[^a-zA-Z0-9]/g, '_');
    doc.save(`Pagare_${safeName}_Prestamo_${loan.id.substring(5, 11).toUpperCase()}.pdf`);
  };

  // PDF Print Trigger using elegant invisible iframe
  const handlePrintPDF = () => {
    const doc = getCompiledPDFDocument();
    doc.autoPrint();
    const blobUrl = doc.output('bloburl').toString();
    
    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    iframe.src = blobUrl;
    document.body.appendChild(iframe);
    
    iframe.onload = () => {
      setTimeout(() => {
        iframe.contentWindow?.focus();
        iframe.contentWindow?.print();
        // Clean up memory
        setTimeout(() => {
          document.body.removeChild(iframe);
        }, 5000);
      }, 500);
    };
  };

  const handleReset = () => {
    setCustomEmissionPlace('Neuquén');
    setCustomEmissionDate(formattedEmissionDate);
    setCustomDueDate(formattedDueDate);
    setCustomAmountStr(String(loan.totalAmountToPay));
    setCustomAmountInLetters(numberToLetters(loan.totalAmountToPay));
    setCreditorName('Diego Alejandro Daguerre');
    setCreditorDni('27.741.148');
    setCreditorAddress('Neuquén');
    setDebtorName(defaultClientFullName);
    setDebtorDni(defaultClientDni);
    setDebtorAddress(defaultClientAddress);
    setDebtorCity(defaultClientCity);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-1.5 sm:p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-zinc-950/80 backdrop-blur-sm" onClick={onClose} />

      {/* Box layout */}
      <div className="relative w-full max-w-2xl bg-zinc-900 border border-zinc-800 rounded-2xl sm:rounded-3xl shadow-2xl flex flex-col text-white z-10 overflow-hidden animate-fade-in h-auto max-h-[96vh] sm:max-h-[92vh] mx-1">
        
        {/* Header */}
        <div className="p-4 sm:p-6 border-b border-zinc-850 bg-zinc-900/95 flex items-center justify-between">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400 shrink-0">
              <FileText className="w-4.5 h-4.5 sm:w-5 sm:h-5" />
            </div>
            <div>
              <h3 className="font-bold text-sm sm:text-lg text-zinc-100 font-display">PAGARÉ & CONVENIO DIGITAL</h3>
              <p className="text-[10px] sm:text-xs text-zinc-500 font-medium">Visualice y edite toda la información del deudor o acreedor</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-1.5 px-3 bg-zinc-800/80 hover:bg-zinc-800 rounded-lg text-zinc-400 hover:text-white transition text-[11px] sm:text-xs shrink-0"
          >
            Cerrar
          </button>
        </div>

        {/* Dynamic Navigation Tabs */}
        <div className="flex border-b border-zinc-850 bg-zinc-950 font-display text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('view')}
            className={`flex-1 py-3 text-center font-bold tracking-wider uppercase border-b-2 transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'view'
                ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5'
                : 'border-transparent text-zinc-500 hover:text-zinc-350 hover:bg-zinc-900/40'
            }`}
          >
            <FileText className="w-3.5 h-3.5 shrink-0 text-indigo-400" />
            <span>Vista Previa, PDF & WA</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('edit')}
            className={`flex-1 py-3 text-center font-bold tracking-wider uppercase border-b-2 transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'edit'
                ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5'
                : 'border-transparent text-zinc-500 hover:text-zinc-350 hover:bg-zinc-900/40'
            }`}
          >
            <Edit className="w-3.5 h-3.5 shrink-0 text-amber-400" />
            <span>Editar Formulario</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('guide')}
            className={`flex-1 py-3 text-center font-bold tracking-wider uppercase border-b-2 transition-all flex items-center justify-center gap-1.5 ${
              activeTab === 'guide'
                ? 'border-indigo-500 text-indigo-400 bg-indigo-500/5'
                : 'border-transparent text-zinc-500 hover:text-zinc-350 hover:bg-zinc-900/40'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
            <span>¿Cómo Firmar? (Guía)</span>
          </button>
        </div>

        {/* Scrollable content box */}
        <div className="p-3.5 sm:p-6 space-y-3.5 sm:space-y-5 overflow-y-auto custom-scrollbar flex-1">
          {activeTab === 'view' && (
            <>
              {/* Quick Notice */}
              <div className="p-3 sm:p-4 bg-orange-600/10 border border-orange-500/20 text-orange-300 rounded-2xl flex items-start gap-2.5 sm:gap-3 text-xs leading-normal">
                <Info className="w-4 h-4 sm:w-5 sm:h-5 shrink-0 mt-0.5 text-orange-400" />
                <div>
                  <p className="font-bold text-zinc-200">Emisión del Pagaré</p>
                  <p className="mt-0.5 text-zinc-300">Se ha generado un pagaré legal indexado a favor de <b>{creditorName} ({creditorDni})</b>. Puede descargar el documento formal en PDF o enviarlo automáticamente por WhatsApp.</p>
                </div>
              </div>

              {/* Base Amount Selector */}
              {renderAmountBaseSelector()}

              {/* Visual Canvas Paper Preview of the Pagare */}
              <div className="border border-zinc-850 bg-zinc-950/80 p-4 sm:p-6 rounded-2xl space-y-3 sm:space-y-4 font-sans text-[11px] sm:text-sm text-zinc-300 relative shadow-inner select-all">
                <div className="absolute top-4 right-4 text-[10px] text-zinc-500 font-bold tracking-widest bg-zinc-900/50 px-2.5 py-1 rounded-md border border-zinc-800">
                  VISTA PREVIA DE TEXTO
                </div>
                <div className="text-center font-bold text-base tracking-widest border-b border-zinc-850 pb-2 text-zinc-100 font-display">
                  PAGARÉ
                </div>
                <p className="text-right text-zinc-400 font-medium text-xs">
                  {customEmissionPlace}, {customEmissionDate}
                </p>
                 <p className="leading-relaxed whitespace-pre-line text-zinc-200">
                  Debo y pagaré sin protesto, conforme a la Ley 5965, a la orden de <b>{creditorName}, DNI {creditorDni}</b>, domiciliado en {creditorAddress}, la suma de <span className="text-amber-400 font-extrabold font-mono">${formatCurrency(currentAmount)}</span> ARS (<i>{customAmountInLetters}</i>) {getPromissoryPaymentTermText(false)}.
                </p>
                <p className="leading-relaxed text-zinc-400 text-xs italic bg-zinc-900/40 p-2.5 rounded-xl border border-zinc-800/45 mt-2">
                  <span className="font-bold text-orange-400/90 not-italic">Cláusula de Mora / Retraso:</span> En caso de mora, atraso o incumplimiento de pago en tiempo y forma de cualquiera de las cuotas, se aplicará de pleno derecho un costo de demora adicional del 10% (diez por ciento) sobre el total de la obligación asumida.
                </p>
                
                <div className="pt-4 border-t border-zinc-850/60 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-zinc-500 uppercase font-bold text-[9px] block">Deudor</span>
                    <span className="font-bold text-zinc-200">{debtorName}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 uppercase font-bold text-[9px] block">DNI</span>
                    <span className="font-mono text-zinc-200">{debtorDni}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-zinc-500 uppercase font-bold text-[9px] block">Domicilio</span>
                    <span className="text-zinc-200">{debtorAddress}, {debtorCity}</span>
                  </div>
                </div>

                <div className="pt-4 flex justify-between items-center text-xs">
                  <span className="text-zinc-500">Condición: Cuota digital diferida</span>
                  <span className="font-semibold text-zinc-400">Firma: ________________________</span>
                </div>
              </div>

              {/* Contact and legend area */}
              <div className="space-y-3 sm:space-y-4 p-4 sm:p-5 bg-zinc-950/40 border border-zinc-850 rounded-2xl">
                <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 items-end">
                  <div className="flex-1 w-full">
                    <label className="block text-[10px] sm:text-xs font-bold text-zinc-400 uppercase tracking-widest mb-1.5">
                      Celular / WhatsApp del Cliente
                    </label>
                    <input 
                      type="text" 
                      value={phone} 
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="Ej: 5491165432109"
                      className="w-full bg-zinc-900 border border-zinc-805 text-xs sm:text-sm py-2 sm:py-2.5 px-3 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/30 text-zinc-200 font-mono"
                    />
                  </div>

                  <button 
                    type="button" 
                    onClick={handleCopy}
                    className="w-full sm:w-auto px-4 py-2.5 bg-zinc-800 hover:bg-zinc-750 text-zinc-300 rounded-xl text-xs font-bold transition flex items-center justify-center gap-2 border border-zinc-750"
                  >
                    {copied ? (
                      <>
                        <Check className="w-4 h-4 text-emerald-400" />
                        <span>¡Copiado!</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4 text-indigo-400" />
                        <span>Copiar leyenda de WhatsApp</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="p-3 bg-indigo-950/20 border border-indigo-500/10 rounded-xl text-[11px] text-indigo-300 leading-relaxed">
                  <b className="text-zinc-200 block mb-0.5">Leyenda adjunta que se enviará:</b>
                  "Se adjunta el PAGARÉ correspondiente al préstamo de forma digital. Por favor, devuélvalo firmado vía foto y respondiendo a este mensaje con la frase: 'Acepto el pagaré y los términos legales'."
                </div>
              </div>
            </>
          )}

          {activeTab === 'edit' && (
            <div className="space-y-6 animate-fade-in text-zinc-300">
              <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                <h4 className="text-sm font-bold tracking-wide uppercase text-amber-400">Campos Editables del Pagaré</h4>
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-3 py-1 bg-zinc-800 hover:bg-zinc-750 text-zinc-300 hover:text-white rounded-lg text-xs font-medium transition"
                >
                  Restaurar Originales
                </button>
              </div>

              {/* SECCIÓN 1: DATOS CLAVE DEL PAGARE & MONTOS */}
              <div className="space-y-4">
                <h5 className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">1. Montos y Fechas de Cobro</h5>
                
                {renderAmountBaseSelector()}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-400 uppercase mb-1">Monto de Pagaré Personalizado ($)</label>
                    <input
                      type="number"
                      value={customAmountStr}
                      onChange={(e) => handleAmountChange(e.target.value)}
                      className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-200 focus:ring-1 focus:ring-indigo-500/50 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-400 uppercase mb-1">Monto en Letras</label>
                    <input
                      type="text"
                      value={customAmountInLetters}
                      onChange={(e) => setCustomAmountInLetters(e.target.value)}
                      className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-200 focus:ring-1 focus:ring-indigo-500/50 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-400 uppercase mb-1">Lugar de Emisión</label>
                    <input
                      type="text"
                      value={customEmissionPlace}
                      onChange={(e) => setCustomEmissionPlace(e.target.value)}
                      className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-200 focus:ring-1 focus:ring-indigo-500/50 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-400 uppercase mb-1">Fecha de Emisión</label>
                    <input
                      type="text"
                      value={customEmissionDate}
                      onChange={(e) => setCustomEmissionDate(e.target.value)}
                      className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-200 focus:ring-1 focus:ring-indigo-500/50 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-zinc-400 uppercase mb-1">Fecha de Vencimiento de Pago</label>
                    <input
                      type="text"
                      value={customDueDate}
                      onChange={(e) => setCustomDueDate(e.target.value)}
                      className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-200 focus:ring-1 focus:ring-indigo-500/50 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* SECCIÓN 2: DATOS DEL ACREEDOR */}
              <div className="space-y-4 pt-2 border-t border-zinc-800">
                <h5 className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">2. Beneficiario / Acreedor</h5>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-400 uppercase mb-1">Nombre Completo Beneficiario</label>
                    <input
                      type="text"
                      value={creditorName}
                      onChange={(e) => setCreditorName(e.target.value)}
                      className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-200 focus:ring-1 focus:ring-indigo-500/50 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-400 uppercase mb-1">DNI Beneficiario</label>
                    <input
                      type="text"
                      value={creditorDni}
                      onChange={(e) => setCreditorDni(e.target.value)}
                      className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-200 focus:ring-1 focus:ring-indigo-500/50 focus:outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] font-bold text-zinc-400 uppercase mb-1">Domicilio Legal Beneficiario</label>
                    <input
                      type="text"
                      value={creditorAddress}
                      onChange={(e) => setCreditorAddress(e.target.value)}
                      className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-200 focus:ring-1 focus:ring-indigo-500/50 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* SECCIÓN 3: DATOS DEL CLIENTE / DEUDOR */}
              <div className="space-y-4 pt-2 border-t border-zinc-800">
                <h5 className="text-[11px] font-bold uppercase tracking-widest text-zinc-500">3. Deudor / Firmante</h5>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-400 uppercase mb-1">Nombre Completo Deudor</label>
                    <input
                      type="text"
                      value={debtorName}
                      onChange={(e) => setDebtorName(e.target.value)}
                      className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-200 focus:ring-1 focus:ring-indigo-500/50 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-400 uppercase mb-1">DNI Deudor</label>
                    <input
                      type="text"
                      value={debtorDni}
                      onChange={(e) => setDebtorDni(e.target.value)}
                      className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-200 focus:ring-1 focus:ring-indigo-500/50 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-400 uppercase mb-1">Domicilio Legal</label>
                    <input
                      type="text"
                      value={debtorAddress}
                      onChange={(e) => setDebtorAddress(e.target.value)}
                      className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-200 focus:ring-1 focus:ring-indigo-500/50 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-zinc-400 uppercase mb-1">Ciudad / Localidad</label>
                    <input
                      type="text"
                      value={debtorCity}
                      onChange={(e) => setDebtorCity(e.target.value)}
                      className="w-full bg-zinc-950/80 border border-zinc-800 rounded-xl px-3 py-2 text-sm text-zinc-200 focus:ring-1 focus:ring-indigo-500/50 focus:outline-none"
                    />
                  </div>
                </div>
              </div>

              <div className="p-4 bg-emerald-600/10 border border-emerald-500/20 text-emerald-300 rounded-xl text-xs flex items-center gap-2">
                <CheckCircle className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>La información editada se mantendrá lista para generar la vista previa, el PDF y el envío por WhatsApp.</span>
              </div>
            </div>
          )}

          {activeTab === 'guide' && (
            <div className="space-y-4 animate-fade-in text-zinc-300">
              <div className="text-center py-4 bg-zinc-950/65 p-4 rounded-2xl border border-zinc-850/60">
                <h4 className="text-xs sm:text-sm font-black tracking-wider text-transparent bg-clip-text bg-gradient-to-r from-teal-400 to-indigo-400 uppercase font-display flex items-center justify-center gap-1.5">
                  <Smartphone className="w-4 h-4 text-teal-400" />
                  GUÍA RÁPIDA: CÓMO FIRMAR TU PAGARÉ EN EL CELULAR
                </h4>
                <p className="text-[10px] sm:text-xs text-zinc-500 mt-1 font-medium">
                  Sigue estos simples pasos para firmar el PDF directamente desde tu celular sin necesidad de imprimir.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Step 1 */}
                <div className="bg-zinc-950 p-3 sm:p-4 rounded-xl border border-zinc-850/70 hover:border-zinc-800 transition flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 font-extrabold text-xs shrink-0 font-mono">
                    1
                  </div>
                  <div>
                    <h5 className="font-bold text-xs text-zinc-100 uppercase tracking-wider flex items-center gap-1">
                      1. Abrí el PDF
                    </h5>
                    <p className="text-[11px] text-zinc-400 mt-1 leading-normal">
                      Tocá el archivo del pagaré que te mandé acá en el chat de <span className="text-emerald-400 font-semibold">WhatsApp</span>.
                    </p>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="bg-zinc-950 p-3 sm:p-4 rounded-xl border border-zinc-850/70 hover:border-zinc-800 transition flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 font-extrabold text-xs shrink-0 font-mono">
                    2
                  </div>
                  <div>
                    <h5 className="font-bold text-xs text-zinc-100 uppercase tracking-wider flex items-center gap-1">
                      2. Elegí la aplicación
                    </h5>
                    <p className="text-[11px] text-zinc-400 mt-1 leading-normal">
                      Si te pregunta con qué abrirlo, elegí <span className="text-zinc-200 font-semibold">Lector de PDF de Samsung</span> (o el que te aparezca por defecto) y poné <span className="text-zinc-200 font-semibold">"Solo una vez"</span>.
                    </p>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="bg-zinc-950 p-3 sm:p-4 rounded-xl border border-zinc-850/70 hover:border-zinc-800 transition flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 font-extrabold text-xs shrink-0 font-mono">
                    3
                  </div>
                  <div>
                    <h5 className="font-bold text-xs text-zinc-100 uppercase tracking-wider flex items-center gap-1">
                      3. Buscá el sector de firma
                    </h5>
                    <p className="text-[11px] text-zinc-400 mt-1 leading-normal">
                      Andá hasta la segunda página, abajo de todo, donde dice <span className="text-zinc-200 font-semibold">"Firma del Deudor"</span>. Podés agrandar la pantalla con los dedos para ver mejor.
                    </p>
                  </div>
                </div>

                {/* Step 4 */}
                <div className="bg-zinc-950 p-3 sm:p-4 rounded-xl border border-zinc-850/70 hover:border-zinc-800 transition flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 font-extrabold text-xs shrink-0 font-mono">
                    4
                  </div>
                  <div>
                    <h5 className="font-bold text-xs text-zinc-100 uppercase tracking-wider flex items-center gap-1">
                      4. Activá el lápiz
                    </h5>
                    <p className="text-[11px] text-zinc-400 mt-1 leading-normal">
                      Arriba a la derecha, vas a ver el ícono de un <span className="text-teal-400 font-semibold">lápiz con una hoja</span> (o la palabra <i>Editar</i>). Tocalo para que se activen las herramientas.
                    </p>
                  </div>
                </div>

                {/* Step 5 */}
                <div className="bg-zinc-950 p-3 sm:p-4 rounded-xl border border-zinc-850/70 hover:border-zinc-800 transition flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 font-extrabold text-xs shrink-0 font-mono">
                    5
                  </div>
                  <div>
                    <h5 className="font-bold text-xs text-zinc-100 uppercase tracking-wider flex items-center gap-1">
                      5. Configurá el trazo
                    </h5>
                    <p className="text-[11px] text-zinc-400 mt-1 leading-normal">
                      Tocá de nuevo el ícono del lápiz arriba a la izquierda. Asegurate de que esté seleccionada la <span className="text-teal-400 font-semibold">primera pluma</span> y elegí el <span className="text-zinc-200 font-semibold">color negro</span>.
                    </p>
                  </div>
                </div>

                {/* Step 6 */}
                <div className="bg-zinc-950 p-3 sm:p-4 rounded-xl border border-zinc-850/70 hover:border-zinc-800 transition flex gap-3">
                  <div className="w-8 h-8 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 font-extrabold text-xs shrink-0 font-mono">
                    6
                  </div>
                  <div>
                    <h5 className="font-bold text-xs text-zinc-100 uppercase tracking-wider flex items-center gap-1">
                      6. Firmá
                    </h5>
                    <p className="text-[11px] text-zinc-400 mt-1 leading-normal">
                      Con tu dedo, hacé tu firma directamente sobre la línea que dice <span className="text-emerald-400 font-bold">"Firma del Deudor"</span>.
                    </p>
                  </div>
                </div>

                {/* Step 7 */}
                <div className="bg-zinc-950 p-3 sm:p-4 rounded-xl border border-zinc-850/70 hover:border-zinc-800 transition flex gap-3 sm:col-span-2 sm:max-w-md sm:mx-auto w-full">
                  <div className="w-8 h-8 rounded-lg bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 font-extrabold text-xs shrink-0 font-mono">
                    7
                  </div>
                  <div>
                    <h5 className="font-bold text-xs text-zinc-100 uppercase tracking-wider flex items-center gap-1">
                      7. Guardá el documento
                    </h5>
                    <p className="text-[11px] text-zinc-400 mt-1 leading-normal">
                      Cuando termines, tocá el botón <span className="text-emerald-400 font-bold">"Guardar"</span> arriba a la derecha. Te va a llevar a una carpeta de tu teléfono; volvé a tocar <span className="text-emerald-400 font-bold">"Guardar"</span> abajo y listo.
                    </p>
                  </div>
                </div>
              </div>

              {/* PDF Signature instructions settings section */}
              <div className="p-4 bg-indigo-950/30 border border-indigo-500/10 rounded-2xl text-xs space-y-3 mt-2">
                <div className="flex gap-2.5">
                  <Info className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold text-zinc-200 block">¿Cómo compartir esta guía con el deudor?</span>
                    <p className="text-zinc-400 mt-0.5 leading-normal">
                      Activa la opción de abajo para incluir automáticamente estas instrucciones paso a paso directamente al copiar o enviar el mensaje del pagaré por WhatsApp.
                    </p>
                  </div>
                </div>
                <div className="flex items-center justify-between p-2.5 bg-zinc-950 rounded-xl border border-zinc-850/85">
                  <label className="flex items-center gap-2.5 cursor-pointer text-zinc-300 hover:text-white select-none">
                    <input
                      type="checkbox"
                      checked={includeSignatureGuide}
                      onChange={(e) => setIncludeSignatureGuide(e.target.checked)}
                      className="w-4 h-4 rounded Accent-indigo-600 bg-zinc-800 border-zinc-700 text-indigo-500 focus:ring-0 focus:ring-offset-0 cursor-pointer"
                    />
                    <span className="font-medium text-xs">Incluir guía de firma en mensaje</span>
                  </label>
                  <span className={`text-[10px] uppercase font-black px-2.5 py-0.5 rounded-full ${includeSignatureGuide ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-zinc-800 text-zinc-500'}`}>
                    {includeSignatureGuide ? 'Activado' : 'Desactivado'}
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-3.5 sm:p-5 border-t border-zinc-850 bg-zinc-950 flex flex-col sm:flex-row gap-3 justify-between shrink-0">
          <button 
            type="button"
            onClick={onClose}
            className="w-full sm:w-auto px-3.5 py-2 sm:px-4 sm:py-2.5 bg-zinc-850 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl text-[11px] sm:text-xs font-bold transition order-2 sm:order-1 active:scale-95"
          >
            Listo, cerrar ventana
          </button>

          <div className="grid grid-cols-1 xs:grid-cols-3 sm:flex sm:flex-row gap-1.5 sm:gap-2 order-1 sm:order-2 w-full sm:w-auto">
            {/* Download PDF button */}
            <button 
              type="button"
              onClick={handleDownloadPDF}
              className="w-full sm:w-auto px-2.5 py-2 sm:px-4 sm:py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[11px] sm:text-xs font-extrabold transition flex items-center justify-center gap-1.5 sm:gap-2 shadow-lg shadow-indigo-500/10 active:scale-95"
            >
              <Download className="w-3.5 h-3.5 text-indigo-200 shrink-0" />
              <span>Descargar PDF</span>
            </button>

            {/* Print PDF button */}
            <button 
              type="button"
              onClick={handlePrintPDF}
              className="w-full sm:w-auto px-2.5 py-2 sm:px-4 sm:py-2.5 bg-zinc-800 hover:bg-zinc-750 text-zinc-100 hover:text-white rounded-xl text-[11px] sm:text-xs font-extrabold transition flex items-center justify-center gap-1.5 sm:gap-2 border border-zinc-700 shadow-lg shadow-zinc-950/20 active:scale-95"
            >
              <Printer className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
              <span>Imprimir</span>
            </button>

            {/* WA button */}
            <button 
              type="button"
              onClick={handleSendWhatsApp}
              disabled={phone.trim().length === 0}
              className={`w-full sm:w-auto px-2.5 py-2 sm:px-4 sm:py-2.5 rounded-xl text-[11px] sm:text-xs font-extrabold transition flex items-center justify-center gap-1.5 sm:gap-2 active:scale-95 ${
                phone.trim().length > 0 
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-500/10' 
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
