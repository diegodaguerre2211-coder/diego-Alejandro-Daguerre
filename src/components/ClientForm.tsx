import React, { useState, useEffect } from 'react';
import { X, Loader2, UserPlus, Save, Camera, Upload } from 'lucide-react';
import { Client } from '../types';

interface ClientFormProps {
  clientToEdit?: Client | null;
  onClose: () => void;
  onSave: (clientData: Omit<Client, 'id' | 'createdBy' | 'createdAt'>) => Promise<void>;
}

const PRESET_AVATARS = [
  "https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=120&h=120&q=80",
  "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=120&h=120&q=80",
  "https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&h=120&q=80",
  "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=120&h=120&q=80",
  "https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=120&h=120&q=80",
  "https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=120&h=120&q=80",
  "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?auto=format&fit=crop&w=120&h=120&q=80",
  "https://images.unsplash.com/photo-1472099645785-5658abf4ff4e?auto=format&fit=crop&w=120&h=120&q=80"
];

export default function ClientForm({ clientToEdit, onClose, onSave }: ClientFormProps) {
  const [dni, setDni] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [facebook, setFacebook] = useState('');
  const [familyGroup, setFamilyGroup] = useState('');
  const [onboardingNotes, setOnboardingNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (clientToEdit) {
      setDni(clientToEdit.dni);
      setFirstName(clientToEdit.firstName);
      setLastName(clientToEdit.lastName);
      setAvatarUrl(clientToEdit.avatarUrl || '');
      setPhone(clientToEdit.phone);
      setEmail(clientToEdit.email || '');
      setAddress(clientToEdit.address);
      setCity(clientToEdit.city);
      setFacebook(clientToEdit.facebook || '');
      setFamilyGroup(clientToEdit.familyGroup || '');
      setOnboardingNotes(clientToEdit.onboardingNotes || '');
    }
  }, [clientToEdit]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        // Redimensionar usando HTML5 canvas para optimizar peso (máx 200px)
        const canvas = document.createElement('canvas');
        const MAX_SIZE = 200;
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > MAX_SIZE) {
            height *= MAX_SIZE / width;
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width *= MAX_SIZE / height;
            height = MAX_SIZE;
          }
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85); // Excelente compresión
          setAvatarUrl(dataUrl);
        }
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dni || !firstName || !lastName) {
      setError('Por favor, complete los campos obligatorios (*).');
      return;
    }

    setIsSaving(true);
    setError(null);
    try {
      await onSave({
        dni: dni.trim(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        avatarUrl: avatarUrl.trim(),
        email: email.trim(),
        phone: phone.trim(),
        address: address.trim(),
        city: city.trim(),
        facebook: facebook.trim(),
        familyGroup: familyGroup.trim(),
        onboardingNotes: onboardingNotes.trim(),
      });
      onClose();
    } catch (err: any) {
      setError(err.message || 'Error al guardar el cliente');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-1.5 sm:p-4">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-zinc-950/70 backdrop-blur-sm" onClick={onClose} />
      
      {/* Content wrapper */}
      <div className="relative w-full max-w-lg bg-zinc-900 border border-zinc-805 rounded-2xl sm:rounded-3xl shadow-2xl text-white z-10 flex flex-col h-auto max-h-[96vh] sm:max-h-[92vh] overflow-hidden mx-1 animate-fade-in">
        <button 
          onClick={onClose} 
          className="absolute top-3 right-3 sm:top-5 sm:right-5 p-2 rounded-full hover:bg-zinc-800 text-zinc-400 hover:text-white transition z-30"
          type="button"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="p-4 sm:p-6 border-b border-zinc-850/80 bg-zinc-900/95 flex items-center gap-2.5 sm:gap-3 shrink-0 pr-10 sm:pr-0">
          <div className="w-8 h-8 sm:w-10 sm:h-10 bg-indigo-500/10 rounded-xl flex items-center justify-center text-indigo-400 border border-indigo-500/20 shrink-0">
            <UserPlus className="w-4.5 h-4.5 sm:w-5 sm:h-5 text-indigo-405" />
          </div>
          <div>
            <h3 className="text-sm sm:text-xl font-bold font-display leading-tight">
              {clientToEdit ? 'Editar Cliente' : 'Registrar Nuevo Cliente'}
            </h3>
            <p className="text-[10px] sm:text-xs text-zinc-400">Ingrese los datos personales del cliente</p>
          </div>
        </div>

        {/* Scrollable Form Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-4 sm:p-8 space-y-4 sm:space-y-5 custom-scrollbar">
          {error && (
            <div className="p-4 bg-red-500/15 border border-red-500/30 text-red-300 rounded-2xl text-sm">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                DNI / Documento *
              </label>
              <input
                type="text"
                value={dni}
                onChange={(e) => setDni(e.target.value)}
                placeholder="Ej. 34567890"
                className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                Teléfono
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ej. +54911223344"
                className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                Nombre *
              </label>
              <input
                type="text"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                placeholder="Ej. Juan"
                className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm"
                required
              />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                Apellido *
              </label>
              <input
                type="text"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                placeholder="Ej. Pérez"
                className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
              Dirección
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Ej. Av. Corrientes 1234, Piso 3"
              className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
              Localidad / Ciudad
            </label>
            <input
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="Ej. Mendoza, Argentina"
              className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
              Correo Electrónico (Email)
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Ej. cliente@correo.com"
              className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 bg-zinc-800/10 p-4 border border-zinc-850 rounded-2xl">
            <span className="block text-[10px] font-bold text-indigo-400 uppercase tracking-wider">
              Información de Onboarding / Redes
            </span>
            
            <div>
              <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                Usuario o Link de Facebook
              </label>
              <input
                type="text"
                value={facebook}
                onChange={(e) => setFacebook(e.target.value)}
                placeholder="Ej. juan.perez.99 o enlace"
                className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-xs"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                Declaración de Grupo Familiar / Convivientes
              </label>
              <textarea
                value={familyGroup}
                onChange={(e) => setFamilyGroup(e.target.value)}
                placeholder="Nombres, edades y parentesco..."
                rows={2}
                className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-xs resize-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider mb-1.5">
                Notas de Evaluación o Comentarios del Crédito
              </label>
              <textarea
                value={onboardingNotes}
                onChange={(e) => setOnboardingNotes(e.target.value)}
                placeholder="Comentarios adicionales que sirvan para evaluar su préstamo..."
                rows={2}
                className="w-full px-4 py-3 bg-zinc-800/50 border border-zinc-700/60 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-xs resize-none"
              />
            </div>
          </div>

          {/* Foto de Perfil */}
          <div className="space-y-3 bg-zinc-800/20 p-4 border border-zinc-850 rounded-2xl">
            <span className="block text-[10px] font-bold text-zinc-400 uppercase tracking-wider">
              Foto de Perfil del Cliente
            </span>
            <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
              <div className="relative w-16 h-16 bg-zinc-800 rounded-2xl overflow-hidden border border-zinc-700 shrink-0 mx-auto sm:mx-0">
                {avatarUrl ? (
                  <img 
                    src={avatarUrl} 
                    alt="Preview" 
                    className="w-full h-full object-cover"
                    referrerPolicy="no-referrer"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(firstName || '?')}+${encodeURIComponent(lastName || '')}&background=random`;
                    }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-zinc-400 font-bold bg-gradient-to-br from-indigo-500/20 to-fuchsia-500/20 text-lg">
                    {firstName ? firstName[0].toUpperCase() : '?'}
                  </div>
                )}
              </div>
              
              <div className="flex-1 w-full space-y-2">
                {/* File selector optimized for phone use */}
                <div className="flex gap-2">
                  <label 
                    className="flex-1 flex items-center justify-center gap-2 px-3 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold cursor-pointer transition active:scale-95 text-center shadow-lg shadow-indigo-600/10"
                    title="Cargar foto desde galería o cámara de celular"
                  >
                    <Camera className="w-4 h-4" />
                    <span>Tomar / Seleccionar Foto</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleFileChange}
                      className="hidden"
                    />
                  </label>
                </div>

                {/* Optional url field for backward compatibility */}
                <input
                  type="url"
                  placeholder="O pegue una dirección URL de internet..."
                  value={avatarUrl.startsWith('data:') ? '' : avatarUrl}
                  onChange={(e) => setAvatarUrl(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-800/60 border border-zinc-750 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-xs"
                />
                <p className="text-[9px] text-zinc-500 leading-normal">
                  {avatarUrl.startsWith('data:') 
                    ? "✓ Imagen cargada y optimizada al tamaño perfecto para almacenamiento seguro." 
                    : "Puede elegir un archivo de su celular, tomar una foto directa, o ingresar un link de internet."}
                </p>
              </div>
            </div>

            <div className="space-y-1.5 pt-1">
              <span className="block text-[9px] font-bold uppercase tracking-wider text-zinc-500">
                O escoja un avatar sugerido rápido:
              </span>
              <div className="flex flex-wrap gap-2">
                {PRESET_AVATARS.map((url, index) => (
                  <button
                    key={index}
                    type="button"
                    onClick={() => setAvatarUrl(url)}
                    className={`w-9 h-9 rounded-xl overflow-hidden border transition-all ${
                      avatarUrl === url ? 'ring-2 ring-indigo-500 border-indigo-500 scale-105' : 'border-zinc-700/80 hover:border-zinc-500'
                    }`}
                  >
                    <img src={url} alt={`Preset ${index + 1}`} className="w-full h-full object-cover" referrerPolicy="no-referrer" />
                  </button>
                ))}
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl('')}
                    className="h-9 px-2.5 bg-zinc-800 hover:bg-zinc-700 text-[10px] font-bold rounded-xl border border-zinc-700 text-zinc-300"
                  >
                    Quitar Foto
                  </button>
                )}
              </div>
            </div>
          </div>
        </form>

        {/* Sticky/Fixed Footer Action Panel */}
        <div className="p-5 border-t border-zinc-850 bg-zinc-950 flex gap-3 shrink-0">
          <button
            onClick={onClose}
            type="button"
            className="flex-1 py-3 bg-zinc-904 hover:bg-zinc-800 text-zinc-400 hover:text-white rounded-xl font-bold transition-all text-xs sm:text-sm active:scale-95 border border-zinc-800"
          >
            Cancelar
          </button>
          <button
            onClick={(e) => {
              handleSubmit(e);
            }}
            type="button"
            disabled={isSaving}
            className="flex-1 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold transition-all text-xs sm:text-sm flex items-center justify-center gap-2 disabled:opacity-50 active:scale-95 shadow-lg shadow-indigo-500/10"
          >
            {isSaving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <>
                <Save className="w-4 h-4" />
                <span>Guardar Cliente</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
