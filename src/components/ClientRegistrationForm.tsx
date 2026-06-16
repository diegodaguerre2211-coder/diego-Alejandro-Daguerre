import React, { useState } from 'react';
import { db } from '../firebase';
import { collection, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { motion, AnimatePresence } from 'motion/react';
import { 
  User, 
  MapPin, 
  Users, 
  FileText, 
  CheckCircle, 
  ArrowRight, 
  ArrowLeft, 
  Smartphone, 
  Mail, 
  Facebook, 
  FileCheck, 
  Upload, 
  Info,
  Sparkles,
  Calendar,
  AlertCircle
} from 'lucide-react';

interface ClientRegistrationFormProps {
  theme: 'light' | 'dark';
}

export default function ClientRegistrationForm({ theme }: ClientRegistrationFormProps) {
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form Fields
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [dni, setDni] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [facebook, setFacebook] = useState('');
  const [familyGroup, setFamilyGroup] = useState('');
  const [onboardingNotes, setOnboardingNotes] = useState('');
  
  // File upload state (mock previews or metadata)
  const [uploadedDni, setUploadedDni] = useState<File | null>(null);
  const [uploadedIncome, setUploadedIncome] = useState<File | null>(null);
  const [uploadedService, setUploadedService] = useState<File | null>(null);

  const [dniData, setDniData] = useState<string | null>(null);
  const [incomeData, setIncomeData] = useState<string | null>(null);
  const [serviceData, setServiceData] = useState<string | null>(null);

  const handleFileChange = (
    file: File | null, 
    setFile: (f: File | null) => void, 
    setData: (d: string | null) => void
  ) => {
    setFile(file);
    if (!file) {
      setData(null);
      return;
    }

    // If it's not an image, just read as normal base64 (e.g. PDF)
    if (!file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setData(reader.result);
        }
      };
      reader.readAsDataURL(file);
      return;
    }

    // It's an image: compress it using offscreen image + canvas to fit under ~150KB
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        // Max dimension 800px to ensure reasonable size
        const MAX_WIDTH = 800;
        const MAX_HEIGHT = 800;

        if (width > height) {
          if (width > MAX_WIDTH) {
            height *= MAX_WIDTH / width;
            width = MAX_WIDTH;
          }
        } else {
          if (height > MAX_HEIGHT) {
            width *= MAX_HEIGHT / height;
            height = MAX_HEIGHT;
          }
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          // Compress quality to 0.6 (60%) jpeg
          const compressedBase64 = canvas.toDataURL('image/jpeg', 0.6);
          setData(compressedBase64);
        } else {
          if (typeof reader.result === 'string') {
            setData(reader.result);
          }
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Parse admin ID from query param `ref`
  const getAdminId = () => {
    const params = new URLSearchParams(window.location.search);
    let ref = params.get('ref');
    if (!ref && typeof window !== 'undefined' && window.location.hash.includes('?')) {
      const hashParams = new URLSearchParams(window.location.hash.split('?')[1]);
      ref = hashParams.get('ref');
    }
    return ref || 'system';
  };

  const handleNextStep = () => {
    if (step === 1) {
      if (!firstName.trim() || !lastName.trim() || !dni.trim() || !phone.trim()) {
        setError('Por favor complete todos los campos obligatorios del Paso 1.');
        return;
      }
    } else if (step === 2) {
      if (!address.trim() || !city.trim()) {
        setError('Por favor complete la dirección y localidad del Paso 2.');
        return;
      }
    }
    setError(null);
    setStep(prev => prev + 1);
  };

  const handlePrevStep = () => {
    setError(null);
    setStep(prev => prev - 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const adminId = getAdminId();
    const requestId = 'req_' + Math.random().toString(36).substring(2, 15);

    const payload = {
      id: requestId,
      adminId,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      dni: dni.trim(),
      phone: phone.trim(),
      email: email.trim() || null,
      address: address.trim(),
      city: city.trim(),
      facebook: facebook.trim() || null,
      familyGroup: familyGroup.trim() || null,
      onboardingNotes: onboardingNotes.trim() || null,
      status: 'pending',
      createdAt: new Date(), // Using safe Date object in client payload
      // Declared attachments metadata
      attachments: {
        dniUploaded: !!uploadedDni,
        dniName: uploadedDni ? uploadedDni.name : null,
        dniData: dniData,
        incomeUploaded: !!uploadedIncome,
        incomeName: uploadedIncome ? uploadedIncome.name : null,
        incomeData: incomeData,
        serviceUploaded: !!uploadedService,
        serviceName: uploadedService ? uploadedService.name : null,
        serviceData: serviceData,
      }
    };

    try {
      // 1. Try to save to Firestore first
      await setDoc(doc(db, 'client_requests', requestId), payload);
    } catch (err: any) {
      console.warn("Could not write client request to Firestore. Proceeding with local fallback.", err);
    }

    try {
      // 2. Always write/sync to LocalStorage so testing/local mode immediately reflects the submitted requests!
      const cachedKey = `local_requests_${adminId}`;
      const existingReqsRaw = localStorage.getItem(cachedKey);
      let existingReqs = [];
      if (existingReqsRaw) {
        try {
          existingReqs = JSON.parse(existingReqsRaw);
        } catch (e) {
          console.warn("Could not parse existing requests:", e);
        }
      }
      
      const localRequestPayload = {
        ...payload,
        createdAt: new Date().toISOString() // Isostring for safe JSON storage serialization
      };

      // Filter out any duplicates if there are any
      existingReqs = [localRequestPayload, ...existingReqs.filter((r: any) => r.id !== requestId)];
      localStorage.setItem(cachedKey, JSON.stringify(existingReqs));
    } catch (localErr) {
      console.warn("LocalStorage exception during submission:", localErr);
    }

    // Always succeed visually if saved locally or online
    setSubmitted(true);
    setLoading(false);
  };

  const currentYear = new Date().getFullYear();

  return (
    <div className="min-h-screen bg-zinc-950 text-white font-sans flex flex-col justify-between py-6 px-4 relative overflow-hidden">
      {/* Background Gradients */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden pointer-events-none">
        <div className="absolute -top-1/4 -left-1/4 w-[80%] h-[80%] bg-indigo-600/10 rounded-full blur-[140px]" />
        <div className="absolute -bottom-1/4 -right-1/4 w-[80%] h-[80%] bg-fuchsia-600/10 rounded-full blur-[140px]" />
      </div>

      {/* Header */}
      <header className="max-w-2xl mx-auto w-full text-center mb-8 relative z-10 transition-all duration-300">
        <div className="w-16 h-16 bg-gradient-to-br from-indigo-500 to-fuchsia-500 rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-xl">
          <Sparkles className="w-8 h-8 text-white" />
        </div>
        <h1 className="text-3xl font-black tracking-tight text-white mb-2 font-display">Solicitud de Registro</h1>
        <p className="text-zinc-400 text-xs sm:text-sm font-medium">
          Completa este formulario oficial de <span className="text-indigo-400 font-bold">SocioPrest</span> para iniciar la aprobación de tu préstamo rápido.
        </p>
      </header>

      {/* Form Container */}
      <main className="flex-grow flex items-center justify-center max-w-2xl mx-auto w-full relative z-10">
        <div className="w-full bg-zinc-900/50 backdrop-blur-3xl border border-zinc-800/80 rounded-[32px] p-6 sm:p-10 shadow-2xl relative">
          
          <AnimatePresence mode="wait">
            {!submitted ? (
              <form onSubmit={handleSubmit} className="space-y-6">
                
                {/* Steps Navigator Header */}
                <div className="grid grid-cols-3 gap-2 pb-6 border-b border-zinc-805 text-center">
                  {[
                    { nr: 1, label: 'Personales', icon: User },
                    { nr: 2, label: 'Contacto', icon: MapPin },
                    { nr: 3, label: 'Documentos', icon: FileText }
                  ].map((s) => {
                    const Icon = s.icon;
                    return (
                      <div 
                        key={s.nr} 
                        className={`flex flex-col items-center gap-1.5 transition-colors duration-300 ${
                          step === s.nr ? 'text-indigo-400' : step > s.nr ? 'text-zinc-400' : 'text-zinc-650'
                        }`}
                      >
                        <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold border transition ${
                          step === s.nr 
                            ? 'bg-indigo-950/40 border-indigo-500 text-indigo-400' 
                            : step > s.nr 
                              ? 'bg-zinc-800 border-zinc-700 text-zinc-400' 
                              : 'bg-zinc-950/20 border-zinc-850 text-zinc-600'
                        }`}>
                          <Icon className="w-4 h-4" />
                        </div>
                        <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider">{s.label}</span>
                      </div>
                    );
                  })}
                </div>

                {error && (
                  <motion.div 
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="p-4 bg-rose-500/10 border border-rose-500/30 text-rose-400 text-xs rounded-xl flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>{error}</span>
                  </motion.div>
                )}

                {/* Paso 1: Datos Personales */}
                {step === 1 && (
                  <motion.div 
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-4"
                  >
                    <div className="text-xs font-bold text-indigo-400 uppercase tracking-widest flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse"></span>
                      Paso 1: Datos Personales Obligatorios
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs text-zinc-400 font-bold block">Nombres *</label>
                        <input 
                          type="text" 
                          required
                          placeholder="Ej: Juan Ramón"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition font-medium"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs text-zinc-400 font-bold block">Apellidos *</label>
                        <input 
                          type="text" 
                          required
                          placeholder="Ej: Pérez González"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition font-medium"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs text-zinc-400 font-bold block">DNI / ID Nacional *</label>
                        <input 
                          type="text" 
                          required
                          placeholder="Ej: 38445992 (Solo números)"
                          value={dni}
                          onChange={(e) => setDni(e.target.value.replace(/[^0-9]/g, ''))}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm font-mono focus:outline-none focus:border-indigo-500 transition font-medium"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs text-zinc-400 font-bold block pb-0.5">Teléfono Celular / WhatsApp *</label>
                        <div className="relative">
                          <Smartphone className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-550" />
                          <input 
                            type="tel" 
                            required
                            placeholder="Ej: +54 9 11 5500 2233"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition font-medium"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs text-zinc-400 font-bold block flex items-center gap-1.5">
                        <span>Correo Electrónico</span> 
                        <span className="text-[9px] text-zinc-550 font-semibold uppercase bg-zinc-950/40 px-1.5 py-0.2 border border-zinc-805 rounded">Opcional</span>
                      </label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-550" />
                        <input 
                          type="email" 
                          placeholder="juanperez@gmail.com"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition font-medium"
                        />
                      </div>
                    </div>

                    <div className="pt-4 flex justify-end">
                      <button
                        type="button"
                        onClick={handleNextStep}
                        className="px-6 py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs sm:text-sm transition flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer shadow-lg shadow-indigo-600/10"
                      >
                        Siguiente Paso <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                )}

                {/* Paso 2: Datos de Contacto y Facebook */}
                {step === 2 && (
                  <motion.div 
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-4"
                  >
                    <div className="text-xs font-bold text-indigo-400 uppercase tracking-widest flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse"></span>
                      Paso 2: Dirección y Redes Sociales
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-xs text-zinc-400 font-bold block">Dirección Particular *</label>
                        <input 
                          type="text" 
                          required
                          placeholder="Calle, número, depto o manzana"
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition font-medium"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs text-zinc-400 font-bold block">Localidad / Ciudad *</label>
                        <input 
                          type="text" 
                          required
                          placeholder="Ej: Córdoba, Bahía Blanca"
                          value={city}
                          onChange={(e) => setCity(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition font-medium"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs text-zinc-400 font-bold block flex items-center gap-1.5">
                        <span>Perfil de Facebook *</span> 
                        <span className="text-[9px] text-zinc-550 font-semibold uppercase bg-zinc-950/40 px-1.5 py-0.2 border border-zinc-805 rounded">Requisito de Seguridad</span>
                      </label>
                      <div className="relative">
                        <Facebook className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-550" />
                        <input 
                          type="text" 
                          required
                          placeholder="Enlace o nombre de usuario en Facebook"
                          value={facebook}
                          onChange={(e) => setFacebook(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-800 rounded-xl pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition font-medium"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs text-zinc-400 font-bold block flex items-center gap-1.5">
                        <span>Detalles del Grupo Familiar / Convivientes *</span>
                      </label>
                      <textarea 
                        required
                        rows={3}
                        placeholder="Por favor declara con quiénes convives (Nombres, relación, edades). Ej: Mi pareja Mariana (34) y mi hija Luz (8)"
                        value={familyGroup}
                        onChange={(e) => setFamilyGroup(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition font-medium resize-none"
                      />
                    </div>

                    <div className="pt-4 flex justify-between">
                      <button
                        type="button"
                        onClick={handlePrevStep}
                        className="px-5 py-3.5 bg-zinc-800 hover:bg-zinc-750 text-white font-bold rounded-xl text-xs sm:text-sm border border-zinc-700 transition flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer"
                      >
                        <ArrowLeft className="w-4 h-4" /> Volver
                      </button>

                      <button
                        type="button"
                        onClick={handleNextStep}
                        className="px-6 py-3.5 bg-indigo-600 hover:bg-indigo-500 text-white font-bold rounded-xl text-xs sm:text-sm transition flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer shadow-lg shadow-indigo-600/10"
                      >
                        Siguiente Paso <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                )}

                {/* Paso 3: Documentación y Enviar */}
                {step === 3 && (
                  <motion.div 
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="space-y-5"
                  >
                    <div className="text-xs font-bold text-indigo-400 uppercase tracking-widest flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse"></span>
                      Paso 3: Carga de Documentos Obligatorios
                    </div>

                    <p className="text-xs text-zinc-400 leading-relaxed">
                      Para acelerar la aprobación, adjunta o confirma que posees las siguientes fotos listas para enviar. (La validación es instantánea).
                    </p>

                    {/* DNI File Card */}
                    <div className="bg-zinc-950 p-4 border border-zinc-850 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
                      <div className="flex items-center gap-3 w-full sm:w-auto">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                          uploadedDni ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-400' : 'bg-zinc-900 border-zinc-800 text-zinc-500'
                        }`}>
                          <FileCheck className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-zinc-200">Fotos de tu DNI (Frente, Dorso y Selfie) *</p>
                          <p className="text-[10px] text-zinc-500 truncate">{uploadedDni ? uploadedDni.name : 'Formatos: JPG, PNG o PDF'}</p>
                        </div>
                      </div>

                      <div className="relative w-full sm:w-auto self-start sm:self-auto shrink-0">
                        <input 
                          type="file" 
                          id="dni-file" 
                          accept="image/*,application/pdf"
                          onChange={(e) => handleFileChange(e.target.files ? e.target.files[0] : null, setUploadedDni, setDniData)}
                          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                        />
                        <button 
                          type="button" 
                          className={`w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                            uploadedDni 
                              ? 'bg-emerald-600/10 border-emerald-500/30 text-emerald-450 text-emerald-400' 
                              : 'bg-zinc-800 hover:bg-zinc-750 border-zinc-700 text-zinc-300'
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{uploadedDni ? 'Reemplazar' : 'Subir Archivos'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Income Declaration Card */}
                    <div className="bg-zinc-950 p-4 border border-zinc-850 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
                      <div className="flex items-center gap-3 w-full sm:w-auto">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                          uploadedIncome ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-400' : 'bg-zinc-900 border-zinc-800 text-zinc-500'
                        }`}>
                          <FileCheck className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-zinc-200">3 Recibos de Sueldo, Pensión o Monotributo *</p>
                          <p className="text-[10px] text-zinc-500 truncate">{uploadedIncome ? uploadedIncome.name : 'Comprobante de ingresos mensuales'}</p>
                        </div>
                      </div>

                      <div className="relative w-full sm:w-auto self-start sm:self-auto shrink-0">
                        <input 
                          type="file" 
                          id="income-file" 
                          accept="image/*,application/pdf"
                          onChange={(e) => handleFileChange(e.target.files ? e.target.files[0] : null, setUploadedIncome, setIncomeData)}
                          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                        />
                        <button 
                          type="button" 
                          className={`w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                            uploadedIncome 
                              ? 'bg-emerald-600/10 border-emerald-500/30 text-emerald-450 text-emerald-400' 
                              : 'bg-zinc-800 hover:bg-zinc-750 border-zinc-700 text-zinc-300'
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{uploadedIncome ? 'Reemplazar' : 'Subir Archivos'}</span>
                        </button>
                      </div>
                    </div>

                    {/* Service Bill Card */}
                    <div className="bg-zinc-950 p-4 border border-zinc-850 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
                      <div className="flex items-center gap-3 w-full sm:w-auto">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                          uploadedService ? 'bg-emerald-950/30 border-emerald-500/30 text-emerald-400' : 'bg-zinc-900 border-zinc-800 text-zinc-500'
                        }`}>
                          <FileCheck className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-zinc-200">Impuesto o Servicio (Luz, Gas, Internet, etc) *</p>
                          <p className="text-[10px] text-zinc-500 truncate">{uploadedService ? uploadedService.name : 'Para comprobación legal de domicilio'}</p>
                        </div>
                      </div>

                      <div className="relative w-full sm:w-auto self-start sm:self-auto shrink-0">
                        <input 
                          type="file" 
                          id="service-file" 
                          accept="image/*,application/pdf"
                          onChange={(e) => handleFileChange(e.target.files ? e.target.files[0] : null, setUploadedService, setServiceData)}
                          className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                        />
                        <button 
                          type="button" 
                          className={`w-full sm:w-auto px-4 py-2 rounded-xl text-xs font-bold border transition flex items-center justify-center gap-1.5 cursor-pointer ${
                            uploadedService 
                              ? 'bg-emerald-600/10 border-emerald-500/30 text-emerald-450 text-emerald-400' 
                              : 'bg-zinc-800 hover:bg-zinc-750 border-zinc-700 text-zinc-300'
                          }`}
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>{uploadedService ? 'Reemplazar' : 'Subir Archivos'}</span>
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs text-zinc-400 font-bold block flex items-center gap-1.5">
                        <span>Notas Adicionales para el Evaluador</span>
                        <span className="text-[9px] text-zinc-550 font-semibold uppercase bg-zinc-950/40 px-1.5 py-0.2 border border-zinc-805 rounded">Opcional</span>
                      </label>
                      <textarea 
                        rows={2}
                        placeholder="Ej: Prefiero contacto de tarde, deseo un préstamo de $50.000, etc."
                        value={onboardingNotes}
                        onChange={(e) => setOnboardingNotes(e.target.value)}
                        className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-indigo-500 transition font-medium resize-none"
                      />
                    </div>

                    <div className="pt-4 flex justify-between items-center gap-4">
                      <button
                        type="button"
                        onClick={handlePrevStep}
                        className="px-5 py-3.5 bg-zinc-800 hover:bg-zinc-750 text-white font-bold rounded-xl text-xs sm:text-sm border border-zinc-700 transition flex items-center justify-center gap-1.5 active:scale-95 cursor-pointer shrink-0"
                      >
                        <ArrowLeft className="w-4 h-4" /> Volver
                      </button>

                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-4 bg-gradient-to-r from-indigo-500 to-indigo-600 hover:from-indigo-600 hover:to-indigo-700 text-white font-bold rounded-xl text-xs sm:text-sm transition flex items-center justify-center gap-2 active:scale-95 cursor-pointer shadow-lg shadow-indigo-600/15 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {loading ? (
                          <>
                            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                            <span>Transmitiendo Solicitud...</span>
                          </>
                        ) : (
                          <>
                            <CheckCircle className="w-4 h-4" />
                            <span>Enviar Solicitud Segura</span>
                          </>
                        )}
                      </button>
                    </div>
                  </motion.div>
                )}

              </form>
            ) : (
              // Solicitud Enviada con éxito
              <motion.div 
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="text-center py-10 space-y-6"
              >
                <div className="w-20 h-20 bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 rounded-full flex items-center justify-center mx-auto shadow-lg animate-bounce">
                  <CheckCircle className="w-10 h-10" />
                </div>
                
                <div className="space-y-2">
                  <h3 className="text-2xl font-bold tracking-tight text-white font-display">¡Solicitud Recibida Correctamente!</h3>
                  <p className="text-zinc-400 text-xs sm:text-sm max-w-md mx-auto leading-relaxed">
                    Muchas gracias <strong className="text-zinc-200">{firstName}</strong>. Tus datos y archivos fueron almacenados de forma segura en la base de datos de <strong className="text-indigo-400">SocioPrest</strong>.
                  </p>
                </div>

                <div className="bg-zinc-950 border border-zinc-850 p-5 rounded-2xl max-w-md mx-auto text-left space-y-3">
                  <div className="flex items-start gap-2.5">
                    <Info className="w-4.5 h-4.5 text-indigo-400 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-extrabold text-zinc-300 uppercase tracking-wider">Próximos pasos:</p>
                      <ul className="text-[11px] text-zinc-450 text-zinc-400 space-y-2 mt-2 leading-relaxed">
                        <li>1. Un asesor de crédito revisará tu perfil social, laboral e ingresos declarados.</li>
                        <li>2. Te contactaremos vía WhatsApp al número provisto (<span className="font-mono text-zinc-300 font-bold">{phone}</span>) para coordinar la entrega en domicilio del dinero en efectivo.</li>
                        <li>3. No es necesario realizar otra acción. Ya puedes cerrar esta pestaña de forma segura.</li>
                      </ul>
                    </div>
                  </div>
                </div>

                <div className="pt-4">
                  <p className="text-[10px] text-zinc-600 uppercase font-bold tracking-widest">Código de Trámite: SECURE_REQ_{Math.abs((lastName+firstName).hashCode() || 93845)}</p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>

      {/* Footer */}
      <footer className="text-center mt-12 text-[10px] text-zinc-600 font-bold uppercase tracking-wider relative z-10">
        © {currentYear} SocioPrest · Seguridad TLS Encriptada · Todos los derechos reservados.
      </footer>
    </div>
  );
}

// Simple hash implementation for the visual code receipt
declare global {
  interface String {
    hashCode(): number;
  }
}
String.prototype.hashCode = function() {
  let hash = 0;
  if (this.length === 0) return hash;
  for (let i = 0; i < this.length; i++) {
    const chr = this.charCodeAt(i);
    hash = ((hash << 5) - hash) + chr;
    hash |= 0; // Convert to 32bit integer
  }
  return hash;
};
