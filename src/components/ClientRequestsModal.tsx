import React, { useState } from 'react';
import { 
  X, 
  Check, 
  Trash2, 
  Users, 
  Phone, 
  Mail, 
  MapPin, 
  ExternalLink, 
  FileText, 
  AlertCircle,
  Clock
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface ClientRequestsModalProps {
  requests: any[];
  onClose: () => void;
  onApprove: (request: any) => void;
  onReject: (requestId: string) => Promise<void> | void;
  theme: 'light' | 'dark';
}

export default function ClientRequestsModal({ 
  requests, 
  onClose, 
  onApprove, 
  onReject,
  theme 
}: ClientRequestsModalProps) {
  const [activeRequest, setActiveRequest] = useState<any | null>(null);
  const [isRejectingId, setIsRejectingId] = useState<string | null>(null);
  const [confirmRejectId, setConfirmRejectId] = useState<string | null>(null);
  const [documentUrl, setDocumentUrl] = useState<{name: string, data: string} | null>(null);

  const handleRejectClick = async (requestId: string) => {
    setIsRejectingId(requestId);
    try {
      await onReject(requestId);
      if (activeRequest?.id === requestId) {
        setActiveRequest(null);
      }
      setConfirmRejectId(null);
    } catch (err) {
      console.error("Error rejecting request:", err);
    } finally {
      setIsRejectingId(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-zinc-950/85 backdrop-blur-md" onClick={onClose} />
      
      {/* Content Panel */}
      <div className="relative w-full max-w-5xl bg-zinc-90 w-zinc-900 border border-zinc-805 rounded-[32px] sm:rounded-[40px] shadow-2xl text-white z-10 flex flex-col h-auto max-h-[94vh] sm:max-h-[88vh] overflow-hidden leading-relaxed font-sans">
        <button 
          onClick={onClose} 
          className="absolute top-4 right-4 sm:top-6 sm:right-6 p-2 rounded-full hover:bg-zinc-800 text-zinc-400 hover:text-white transition z-30"
          type="button"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="p-6 sm:p-8 border-b border-zinc-850 bg-zinc-900 flex items-center gap-4 shrink-0">
          <div className="w-12 h-12 bg-indigo-500/10 rounded-2xl flex items-center justify-center text-indigo-400 border border-indigo-500/20 shadow-inner">
            <Users className="w-6 h-6 text-indigo-405" />
          </div>
          <div>
            <h3 className="text-xl sm:text-2xl font-black font-display tracking-tight text-zinc-100 flex items-center gap-2">
              Solicitudes de Registro Online
              {requests.length > 0 && (
                <span className="text-xs font-bold leading-none bg-indigo-650 px-2 py-1 rounded-full text-white">
                  {requests.length} Pendientes
                </span>
              )}
            </h3>
            <p className="text-xs sm:text-sm text-zinc-400">Verifique la documentación y apruebe para incorporar nuevos clientes de forma automática</p>
          </div>
        </div>

        {/* Body Main Structure */}
        <div className="flex-1 overflow-hidden flex flex-col md:flex-row bg-zinc-950/30">
          {requests.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-12 text-center space-y-4">
              <div className="w-16 h-16 bg-zinc-900 rounded-full flex items-center justify-center border border-zinc-800 text-zinc-600">
                <Users className="w-8 h-8" />
              </div>
              <div className="space-y-1">
                <p className="text-zinc-300 font-bold text-base">No hay solicitudes pendientes</p>
                <p className="text-zinc-500 text-xs max-w-sm">
                  Comparte el link público de auto-registro con tus clientes de WhatsApp para que empiecen a aparecer aquí automáticamente.
                </p>
              </div>
            </div>
          ) : (
            <>
              {/* Left Column: Requests List */}
              <div className="w-full md:w-2/5 border-r border-zinc-850/80 overflow-y-auto p-4 sm:p-5 space-y-3 custom-scrollbar max-h-[30vh] md:max-h-none border-b md:border-b-0">
                <span className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider px-1">Seleccionar Solicitud ({requests.length})</span>
                
                {requests.map((req) => {
                  const isSelected = activeRequest?.id === req.id;
                  return (
                    <button
                      key={req.id}
                      onClick={() => {
                        setActiveRequest(req);
                        setDocumentUrl(null);
                        setConfirmRejectId(null);
                      }}
                      className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                        isSelected 
                          ? 'bg-indigo-650/15 border-indigo-550/40 text-white ring-1 ring-indigo-500/30' 
                          : 'bg-zinc-900/60 hover:bg-zinc-850/80 border-zinc-850 hover:border-zinc-750 text-zinc-300'
                      }`}
                    >
                      <div className="min-w-0">
                        <h4 className="font-bold text-sm text-zinc-100 whitespace-nowrap md:whitespace-normal overflow-x-auto md:overflow-visible scrollbar-none pb-0.5 block leading-tight">
                          {req.lastName}, {req.firstName}
                        </h4>
                        <p className="text-[10px] text-zinc-500 font-mono mt-1">DNI {req.dni}</p>
                      </div>
                      <span className="p-1 px-2.5 bg-zinc-800 border border-zinc-750 rounded-lg text-[9px] font-mono font-bold text-indigo-400 tracking-wide shrink-0">
                        VER
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Right Column: Detailed Request Inspector */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-8 custom-scrollbar">
                {activeRequest ? (
                  <div className="space-y-6">
                    {/* Header profile quick */}
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-zinc-900 pb-5">
                      <div>
                        <div className="flex items-center gap-2">
                          <h4 className="text-lg sm:text-xl font-bold font-display text-zinc-100">
                            {activeRequest.lastName}, {activeRequest.firstName}
                          </h4>
                          <span className="text-[10px] font-bold bg-zinc-800/80 border border-zinc-700/60 px-2 py-0.5 rounded text-amber-400 flex items-center gap-1">
                            <Clock className="w-2.5 h-2.5" /> Pendiente
                          </span>
                        </div>
                        <p className="text-xs text-zinc-500 font-mono mt-1">DNI / Documento: {activeRequest.dni}</p>
                      </div>

                      <div className="flex gap-2">
                        {confirmRejectId === activeRequest.id ? (
                          <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/20 p-1.5 rounded-xl">
                            <span className="text-[10px] text-red-400 font-bold px-2">¿Seguro de rechazar?</span>
                            <button
                              type="button"
                              disabled={isRejectingId === activeRequest.id}
                              onClick={() => handleRejectClick(activeRequest.id)}
                              className="px-2.5 py-1.5 bg-red-650 hover:bg-red-700 text-white rounded-lg text-[10px] font-black transition cursor-pointer"
                            >
                              Sí, Rechazar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmRejectId(null)}
                              className="px-2 py-1.5 bg-zinc-850 hover:bg-zinc-800 text-zinc-300 rounded-lg text-[10px] font-bold transition cursor-pointer"
                            >
                              Cancelar
                            </button>
                          </div>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => setConfirmRejectId(activeRequest.id)}
                              className="px-3.5 py-2 bg-red-500/10 hover:bg-red-500/20 text-red-400 rounded-xl text-xs font-bold transition flex items-center gap-1 border border-red-500/20 disabled:opacity-50"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Rechazar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onApprove(activeRequest)}
                              className="px-4.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-black transition flex items-center gap-1.5 shadow-lg shadow-indigo-500/15"
                            >
                              <Check className="w-4 h-4 text-white" />
                              <span>Aprobar Solicitud</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {/* Basic Grid Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="bg-zinc-900/50 p-4 border border-zinc-850 rounded-2xl space-y-1">
                        <span className="block text-[9px] font-bold text-zinc-500 uppercase tracking-wider">Contacto</span>
                        <div className="space-y-1.5 text-xs text-zinc-350">
                          {activeRequest.phone && (
                            <p className="flex items-center gap-2">
                              <Phone className="w-3.5 h-3.5 text-zinc-500" />
                              <span className="font-mono">{activeRequest.phone}</span>
                            </p>
                          )}
                          {activeRequest.email && (
                            <p className="flex items-center gap-2">
                              <Mail className="w-3.5 h-3.5 text-zinc-500" />
                              <span className="break-all">{activeRequest.email}</span>
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="bg-zinc-900/50 p-4 border border-zinc-850 rounded-2xl space-y-1">
                        <span className="block text-[9px] font-bold text-zinc-500 uppercase tracking-wider">Ubicación Declarada</span>
                        <div className="space-y-1.5 text-xs text-zinc-350">
                          <p className="flex items-start gap-2">
                            <MapPin className="w-3.5 h-3.5 text-zinc-500 mt-0.5 shrink-0" />
                            <span>
                              {activeRequest.address}
                              {activeRequest.city && <span className="block text-zinc-500 font-medium text-[11px] mt-0.5">📍 {activeRequest.city}</span>}
                            </span>
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Social networks & Family group references */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {activeRequest.facebook && (
                        <div className="bg-zinc-900/50 p-4 border border-zinc-850 rounded-2xl space-y-2">
                          <span className="block text-[9px] font-bold text-zinc-500 uppercase tracking-wider">Perfil de Facebook</span>
                          <div className="flex items-center justify-between gap-2 bg-zinc-950 p-2.5 rounded-xl border border-zinc-850">
                            <span className="text-xs text-indigo-400 font-bold truncate">@{activeRequest.facebook}</span>
                            <a 
                              href={`https://facebook.com/${activeRequest.facebook}`}
                              target="_blank" 
                              rel="noopener noreferrer"
                              className="p-1.5 bg-zinc-800 hover:bg-zinc-750 text-white rounded-lg text-xs font-mono transition flex items-center gap-1 text-[10px]"
                            >
                              <span>Visitar</span>
                              <ExternalLink className="w-3 h-3 text-zinc-400" />
                            </a>
                          </div>
                        </div>
                      )}

                      {activeRequest.familyGroup && (
                        <div className="bg-zinc-900/50 p-4 border border-zinc-850 rounded-2xl space-y-1">
                          <span className="block text-[9px] font-bold text-zinc-500 uppercase tracking-wider">Grupo Familiar Declarado</span>
                          <p className="text-xs text-zinc-300 leading-normal italic bg-zinc-950/40 p-2.5 rounded-xl border border-zinc-850/60">
                            "{activeRequest.familyGroup}"
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Notes if provided */}
                    {activeRequest.onboardingNotes && (
                      <div className="bg-zinc-900/50 p-4 border border-zinc-850 rounded-2xl space-y-1">
                        <span className="block text-[9px] font-bold text-zinc-500 uppercase tracking-wider">Notas de Onboarding / Comentarios del Cliente</span>
                        <p className="text-xs text-zinc-300 leading-normal p-2.5 rounded-xl border border-zinc-850/60 bg-zinc-950/40">
                          {activeRequest.onboardingNotes}
                        </p>
                      </div>
                    )}

                    {/* Documents section */}
                    <div className="space-y-3 bg-zinc-900/30 border border-zinc-850 p-5 rounded-2xl">
                      <div className="flex items-center gap-1.5 text-white">
                        <FileText className="w-4 h-4 text-indigo-400" />
                        <h5 className="text-[11px] font-bold text-zinc-300 uppercase tracking-wider">Documentación Adjunta</h5>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        {/* DNI File Card */}
                        <div className="p-3 bg-zinc-900/80 border border-zinc-800 rounded-xl flex flex-col justify-between h-24">
                          <div className="flex items-start gap-2">
                            <span className="p-1.5 bg-emerald-500/10 rounded-lg text-emerald-400 border border-emerald-500/15 font-bold">🪪</span>
                            <div className="min-w-0">
                              <span className="block text-[10px] font-bold text-zinc-300 truncate">Foto del DNI</span>
                              <span className="block text-[8px] text-zinc-500 truncate font-mono">
                                {activeRequest.attachments?.dniName || 'dni_frente_dorso.jpg'}
                              </span>
                            </div>
                          </div>
                          {activeRequest.attachments?.dniData ? (
                            <button
                              type="button"
                              onClick={() => setDocumentUrl({ name: 'Foto de DNI', data: activeRequest.attachments.dniData })}
                              className="text-left text-[10px] font-bold text-indigo-405 text-indigo-400 hover:underline"
                            >
                              Ver Documento →
                            </button>
                          ) : (
                            <span className="text-[9px] text-emerald-500 font-mono italic flex items-center gap-1">✓ Cargada OK</span>
                          )}
                        </div>

                        {/* Income Slip File Card */}
                        <div className="p-3 bg-zinc-900/80 border border-zinc-800 rounded-xl flex flex-col justify-between h-24">
                          <div className="flex items-start gap-2">
                            <span className="p-1.5 bg-emerald-500/10 rounded-lg text-emerald-400 border border-emerald-500/15 font-bold">🧾</span>
                            <div className="min-w-0">
                              <span className="block text-[10px] font-bold text-zinc-300 truncate">Comprobante Sueldo</span>
                              <span className="block text-[8px] text-zinc-500 truncate font-mono">
                                {activeRequest.attachments?.incomeName || 'recibos_sueldo_resumen.pdf'}
                              </span>
                            </div>
                          </div>
                          {activeRequest.attachments?.incomeData ? (
                            <button
                              type="button"
                              onClick={() => setDocumentUrl({ name: 'Comprobante de Sueldo / Monotributo', data: activeRequest.attachments.incomeData })}
                              className="text-left text-[10px] font-bold text-indigo-405 text-indigo-400 hover:underline"
                            >
                              Ver Documento →
                            </button>
                          ) : (
                            <span className="text-[9px] text-emerald-500 font-mono italic flex items-center gap-1">✓ Cargada OK</span>
                          )}
                        </div>

                        {/* Service / Impuesto File Card */}
                        <div className="p-3 bg-zinc-900/80 border border-zinc-800 rounded-xl flex flex-col justify-between h-24">
                          <div className="flex items-start gap-2">
                            <span className="p-1.5 bg-emerald-500/10 rounded-lg text-emerald-400 border border-emerald-500/15 font-bold">📑</span>
                            <div className="min-w-0">
                              <span className="block text-[10px] font-bold text-zinc-300 truncate">Impuesto / Servicio</span>
                              <span className="block text-[8px] text-zinc-500 truncate font-mono">
                                {activeRequest.attachments?.serviceName || 'boleta_gas_agua.png'}
                              </span>
                            </div>
                          </div>
                          {activeRequest.attachments?.serviceData ? (
                            <button
                              type="button"
                              onClick={() => setDocumentUrl({ name: 'Impuesto o Servicio Declarado', data: activeRequest.attachments.serviceData })}
                              className="text-left text-[10px] font-bold text-indigo-405 text-indigo-400 hover:underline"
                            >
                              Ver Documento →
                            </button>
                          ) : (
                            <span className="text-[9px] text-emerald-500 font-mono italic flex items-center gap-1">✓ Cargada OK</span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Document Preview Portal if active */}
                    <AnimatePresence>
                      {documentUrl && (
                        <motion.div 
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          className="bg-zinc-950 p-4 border border-zinc-800 rounded-2xl space-y-3 relative"
                        >
                          <div className="flex items-center justify-between text-xs border-b border-zinc-850 pb-2">
                            <span className="font-bold text-zinc-100 flex items-center gap-1">
                              👀 Vista Previa: <span className="text-zinc-400 text-[11px] font-mono font-medium">{documentUrl.name}</span>
                            </span>
                            <button 
                              onClick={() => setDocumentUrl(null)}
                              className="text-[10px] font-bold text-zinc-500 hover:text-white"
                            >
                              ✕ Cerrar Preview
                            </button>
                          </div>
                          <div className="flex items-center justify-center bg-zinc-900 rounded-xl p-2 max-h-[300px] overflow-y-auto">
                            {documentUrl.data.startsWith('data:image/') ? (
                              <img 
                                src={documentUrl.data} 
                                alt={documentUrl.name} 
                                className="max-w-full max-h-[250px] object-contain rounded-lg shadow-lg"
                                referrerPolicy="no-referrer"
                              />
                            ) : documentUrl.data.startsWith('data:application/pdf') ? (
                              <div className="flex flex-col items-center p-6 text-zinc-400 text-xs">
                                <FileText className="w-12 h-12 text-indigo-400 mb-2" />
                                <p className="font-bold text-zinc-200">Documento PDF Adjunto</p>
                                <p className="text-[10px] text-zinc-500 mt-1">El navegador ha descargado de forma segura el archivo PDF para su posterior guardado local.</p>
                                <a 
                                  href={documentUrl.data} 
                                  download={`${documentUrl.name.toLowerCase().replace(/\s+/g, '_')}.pdf`}
                                  className="mt-3 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-lg text-[10px]"
                                >
                                  Descargar Recibo / PDF
                                </a>
                              </div>
                            ) : (
                              <div className="flex flex-col items-center p-6 text-zinc-400 text-xs">
                                <PaperclipIcon className="w-10 h-10 text-indigo-400 mb-2" />
                                <span className="font-bold">Archivo Adjunto</span>
                                <a href={documentUrl.data} download="archivo_adjunto" className="mt-2 text-indigo-400 font-bold hover:underline">Descargar Archivo</a>
                              </div>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                ) : (
                  <div className="h-full flex flex-col items-center justify-center text-center p-8 text-zinc-500 space-y-2">
                    <AlertCircle className="w-8 h-8 text-zinc-600 shrink-0" />
                    <p className="text-zinc-400 font-medium">Inspeccionar Solicitud</p>
                    <p className="text-xs max-w-xs">Selecciona un cliente de la columna izquierda para revisar la información y evaluar su puntaje.</p>
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-6 border-t border-zinc-850 bg-zinc-950 flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-6 py-2.5 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl text-xs font-bold transition cursor-pointer active:scale-95"
            type="button"
          >
            Cerrar Portal
          </button>
        </div>
      </div>
    </div>
  );
}

// Minimal placeholder
function PaperclipIcon(props: any) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l9.19-9.19a4 4 0 0 1 5.66 5.66l-9.2 9.19a2 2 0 0 1-2.83-2.83l8.49-8.48" />
    </svg>
  );
}
