import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Users, 
  Landmark, 
  TrendingUp, 
  Search, 
  Plus, 
  Filter, 
  UserPlus, 
  Loader2, 
  Calendar, 
  AlertCircle, 
  CheckCircle, 
  Clock, 
  TrendingDown, 
  Building,
  Phone,
  Mail,
  Hash,
  MapPin,
  ChevronRight,
  ChevronDown,
  X,
  Info,
  Download,
  Upload,
  Calculator,
  FileText,
  Smartphone,
  Trash2,
  Edit2,
  Link2,
  Share2,
  ExternalLink,
  Eye,
  ThumbsDown,
  Bell,
  DollarSign
} from 'lucide-react';
import { Client, Loan, Installment } from '../types';
import { auth, db } from '../firebase';
import { collection, query, onSnapshot, doc, setDoc, deleteDoc, updateDoc, Timestamp, where } from 'firebase/firestore';
import { User } from 'firebase/auth';
import { formatCurrency, cleanUndefinedFields } from '../utils/format';
import { handleFirestoreError, OperationType } from '../utils/errorHandling';
import { 
  exportClientsToExcel, 
  exportLoansToExcel, 
  parseImportedClientsExcel, 
  parseImportedLoansExcel,
  downloadClientsTemplate,
  downloadLoansTemplate
} from '../utils/excelService';

import firebaseConfig from '../../firebase-applet-config.json';

// Subcomponents
import ClientForm from './ClientForm';
import ClientRequestsModal from './ClientRequestsModal';
import LoanForm from './LoanForm';
import LoanDetails from './LoanDetails';
import DashboardStats from './DashboardStats';
import ClientLoansExplorer from './ClientLoansExplorer';
import ReceiptShareModal, { ReceiptData } from './ReceiptShareModal';
import PromissoryNoteModal from './PromissoryNoteModal';
import DebtorReminderModal from './DebtorReminderModal';
import SimulatorModal from './SimulatorModal';
import RequirementsModal from './RequirementsModal';
import InstallPwaModal from './InstallPwaModal';
import AiAgentTab from './AiAgentTab';
import AiAssistantWidget from './AiAssistantWidget';
import DebtCheckModal from './DebtCheckModal';

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

interface DashboardProps {
  user: User;
  theme: 'light' | 'dark';
}

export default function Dashboard({ user, theme }: DashboardProps) {
  const [activeTab, setActiveTab] = useState<'stats' | 'clients' | 'loans' | 'collections' | 'ai_agent'>('stats');

  const isPlaceholderConfig = firebaseConfig.apiKey === 'remixed-api-key' || !firebaseConfig.apiKey;

  const getOfflineBannerContent = () => {
    if (user.uid.startsWith('offline_user')) {
      return {
        title: "Modo de Demostración Local (Sin Conexión)",
        description: "Estás navegando en modo de prueba local offline. Los cambios que realices se guardarán de forma segura en este navegador en localStorage. Para usar la base de datos en la nube real, cierra sesión e ingresa con Google."
      };
    }
    
    if (isPlaceholderConfig) {
      return {
        title: "Modo Local (Configuración de Firebase Pendiente)",
        description: "Haz clic en 'Configurar Firebase' en tu panel de chat derecho de AI Studio para autoprovisionar una base de datos segura y sincronizar tus datos en la nube."
      };
    }
    
    return {
      title: "Modo Offline (Conexión Inestable)",
      description: "No se pudo conectar temporalmente con la base de datos en la nube. Tus datos se están guardando localmente en este navegador para que sigas trabajando sin interrupciones y se sincronizarán cuando se restablezca la conexión de red."
    };
  };
  
  // Real-time states
  const [clients, setClients] = useState<Client[]>([]);
  const [loans, setLoans] = useState<Loan[]>([]);
  const [requests, setRequests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [isDatabaseOffline, setIsDatabaseOffline] = useState(false);

  // Search & Filter states
  const [clientSearch, setClientSearch] = useState('');
  const [showOnlyOverdue, setShowOnlyOverdue] = useState(false);
  const [showOnlyWithActiveLoans, setShowOnlyWithActiveLoans] = useState(false);
  const [loanSearch, setLoanSearch] = useState('');
  const [loanFilterStatus, setLoanFilterStatus] = useState<'all' | 'active' | 'paid' | 'overdue'>('active');

  // Modals & Forms expansion states
  const [isClientModalOpen, setIsClientModalOpen] = useState(false);
  const [isRequestsModalOpen, setIsRequestsModalOpen] = useState(false);
  const [isLoanModalOpen, setIsLoanModalOpen] = useState(false);
  const [loanToEdit, setLoanToEdit] = useState<Loan | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [isSimulatorModalOpen, setIsSimulatorModalOpen] = useState(false);
  const [isRequirementsModalOpen, setIsRequirementsModalOpen] = useState(false);
  const [isInstallModalOpen, setIsInstallModalOpen] = useState(false);
  const [showImportClientsHelp, setShowImportClientsHelp] = useState(false);
  const [showImportLoansHelp, setShowImportLoansHelp] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedDirectLink, setCopiedDirectLink] = useState(false);
  
  const getShareableLink = () => {
    if (typeof window === 'undefined') return 'https://app.com/?registro=true';
    let origin = window.location.origin;
    if (origin.includes('ais-dev-')) {
      origin = origin.replace('ais-dev-', 'ais-pre-');
    }
    return `${origin}/?registro=true&ref=${user.uid}`;
  };

  const getDirectLink = () => {
    if (typeof window === 'undefined') return 'https://app.com/?registro=true';
    const origin = window.location.origin;
    return `${origin}/?registro=true&ref=${user.uid}`;
  };

  const [selectedRequest, setSelectedRequest] = useState<any | null>(null);
  const [activeRequestToApprove, setActiveRequestToApprove] = useState<any | null>(null);
  
  // Custom interactive confirmation modal state (iframe safe)
  const [confirmState, setConfirmState] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void | Promise<void>;
    confirmText?: string;
    isDestructive?: boolean;
  }>({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
    confirmText: 'Confirmar',
    isDestructive: false
  });
  
  // Requirements initial prefill fields
  const [requirementsInitialName, setRequirementsInitialName] = useState('');
  const [requirementsInitialPhone, setRequirementsInitialPhone] = useState('');

  // Selected entities for editing/viewing
  const [clientToEdit, setClientToEdit] = useState<Client | null>(null);
  const [selectedLoanId, setSelectedLoanId] = useState<string | null>(null);
  const [selectedClientId, setSelectedClientId] = useState<string | null>(null);
  const [explorerClient, setExplorerClient] = useState<Client | null>(null);

  // Month & Year collections state
  const [selectedMonth, setSelectedMonth] = useState<number>(() => new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState<number>(() => new Date().getFullYear());
  const [collectionsViewMode, setCollectionsViewMode] = useState<'grouped' | 'detailed'>('grouped');
  const [collectionsCombinedMode, setCollectionsCombinedMode] = useState<'month' | 'total'>('total');
  const [isMonthPickerOpen, setIsMonthPickerOpen] = useState(false);
  const [isYearPickerOpen, setIsYearPickerOpen] = useState(false);
  const [receiptData, setReceiptData] = useState<ReceiptData | null>(null);
  const [promissoryNoteLoan, setPromissoryNoteLoan] = useState<Loan | null>(null);
  const [showOnlyDebtors, setShowOnlyDebtors] = useState(true);
  const [collectionsSearch, setCollectionsSearch] = useState('');
  const [debtorNotificationData, setDebtorNotificationData] = useState<{
    client: Client;
    installments: { loan: Loan; installment: Installment }[];
    month: number;
    year: number;
  } | null>(null);
  const [debtCheckClient, setDebtCheckClient] = useState<Client | null>(null);

  // Fetch from Firebase with high-quality sync
  useEffect(() => {
    if (!user) return;

    if (user.uid.startsWith('offline_user')) {
      setIsDatabaseOffline(true);
      const cachedClients = localStorage.getItem(`local_clients_${user.uid}`);
      if (cachedClients) {
        setClients(JSON.parse(cachedClients));
      } else {
        setClients([]);
      }

      const cachedLoans = localStorage.getItem(`local_loans_${user.uid}`);
      if (cachedLoans) {
        const parsed = JSON.parse(cachedLoans) as any[];
        const enriched = parsed.map(l => ({
          ...l,
          startDate: l.startDate ? reconstituteTimestamp(l.startDate) : Timestamp.now(),
          dueDate: l.dueDate ? reconstituteTimestamp(l.dueDate) : Timestamp.now(),
          createdAt: l.createdAt ? reconstituteTimestamp(l.createdAt) : Timestamp.now(),
          installments: l.installments.map((inst: any) => ({
            ...inst,
            dueDate: inst.dueDate ? reconstituteTimestamp(inst.dueDate) : Timestamp.now(),
            payments: inst.payments ? inst.payments.map((p: any) => ({
              ...p,
              date: p.date ? reconstituteTimestamp(p.date) : Timestamp.now()
            })) : []
          }))
        })) as Loan[];
        setLoans(enriched);
      } else {
        setLoans([]);
      }

      // Offline Requests fallback
      const cachedRequests = localStorage.getItem(`local_requests_${user.uid}`);
      if (cachedRequests) {
        setRequests(JSON.parse(cachedRequests));
      } else {
        const dummyRegs = [
          {
            id: 'req_demo1',
            adminId: user.uid,
            firstName: 'Sofía',
            lastName: 'Altieri',
            dni: '42118356',
            phone: '+54 9 351 9832244',
            email: 'sofia.altieri@live.com',
            address: 'Av. Colón 1240, Octavo B',
            city: 'Córdoba Capital',
            facebook: 'sofia.altieri.ok',
            familyGroup: 'Convivo con mi hija de 5 años (Mía) y mi madre pensionada Graciela (62)',
            onboardingNotes: 'Necesito solicitar $40.000 para comprar materiales de peluquería. Pago rápido por Mercado Pago.',
            status: 'pending',
            createdAt: Timestamp.now(),
            attachments: {
              dniUploaded: true,
              dniName: 'dni_sofia_frente_dorso.jpg',
              incomeUploaded: true,
              incomeName: 'recibo_sueldo_mayo_2026.pdf',
              serviceUploaded: true,
              serviceName: 'boleta_gas_ecogas.png'
            }
          }
        ];
        setRequests(dummyRegs);
        localStorage.setItem(`local_requests_${user.uid}`, JSON.stringify(dummyRegs));
      }

      setLoading(false);
      return;
    }

    setLoading(true);

    // 1. Snapshot for clients
    const clientsQuery = query(
      collection(db, 'clients'),
      where('createdBy', '==', user.uid)
    );

    const unsubClients = onSnapshot(clientsQuery, (snapshot) => {
      const fetched = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Client));
      setClients(fetched);
      setIsDatabaseOffline(false);
      
      // Save local copy just in case of future network failures
      localStorage.setItem(`local_clients_${user.uid}`, JSON.stringify(fetched));
    }, (error) => {
      console.warn("Firestore Clients subscription offline/unprovisioned. Loading local fallback...", error);
      setIsDatabaseOffline(true);
      
      // Read fallback from localStorage
      const cached = localStorage.getItem(`local_clients_${user.uid}`);
      if (cached) {
        setClients(JSON.parse(cached));
      }
    });

    // 2. Snapshot for loans
    const loansQuery = query(
      collection(db, 'loans'),
      where('createdBy', '==', user.uid)
    );

    const unsubLoans = onSnapshot(loansQuery, (snapshot) => {
      const fetched = snapshot.docs.map(doc => {
        const data = doc.data();
        
        // Parse Timestamps accordingly since Firestore returns them natively, 
        // but local JSON parse might return string dates
        return {
          id: doc.id,
          ...data,
          // Guard timestamps
          startDate: data.startDate,
          dueDate: data.dueDate,
          createdAt: data.createdAt,
          installments: data.installments.map((inst: any) => ({
            ...inst,
            dueDate: inst.dueDate,
            payments: inst.payments ? inst.payments.map((p: any) => ({
              ...p,
              date: p.date
            })) : []
          }))
        } as Loan;
      });
      setLoans(fetched);
      setIsDatabaseOffline(false);
      setLoading(false);

      // Save local copy for offline capabilities
      localStorage.setItem(`local_loans_${user.uid}`, JSON.stringify(fetched));
    }, (error) => {
      console.warn("Firestore Loans subscription offline/unprovisioned. Loading local fallback...", error);
      setIsDatabaseOffline(true);
      setLoading(false);

      const cached = localStorage.getItem(`local_loans_${user.uid}`);
      if (cached) {
        // Parse localStorage text to JSON, and reconstitute date strings into mock Timestamps for stability
        const parsed = JSON.parse(cached) as any[];
        const enriched = parsed.map(l => ({
          ...l,
          startDate: l.startDate ? reconstituteTimestamp(l.startDate) : Timestamp.now(),
          dueDate: l.dueDate ? reconstituteTimestamp(l.dueDate) : Timestamp.now(),
          createdAt: l.createdAt ? reconstituteTimestamp(l.createdAt) : Timestamp.now(),
          installments: l.installments.map((inst: any) => ({
            ...inst,
            dueDate: inst.dueDate ? reconstituteTimestamp(inst.dueDate) : Timestamp.now(),
            payments: inst.payments ? inst.payments.map((p: any) => ({
              ...p,
              date: p.date ? reconstituteTimestamp(p.date) : Timestamp.now()
            })) : []
          }))
        })) as Loan[];
        setLoans(enriched);
      }
    });

    // 3. Snapshot for client solicitudes
    const requestsQuery = query(
      collection(db, 'client_requests'),
      where('adminId', '==', user.uid)
    );

    const unsubRequests = onSnapshot(requestsQuery, (snapshot) => {
      const fetched = snapshot.docs
        .map(doc => ({
          id: doc.id,
          ...doc.data()
        }))
        .filter((req: any) => req.status === 'pending');
      
      const cached = localStorage.getItem(`local_requests_${user.uid}`);
      let merged = [...fetched];
      if (cached) {
        try {
          const localReqs = JSON.parse(cached);
          localReqs.forEach((lr: any) => {
            if (!merged.some(mr => mr.id === lr.id)) {
              merged.push(lr);
            }
          });
        } catch (e) {
          console.warn("Could not merge local requests cache:", e);
        }
      }
      setRequests(merged);
    }, (error) => {
      console.warn("Firestore Client Requests subscription offline/unprovisioned. Loading local fallback...", error);
      const cached = localStorage.getItem(`local_requests_${user.uid}`);
      if (cached) {
        try {
          setRequests(JSON.parse(cached));
        } catch (e) {}
      }
    });

    return () => {
      unsubClients();
      unsubLoans();
      unsubRequests();
    };
  }, [user]);

  // Handle client and loan list deduplication
  useEffect(() => {
    const ids = new Set<string>();
    let hasDupes = false;
    for (const c of clients) {
      if (!c || !c.id || ids.has(c.id)) {
        hasDupes = true;
        break;
      }
      ids.add(c.id);
    }
    if (hasDupes) {
      const cleanList: Client[] = [];
      const seen = new Set<string>();
      clients.forEach(c => {
        if (c && c.id && !seen.has(c.id)) {
          seen.add(c.id);
          cleanList.push(c);
        }
      });
      setClients(cleanList);
    }
  }, [clients]);

  useEffect(() => {
    const ids = new Set<string>();
    let hasDupes = false;
    for (const l of loans) {
      if (!l || !l.id || ids.has(l.id)) {
        hasDupes = true;
        break;
      }
      ids.add(l.id);
    }
    if (hasDupes) {
      const cleanList: Loan[] = [];
      const seen = new Set<string>();
      loans.forEach(l => {
        if (l && l.id && !seen.has(l.id)) {
          seen.add(l.id);
          cleanList.push(l);
        }
      });
      setLoans(cleanList);
    }
  }, [loans]);

  // Helper to turn serialized date objects back into Timestamps representation for matching Firestore API
  const reconstituteTimestamp = (val: any): Timestamp => {
    if (val && typeof val.seconds === 'number') {
      return new Timestamp(val.seconds, val.nanoseconds || 0);
    }
    const parsedDate = new Date(val);
    return isNaN(parsedDate.getTime()) ? Timestamp.now() : Timestamp.fromDate(parsedDate);
  };

  // CLIENT CRUD OPERATORS (supporting both Firebase & Local fallbacks)
  const handleSaveClient = async (clientData: Omit<Client, 'id' | 'createdBy' | 'createdAt'>) => {
    const isEditing = !!(clientToEdit && clientToEdit.id);
    let clientId = isEditing ? clientToEdit!.id : '';
    if (!clientId) {
      clientId = `client_${Date.now()}_${Math.floor(Math.random() * 1000000)}_${Math.random().toString(36).substring(2, 6)}`;
    }
    const newClient: Client = {
      id: clientId,
      ...clientData,
      createdBy: user.uid,
      createdAt: isEditing ? clientToEdit!.createdAt : Timestamp.now()
    };

    if (user.uid.startsWith('offline_user')) {
      const nextClients = clients.filter(c => c.id !== clientId);
      nextClients.push(newClient);
      setClients(nextClients);
      localStorage.setItem(`local_clients_${user.uid}`, JSON.stringify(nextClients));
      
      // Cleanup offline request if approved
      if (activeRequestToApprove) {
        const nextRequests = requests.filter(r => r.id !== activeRequestToApprove.id);
        setRequests(nextRequests);
        localStorage.setItem(`local_requests_${user.uid}`, JSON.stringify(nextRequests));
        setActiveRequestToApprove(null);
      }

      setClientToEdit(null);
      return;
    }

    try {
      // 1. Try Firestore
      await setDoc(doc(db, 'clients', clientId), cleanUndefinedFields(newClient));

      // Cleanup online request if approved
      if (activeRequestToApprove) {
        try {
          await deleteDoc(doc(db, 'client_requests', activeRequestToApprove.id));
        } catch (requestErr) {
          console.warn("Could not delete request doc from Firestore:", requestErr);
        }
        try {
          const cached = localStorage.getItem(`local_requests_${user.uid}`);
          if (cached) {
            const localReqs = JSON.parse(cached);
            const nextReqs = localReqs.filter((r: any) => r.id !== activeRequestToApprove.id);
            localStorage.setItem(`local_requests_${user.uid}`, JSON.stringify(nextReqs));
          }
        } catch (e) {
          console.warn("Could not remove approved request from local storage:", e);
        }
        setActiveRequestToApprove(null);
      }
    } catch (err) {
      console.error("Firestore database offline. Storing client locally.", err);
      // 2. Local Fallback
      const nextClients = clients.filter(c => c.id !== clientId);
      nextClients.push(newClient);
      setClients(nextClients);
      localStorage.setItem(`local_clients_${user.uid}`, JSON.stringify(nextClients));
      setIsDatabaseOffline(true);

      // Clean offline/cached request
      if (activeRequestToApprove) {
        const nextRequests = requests.filter(r => r.id !== activeRequestToApprove.id);
        setRequests(nextRequests);
        localStorage.setItem(`local_requests_${user.uid}`, JSON.stringify(nextRequests));
        setActiveRequestToApprove(null);
      }
    }
    setClientToEdit(null);
  };

  const handleApproveRequest = (request: any) => {
    // Pack the request credentials into a preloaded Client object
    const clientToPreload: Client = {
      id: '', // Empty ID tells form to treat it as a brand-new registration
      dni: request.dni || '',
      firstName: request.firstName || '',
      lastName: request.lastName || '',
      avatarUrl: request.avatarUrl || '',
      phone: request.phone || '',
      email: request.email || '',
      address: request.address || '',
      city: request.city || '',
      facebook: request.facebook || '',
      familyGroup: request.familyGroup || '',
      onboardingNotes: request.onboardingNotes || '',
      createdBy: user.uid,
      createdAt: Timestamp.now()
    };

    setActiveRequestToApprove(request);
    setClientToEdit(clientToPreload);
    setIsRequestsModalOpen(false);
    setIsClientModalOpen(true);
  };

  const handleRejectRequest = async (requestId: string) => {
    if (user.uid.startsWith('offline_user')) {
      const nextRequests = requests.filter(r => r.id !== requestId);
      setRequests(nextRequests);
      localStorage.setItem(`local_requests_${user.uid}`, JSON.stringify(nextRequests));
      return;
    }

    try {
      await deleteDoc(doc(db, 'client_requests', requestId));
      try {
        const cached = localStorage.getItem(`local_requests_${user.uid}`);
        if (cached) {
          const localReqs = JSON.parse(cached);
          const nextReqs = localReqs.filter((r: any) => r.id !== requestId);
          localStorage.setItem(`local_requests_${user.uid}`, JSON.stringify(nextReqs));
        }
      } catch (e) {
        console.warn("Could not remove rejected request from local storage:", e);
      }
    } catch (err) {
      console.error("Error deleting request from Firestore:", err);
      alert("Error al eliminar la solicitud. Intente nuevamente.");
    }
  };

  const handleDeleteClient = (clientId: string) => {
    // Check if the client has loans in our list
    const clientLoans = loans.filter(l => l.clientId === clientId);
    let confirmMsg = '¿Está seguro de que desea eliminar este cliente?';
    
    if (clientLoans.length > 0) {
      const activeLoans = clientLoans.filter(l => l.status !== 'paid');
      if (activeLoans.length > 0) {
        confirmMsg = `⚠️ ¡ATENCIÓN! Este cliente tiene ${activeLoans.length} préstamo(s) ACTIVO(S).\n\nSi elimina al cliente, los préstamos quedarán huérfanos. ¿Realmente desea eliminar a este cliente?`;
      } else {
        confirmMsg = `Este cliente tiene un historial de ${clientLoans.length} préstamo(s) finalizados.\n\n¿Está seguro de que desea eliminarlo?`;
      }
    }

    setConfirmState({
      isOpen: true,
      title: 'Eliminar Cliente',
      message: confirmMsg,
      confirmText: 'Sí, eliminar',
      isDestructive: true,
      onConfirm: async () => {
        if (!clientId) {
          setConfirmState(prev => ({ ...prev, isOpen: false }));
          return;
        }
        if (user.uid.startsWith('offline_user')) {
          const nextClients = clients.filter(c => c.id !== clientId);
          setClients(nextClients);
          localStorage.setItem(`local_clients_${user.uid}`, JSON.stringify(nextClients));
          setConfirmState(prev => ({ ...prev, isOpen: false }));
          return;
        }

        try {
          await deleteDoc(doc(db, 'clients', clientId));
        } catch (err) {
          console.error("Firestore offline. Deleting client locally.", err);
          const nextClients = clients.filter(c => c.id !== clientId);
          setClients(nextClients);
          localStorage.setItem(`local_clients_${user.uid}`, JSON.stringify(nextClients));
          setIsDatabaseOffline(true);
        }
        setConfirmState(prev => ({ ...prev, isOpen: false }));
      }
    });
  };

  const handleImportClients = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const parsed = await parseImportedClientsExcel(file);
      if (parsed.length === 0) {
        alert('No se encontraron clientes válidos para importar. Asegúrese de que el Excel contenga DNI, Nombre y Apellido.');
        return;
      }

      let successCount = 0;
      const updatedClients = [...clients];

      for (const rawClient of parsed) {
        // Enforce uniqueness by checking DNI digit-by-digit
        const cleanDni = (val: any) => {
          if (val === null || val === undefined) return '';
          return val.toString().trim().replace(/[^0-9]/g, '');
        };
        const rawClientDni = cleanDni(rawClient.dni);
        const exists = updatedClients.some(c => cleanDni(c.dni) === rawClientDni);
        if (!exists) {
          const clientId = `client_${Date.now()}_${Math.floor(Math.random() * 1000000)}_${Math.random().toString(36).substring(2, 6)}`;
          const newClient: Client = {
            id: clientId,
            ...rawClient,
            createdBy: user.uid,
            createdAt: Timestamp.now()
          };

          if (user.uid.startsWith('offline_user')) {
            updatedClients.push(newClient);
            successCount++;
          } else {
            try {
              await setDoc(doc(db, 'clients', clientId), cleanUndefinedFields(newClient));
              updatedClients.push(newClient);
              successCount++;
            } catch (err) {
              // Local fallback
              updatedClients.push(newClient);
              setIsDatabaseOffline(true);
              successCount++;
            }
          }
        }
      }

      if (successCount > 0) {
        setClients(updatedClients);
        localStorage.setItem(`local_clients_${user.uid}`, JSON.stringify(updatedClients));
      }
      alert(`Se importaron ${successCount} clientes correctamente.`);
    } catch (err: any) {
      alert(err.message || 'Error al importar Excel.');
    } finally {
      e.target.value = ''; // Reset file input
    }
  };

  const handleImportLoans = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const parsed = await parseImportedLoansExcel(file, clients);
      if (parsed.length === 0) {
        alert('No se encontraron préstamos válidos relacionados con clientes existentes o el archivo tiene un formato inválido. Primero importe los Clientes.');
        return;
      }

      let successCount = 0;
      const updatedLoans = [...loans];

      for (const rawLoan of parsed) {
        const loanId = `loan_${Date.now()}_${Math.floor(Math.random() * 1000000)}_${Math.random().toString(36).substring(2, 6)}`;
        const newLoan: Loan = {
          id: loanId,
          ...rawLoan,
          createdBy: user.uid,
          createdAt: Timestamp.now()
        };

        if (user.uid.startsWith('offline_user')) {
          updatedLoans.push(newLoan);
          successCount++;
        } else {
          try {
            await setDoc(doc(db, 'loans', loanId), cleanUndefinedFields(newLoan));
            updatedLoans.push(newLoan);
            successCount++;
          } catch (err) {
            updatedLoans.push(newLoan);
            setIsDatabaseOffline(true);
            successCount++;
          }
        }
      }

      if (successCount > 0) {
        setLoans(updatedLoans);
        localStorage.setItem(`local_loans_${user.uid}`, JSON.stringify(updatedLoans));
      }
      alert(`Se importaron ${successCount} préstamos correctamente.`);
    } catch (err: any) {
      alert(err.message || 'Error al importar Excel.');
    } finally {
      e.target.value = ''; // Reset file input
    }
  };

  // LOAN CRUD OPERATORS (supporting both Firebase & Local fallbacks)
  const handleSaveLoan = async (loanData: Omit<Loan, 'id' | 'createdBy' | 'createdAt'>) => {
    const loanId = `loan_${Date.now()}_${Math.floor(Math.random() * 1000000)}`;
    const newLoan: Loan = {
      id: loanId,
      ...loanData,
      createdBy: user.uid,
      createdAt: Timestamp.now()
    };

    if (user.uid.startsWith('offline_user')) {
      const nextLoans = [...loans, newLoan];
      setLoans(nextLoans);
      localStorage.setItem(`local_loans_${user.uid}`, JSON.stringify(nextLoans));
      setPromissoryNoteLoan(newLoan);
      return;
    }

    try {
      await setDoc(doc(db, 'loans', loanId), cleanUndefinedFields(newLoan));
      setPromissoryNoteLoan(newLoan);
    } catch (err) {
      console.error("Firestore database offline. Storing loan locally.", err);
      const nextLoans = [...loans, newLoan];
      setLoans(nextLoans);
      localStorage.setItem(`local_loans_${user.uid}`, JSON.stringify(nextLoans));
      setIsDatabaseOffline(true);
      setPromissoryNoteLoan(newLoan);
    }
  };

  const handleUpdateLoan = async (loanId: string, loanData: Omit<Loan, 'id' | 'createdBy' | 'createdAt'>) => {
    const loanToUpdate = loans.find(l => l.id === loanId);
    if (!loanToUpdate) return;

    const updatedLoan: Loan = {
      ...loanToUpdate,
      ...loanData,
    };

    const nextLoans = loans.map(l => l.id === loanId ? updatedLoan : l);
    setLoans(nextLoans);
    localStorage.setItem(`local_loans_${user.uid}`, JSON.stringify(nextLoans));

    if (user.uid.startsWith('offline_user')) {
      return;
    }

    try {
      await setDoc(doc(db, 'loans', loanId), cleanUndefinedFields(updatedLoan));
    } catch (err) {
      console.error("Firestore database offline. Storing updated loan locally.", err);
      setIsDatabaseOffline(true);
    }
  };

  // Dynamic partial payment updates (e.g. they paid 10%, 20%, etc.) against installments count
  const handleRegisterPayment = async (
    loanId: string, 
    installmentNum: number, 
    paymentAmount: number, 
    note?: string
  ) => {
    const loanToUpdate = loans.find(l => l.id === loanId);
    if (!loanToUpdate) return;

    // Clone loans & calculate updates
    const updatedInstallments = loanToUpdate.installments.map(inst => {
      if (inst.number === installmentNum) {
        const nextPaid = inst.paidAmount + paymentAmount;
        const completePaid = nextPaid >= inst.amount - 0.05; // Guard floating point
        
        const newPaymentRecord = {
          id: `pay_${Date.now()}`,
          amount: paymentAmount,
          date: Timestamp.now(),
          note,
          installmentNumber: installmentNum
        };

        const currentPaymentsList = inst.payments || [];

        return {
          ...inst,
          paidAmount: parseFloat(nextPaid.toFixed(2)),
          status: completePaid ? 'paid' as const : 'partially_paid' as const,
          payments: [...currentPaymentsList, newPaymentRecord]
        };
      }
      return inst;
    });

    // Re-aggregate total loans remaining values
    const totalPaid = updatedInstallments.reduce((sum, inst) => sum + inst.paidAmount, 0);
    const totalDebt = loanToUpdate.totalAmountToPay;
    const remaining = Math.max(0, totalDebt - totalPaid);
    const completeLoanSaldado = remaining <= 0.05;

    const patches = {
      installments: updatedInstallments,
      totalPaid: parseFloat(totalPaid.toFixed(2)),
      remainingAmount: parseFloat(remaining.toFixed(2)),
      status: completeLoanSaldado ? 'paid' as const : 'active' as const
    };

    const finalLoanItem = {
      ...loanToUpdate,
      ...patches
    };

    if (user.uid.startsWith('offline_user')) {
      const updatedLoans = loans.map(l => l.id === loanId ? finalLoanItem : l);
      setLoans(updatedLoans);
      localStorage.setItem(`local_loans_${user.uid}`, JSON.stringify(updatedLoans));
    } else {
      try {
        await setDoc(doc(db, 'loans', loanId), cleanUndefinedFields(finalLoanItem));
      } catch (err) {
        console.error("Firestore database offline. Registering payment locally.", err);
        const updatedLoans = loans.map(l => l.id === loanId ? finalLoanItem : l);
        setLoans(updatedLoans);
        localStorage.setItem(`local_loans_${user.uid}`, JSON.stringify(updatedLoans));
        setIsDatabaseOffline(true);
      }
    }

    const updatedInst = updatedInstallments.find(inst => inst.number === installmentNum);
    if (updatedInst) {
      const clientForLoan = clients.find(c => c.id === loanToUpdate.clientId);
      const startDateConv = typeof loanToUpdate.startDate.toDate === 'function' 
        ? loanToUpdate.startDate.toDate() 
        : reconstituteTimestamp(loanToUpdate.startDate).toDate();

      setReceiptData({
        clientId: loanToUpdate.clientId,
        clientName: loanToUpdate.clientName,
        clientPhone: clientForLoan?.phone || '',
        clientEmail: clientForLoan?.email || '',
        loanId: loanId,
        loanAmount: loanToUpdate.amount,
        loanStartDate: startDateConv,
        installmentNumber: installmentNum,
        totalInstallments: loanToUpdate.installmentsCount,
        amountToPayThisInstallment: updatedInst.amount,
        paidAmountThisTime: paymentAmount,
        paidAmountTotalThisInstallment: updatedInst.paidAmount,
        isPartial: updatedInst.status === 'partially_paid',
        isCompleted: updatedInst.status === 'paid',
        isLastPaidAndSaldado: completeLoanSaldado,
        paymentDate: new Date()
      });
    }
  };

  // Direct toggle for installment status (Adeudado vs Pagado)
  const handleToggleInstallmentStatus = async (
    loanId: string,
    installmentNum: number,
    isPaid: boolean
  ) => {
    const loanToUpdate = loans.find(l => l.id === loanId);
    if (!loanToUpdate) return;

    const updatedInstallments = loanToUpdate.installments.map(inst => {
      if (inst.number === installmentNum) {
        if (isPaid) {
          const remainingToPay = inst.amount - inst.paidAmount;
          if (remainingToPay <= 0) return inst; // already paid

          const newPaymentRecord = {
            id: `pay_${Date.now()}`,
            amount: parseFloat(remainingToPay.toFixed(2)),
            date: Timestamp.now(),
            note: 'Marcado como cuota pagada directamente',
            installmentNumber: installmentNum
          };

          const currentPaymentsList = inst.payments || [];
          return {
            ...inst,
            paidAmount: inst.amount,
            status: 'paid' as const,
            payments: [...currentPaymentsList, newPaymentRecord]
          };
        } else {
          return {
            ...inst,
            paidAmount: 0,
            status: 'pending' as const,
            payments: [] // clean payments for this installment
          };
        }
      }
      return inst;
    });

    const totalPaid = updatedInstallments.reduce((sum, inst) => sum + inst.paidAmount, 0);
    const totalDebt = loanToUpdate.totalAmountToPay;
    const remaining = Math.max(0, totalDebt - totalPaid);
    const completeLoanSaldado = remaining <= 0.05;

    const patches = {
      installments: updatedInstallments,
      totalPaid: parseFloat(totalPaid.toFixed(2)),
      remainingAmount: parseFloat(remaining.toFixed(2)),
      status: completeLoanSaldado ? 'paid' as const : 'active' as const
    };

    const finalLoanItem = {
      ...loanToUpdate,
      ...patches
    };

    if (user.uid.startsWith('offline_user')) {
      const updatedLoans = loans.map(l => l.id === loanId ? finalLoanItem : l);
      setLoans(updatedLoans);
      localStorage.setItem(`local_loans_${user.uid}`, JSON.stringify(updatedLoans));
    } else {
      try {
        await setDoc(doc(db, 'loans', loanId), cleanUndefinedFields(finalLoanItem));
      } catch (err) {
        console.error("error updating installment state locally.", err);
        const updatedLoans = loans.map(l => l.id === loanId ? finalLoanItem : l);
        setLoans(updatedLoans);
        localStorage.setItem(`local_loans_${user.uid}`, JSON.stringify(updatedLoans));
        setIsDatabaseOffline(true);
      }
    }

    if (isPaid) {
      const updatedInst = updatedInstallments.find(inst => inst.number === installmentNum);
      if (updatedInst) {
        const clientForLoan = clients.find(c => c.id === loanToUpdate.clientId);
        const originalInst = loanToUpdate.installments.find(inst => inst.number === installmentNum)!;
        const amountPaidThisTime = Math.max(0, originalInst.amount - originalInst.paidAmount);
        
        const startDateConv = typeof loanToUpdate.startDate.toDate === 'function' 
          ? loanToUpdate.startDate.toDate() 
          : reconstituteTimestamp(loanToUpdate.startDate).toDate();

        setReceiptData({
          clientId: loanToUpdate.clientId,
          clientName: loanToUpdate.clientName,
          clientPhone: clientForLoan?.phone || '',
          clientEmail: clientForLoan?.email || '',
          loanId: loanId,
          loanAmount: loanToUpdate.amount,
          loanStartDate: startDateConv,
          installmentNumber: installmentNum,
          totalInstallments: loanToUpdate.installmentsCount,
          amountToPayThisInstallment: updatedInst.amount,
          paidAmountThisTime: amountPaidThisTime > 0 ? amountPaidThisTime : updatedInst.amount,
          paidAmountTotalThisInstallment: updatedInst.paidAmount,
          isPartial: false,
          isCompleted: true,
          isLastPaidAndSaldado: completeLoanSaldado,
          paymentDate: new Date()
        });
      }
    }
  };

  // Delete loan handler
  const handleDeleteLoan = (loanId: string) => {
    setConfirmState({
      isOpen: true,
      title: 'Eliminar Préstamo',
      message: '¿Está seguro de que desea eliminar este préstamo? Esta acción no se puede deshacer.',
      confirmText: 'Sí, eliminar',
      isDestructive: true,
      onConfirm: async () => {
        if (user.uid.startsWith('offline_user')) {
          const nextLoans = loans.filter(l => l.id !== loanId);
          setLoans(nextLoans);
          localStorage.setItem(`local_loans_${user.uid}`, JSON.stringify(nextLoans));
          setConfirmState(prev => ({ ...prev, isOpen: false }));
          setIsDetailsOpen(false);
          setSelectedLoanId(null);
          return;
        }

        try {
          await deleteDoc(doc(db, 'loans', loanId));
        } catch (err) {
          console.error("Firestore offline. Deleting loan locally.", err);
          const nextLoans = loans.filter(l => l.id !== loanId);
          setLoans(nextLoans);
          localStorage.setItem(`local_loans_${user.uid}`, JSON.stringify(nextLoans));
          setIsDatabaseOffline(true);
        }
        setConfirmState(prev => ({ ...prev, isOpen: false }));
        setIsDetailsOpen(false);
        setSelectedLoanId(null);
      }
    });
  };

  // Update client contact information handler
  const handleUpdateClientContact = async (clientId: string, updatedPhone: string, updatedEmail: string) => {
    const targetClient = clients.find(c => c.id === clientId);
    if (!targetClient) return;

    const updatedClient = {
      ...targetClient,
      phone: updatedPhone,
      email: updatedEmail
    };

    if (user.uid.startsWith('offline_user')) {
      const nextClients = clients.map(c => c.id === clientId ? updatedClient : c);
      setClients(nextClients);
      localStorage.setItem(`local_clients_${user.uid}`, JSON.stringify(nextClients));
      return;
    }

    try {
      await setDoc(doc(db, 'clients', clientId), cleanUndefinedFields(updatedClient));
    } catch (err) {
      console.warn("Firestore offline or permission issue, updating contact details locally", err);
      const nextClients = clients.map(c => c.id === clientId ? updatedClient : c);
      setClients(nextClients);
      localStorage.setItem(`local_clients_${user.uid}`, JSON.stringify(nextClients));
      setIsDatabaseOffline(true);
    }
  };

  // Reset all database elements for a clean beginning
  const handleResetAllData = async () => {
    if (user.uid.startsWith('offline_user')) {
      localStorage.removeItem(`local_clients_${user.uid}`);
      localStorage.removeItem(`local_loans_${user.uid}`);
      setClients([]);
      setLoans([]);
      return true;
    }

    try {
      setLoading(true);
      
      // Delete all loans of this user
      for (const loan of loans) {
        await deleteDoc(doc(db, 'loans', loan.id));
      }
      
      // Delete all clients of this user
      for (const client of clients) {
        await deleteDoc(doc(db, 'clients', client.id));
      }

      // Delete local caches
      localStorage.removeItem(`local_clients_${user.uid}`);
      localStorage.removeItem(`local_loans_${user.uid}`);

      setClients([]);
      setLoans([]);
      
      return true;
    } catch (err) {
      console.error("Error standard reset:", err);
      // Clean locally in case of any firebase error / offline state
      localStorage.removeItem(`local_clients_${user.uid}`);
      localStorage.removeItem(`local_loans_${user.uid}`);
      setClients([]);
      setLoans([]);
      return false;
    } finally {
      setLoading(false);
    }
  };

  // Filter lists based on searches with accent & casing tolerance plus undefined-field protection
  const filteredClients = clients.filter(c => {
    if (!c) return false;

    // Filter by overdue if toggled
    if (showOnlyOverdue) {
      const hasOverdue = loans.some(l => l.clientId === c.id && l.status === 'overdue');
      if (!hasOverdue) return false;
    }

    // Filter by active loans if toggled
    if (showOnlyWithActiveLoans) {
      const hasActive = loans.some(l => l.clientId === c.id && l.status !== 'paid');
      if (!hasActive) return false;
    }

    const clean = (val: any) => {
      if (val === null || val === undefined) return '';
      return val.toString().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
    };
    const query = clean(clientSearch);
    if (!query) return true;
    
    // Split search into words for multi-word matching like Firstname + Lastname
    const queryWords = query.split(/\s+/).filter(w => w.length > 0);
    if (queryWords.length === 0) return true;

    // Searchable client fields
    const targetFields = [
      clean(c.firstName),
      clean(c.lastName),
      clean(`${c.firstName} ${c.lastName}`),
      clean(`${c.lastName} ${c.firstName}`),
      clean(c.dni),
      clean(c.city),
      clean(c.phone),
      clean(c.email),
      clean(c.address)
    ];

    // Check all dynamic keys in client record (protecting against legacy or unexpected Excel schemas)
    Object.entries(c).forEach(([key, val]) => {
      if (typeof val === 'string' || typeof val === 'number') {
        const cleanedVal = clean(val);
        if (cleanedVal && !targetFields.includes(cleanedVal)) {
          targetFields.push(cleanedVal);
        }
      }
    });

    // Every word typed must match at least one of the client fields
    return queryWords.every(word => 
      targetFields.some(field => field.includes(word))
    );
  });

  const filteredLoans = loans.filter(l => {
    if (!l) return false;
    const clean = (val: any) => {
      if (val === null || val === undefined) return '';
      return val.toString().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
    };
    const query = clean(loanSearch);
    const matchesFilter = loanFilterStatus === 'all' || l.status === loanFilterStatus;
    if (!matchesFilter) return false;
    if (!query) return true;

    const queryWords = query.split(/\s+/).filter(w => w.length > 0);
    if (queryWords.length === 0) return true;

    const targetFields = [
      clean(l.clientName),
      clean(l.clientDni),
      clean(l.status),
      clean(l.amount)
    ];

    // Support searching additional dynamic keys in loan properties
    Object.entries(l).forEach(([key, val]) => {
      if (typeof val === 'string' || typeof val === 'number') {
        const cleanedVal = clean(val);
        if (cleanedVal && !targetFields.includes(cleanedVal)) {
          targetFields.push(cleanedVal);
        }
      }
    });

    return queryWords.every(word => 
      targetFields.some(field => field.includes(word))
    );
  });

  // Pick selected entities
  const selectedLoan = loans.find(l => l.id === selectedLoanId);
  const selectedLoanClient = selectedLoan ? clients.find(c => c.id === selectedLoan.clientId) : null;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] text-zinc-400 gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
        <p className="text-sm font-semibold tracking-wide">Cargando aplicación del prestamista...</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-6 text-white min-h-screen">
      
      {/* DB Offline/Unprovisioned Indicator Banner */}
      {isDatabaseOffline && (() => {
        const { title, description } = getOfflineBannerContent();
        return (
          <div className="mb-6 p-4 bg-orange-600/10 border border-orange-500/30 text-orange-300 rounded-3xl flex items-center gap-3 text-xs sm:text-sm">
            <AlertCircle className="w-5 h-5 text-orange-400 shrink-0" />
            <div>
              <span className="font-bold">{title}</span>: {description}
            </div>
          </div>
        );
      })()}

      {/* Header section with credentials and logout */}
      <header className="mb-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6 bg-zinc-900 border border-zinc-800 p-6 rounded-[32px] relative overflow-hidden">
        <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/5 rounded-full -mr-16 -mt-16" />
        <div className="z-10">
          <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-white mb-2 font-display">
            Control de Préstamos
          </h1>
          <p className="text-zinc-400 text-sm font-medium">
            Gestión inteligente de préstamos en cuotas y tasa de interés variable para {user.displayName || user.email}.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row sm:flex-wrap gap-2.5 z-10 w-full lg:w-auto shrink-0">
          <button 
            onClick={() => setIsInstallModalOpen(true)}
            className="flex items-center justify-center gap-2 px-5 py-3 bg-indigo-600/10 border border-indigo-500/20 text-indigo-300 rounded-2xl text-sm font-bold hover:bg-indigo-600/20 transition-all active:scale-95 w-full sm:w-auto"
            title="Instalar SocioPrest en tu teléfono celular"
          >
            <Smartphone className="w-4 h-4 text-indigo-455" />
            Instalar App 📲
          </button>

          <button 
            onClick={() => {
              setRequirementsInitialName('');
              setRequirementsInitialPhone('');
              setIsRequirementsModalOpen(true);
            }}
            className="flex items-center justify-center gap-2 px-5 py-3 bg-zinc-800 border border-zinc-700 text-zinc-100 rounded-2xl text-sm font-bold hover:bg-zinc-700 transition-all active:scale-95 w-full sm:w-auto"
            title="Enviar requisitos de préstamo a un cliente interesado"
          >
            <FileText className="w-4 h-4 text-emerald-400" />
            Requisitos
          </button>

          <button 
            onClick={() => setIsSimulatorModalOpen(true)}
            className="flex items-center justify-center gap-2 px-5 py-3 bg-zinc-800 border border-zinc-700 text-zinc-100 rounded-2xl text-sm font-bold hover:bg-zinc-700 transition-all active:scale-95 w-full sm:w-auto"
            title="Calcular e interactuar con clientes cotizando préstamos"
          >
            <Calculator className="w-4 h-4 text-amber-400" />
            Simulador Rápido
          </button>

          <button 
            onClick={() => {
              setClientToEdit(null);
              setIsClientModalOpen(true);
            }}
            className="flex items-center justify-center gap-2 px-5 py-3 bg-zinc-800 border border-zinc-700 text-zinc-100 rounded-2xl text-sm font-bold hover:bg-zinc-700 transition-all active:scale-95 w-full sm:w-auto"
          >
            <UserPlus className="w-4 h-4 text-indigo-400" />
            Nuevo Cliente
          </button>
          
          <button 
            onClick={() => setIsLoanModalOpen(true)}
            className="flex items-center justify-center gap-2 px-5 py-3 bg-indigo-600 text-white rounded-2xl text-sm font-bold hover:bg-indigo-700 transition-all shadow-lg hover:shadow-xl hover:shadow-indigo-500/20 active:scale-95 w-full sm:w-auto"
          >
            <Plus className="w-4 h-4" />
            Otorgar Préstamo
          </button>
        </div>
      </header>

      {/* Sub navigation Tabs */}
      <div className="flex overflow-x-auto sm:grid sm:grid-cols-5 gap-1.5 sm:gap-2 p-1.5 bg-zinc-900/80 border border-zinc-800 max-w-4xl rounded-2xl mb-8 custom-scrollbar">
        <button
          onClick={() => setActiveTab('stats')}
          className={`py-2.5 px-4 whitespace-nowrap text-xs font-bold uppercase tracking-wider rounded-xl transition-all shrink-0 sm:shrink cursor-pointer text-center ${
            activeTab === 'stats' 
              ? 'bg-zinc-800 text-indigo-300' 
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          📊 Panel
        </button>
        <button
          onClick={() => setActiveTab('clients')}
          className={`py-2.5 px-4 whitespace-nowrap text-xs font-bold uppercase tracking-wider rounded-xl transition-all shrink-0 sm:shrink cursor-pointer text-center ${
            activeTab === 'clients' 
              ? 'bg-zinc-800 text-indigo-300' 
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          👥 Clientes ({clients.length})
        </button>
        <button
          onClick={() => setActiveTab('loans')}
          className={`py-2.5 px-4 whitespace-nowrap text-xs font-bold uppercase tracking-wider rounded-xl transition-all shrink-0 sm:shrink cursor-pointer text-center ${
            activeTab === 'loans' 
              ? 'bg-zinc-800 text-indigo-300' 
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          💸 Préstamos ({loans.length})
        </button>
        <button
          onClick={() => setActiveTab('collections')}
          className={`py-2.5 px-4 whitespace-nowrap text-xs font-bold uppercase tracking-wider rounded-xl transition-all shrink-0 sm:shrink cursor-pointer text-center ${
            activeTab === 'collections' 
              ? 'bg-zinc-800 text-indigo-300' 
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          📅 Cobranzas
        </button>
        <button
          onClick={() => setActiveTab('ai_agent')}
          className={`py-2.5 px-4 whitespace-nowrap text-xs font-bold uppercase tracking-wider rounded-xl transition-all shrink-0 sm:shrink cursor-pointer text-center ${
            activeTab === 'ai_agent' 
              ? 'bg-zinc-800 text-indigo-300' 
              : 'text-zinc-400 hover:text-white'
          }`}
        >
          🤖 Asistente IA
        </button>
      </div>

      {/* RENDER ACTIVE TAB */}
      <div className="space-y-6">
        
        {/* STATS PANEL TAB */}
        {activeTab === 'stats' && (
          <DashboardStats loans={loans} clients={clients} onResetAllData={handleResetAllData} />
        )}

        {/* AI AGENT PANEL TAB */}
        {activeTab === 'ai_agent' && (
          <AiAgentTab />
        )}

        {/* CLIENTS DIRECTORY - LIST & EXPANSION LIST */}
        {activeTab === 'clients' && (
          <div className="space-y-6">
            
            {/* LINK COMPARTIBLE & SOLICITUDES ONLINE PORTAL */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-indigo-950/10 border border-indigo-500/20 rounded-[32px] p-6">
              <div className="space-y-4">
                <div className="flex items-center gap-2 text-indigo-400">
                  <Link2 className="w-5 h-5 shrink-0" />
                  <h4 className="font-bold text-zinc-100 font-display text-sm tracking-wide">Formulario Público de Auto-Registro</h4>
                </div>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Envía este enlace a tus nuevos clientes para que completen sus datos generales (DNI, Teléfono, Redes y Grupo Familiar) y adjunten fotos de sus recibos o impuestos desde su propio celular.
                </p>

                {/* DUAL LINK SECTION */}
                <div className="space-y-3.5 pt-1">
                  
                  {/* ENLACE DE REGISTRO */}
                  <div className="space-y-2 bg-zinc-950/30 border border-zinc-850/55 p-4 rounded-[20px]">
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-bold text-indigo-400 uppercase tracking-wider">🔗 Enlace Seguro de Registro</span>
                      <span className="text-[9px] bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 font-bold px-1.5 py-0.5 rounded-md">Activo</span>
                    </div>
                    <p className="text-[11px] text-zinc-400 leading-normal">
                      Usá este enlace para abrir y probar el formulario de registro, o cópialo para compartirlo directamente con tus clientes por WhatsApp o redes sociales.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-1.5 items-center bg-zinc-950/80 p-1.5 text-zinc-100 rounded-xl border border-zinc-850 mt-1">
                      <span className="flex-1 text-[11px] text-indigo-400 font-mono select-all break-all overflow-hidden text-ellipsis whitespace-nowrap px-1 max-w-[200px] sm:max-w-none font-bold" title="Enlace público para tus clientes">
                        {getShareableLink()}
                      </span>
                      <div className="flex gap-1.5 w-full sm:w-auto shrink-0 justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            const link = getShareableLink();
                            navigator.clipboard.writeText(link);
                            setCopiedDirectLink(true);
                            setTimeout(() => setCopiedDirectLink(false), 2000);
                          }}
                          className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold transition flex items-center gap-1 cursor-pointer active:scale-95"
                        >
                          {copiedDirectLink ? '¡Enlace Copiado!' : 'Copiar para WhatsApp'}
                        </button>
                        <a
                          href={getShareableLink()}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3.5 py-2 bg-zinc-800 hover:bg-zinc-750 hover:text-white border border-zinc-700 text-zinc-300 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 active:scale-95"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Abrir</span>
                        </a>
                      </div>
                    </div>

                    {/* Explanatory security note */}
                    <div className="bg-amber-500/5 p-3 rounded-xl border border-amber-500/10 text-[10px] space-y-1.5 mt-2 text-zinc-400 leading-normal">
                      <p className="font-bold flex items-center gap-1 text-amber-400">
                        ⚠️ ¿Por qué da "Page not found" o "Failed to publish app"?
                      </p>
                      <p className="text-[10.5px]">
                        Los enlaces que contienen <code className="text-zinc-200 font-mono text-[9.5px] bg-zinc-950/80 px-1 py-0.5 rounded">ais-dev-</code> son estrictamente <strong className="text-zinc-200">privados</strong> y solo funcionan en tu computadora actual para proteger tu seguridad. 
                      </p>
                      <p className="text-[10.5px]">
                        Para compartirlo con cualquier persona por WhatsApp o abrirlo desde celular, el enlace <strong>debe empezar con</strong> <code className="text-indigo-300 font-mono text-[9.5px] bg-zinc-950/80 px-1 py-0.5 rounded">ais-pre-</code> (que se genera automáticamente con el botón de copiar de arriba). 
                      </p>
                      <p className="text-[10.5px] border-t border-zinc-800/60 pt-1.5 text-zinc-400">
                        📌 <strong>Para activar el enlace público:</strong> Como obtuviste el cartel "Failed to publish app" en AI Studio, significa que el servidor de Google tuvo un micro-corte temporal. Para solucionarlo:
                      </p>
                      <ol className="list-decimal pl-4 space-y-1 text-[10.5px] text-zinc-350">
                        <li>Fuerza la recarga de esta pestaña de Google AI Studio en tu navegador para reactivar la sesión.</li>
                        <li>Haz clic en el botón azul <strong className="text-zinc-200">"Share / Compartir"</strong> en la esquina superior derecha de Google AI Studio.</li>
                        <li>Asegúrate de marcar la casilla para que la visualización sea pública y dale a guardar. Al completarse, ¡el enlace ya funcionará perfectamente en cualquier celular sin dar ningún error de página no encontrada!</li>
                      </ol>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between p-4 bg-zinc-900/60 rounded-[24px] border border-zinc-800 relative overflow-hidden">
                <div className="absolute top-0 right-0 w-24 h-24 bg-indigo-500/5 rounded-full blur-2xl pointer-events-none" />
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-indigo-400" />
                    <h4 className="font-bold text-zinc-100 font-display text-sm">Solicitudes Online Recibidas</h4>
                  </div>
                  <p className="text-xs text-zinc-400 leading-relaxed">
                    Inspecciona la documentación y aprueba las solicitudes de registro enviadas por los clientes. Los datos se autorellenarán de forma automática.
                  </p>
                </div>

                <div className="flex items-center justify-between mt-4 border-t border-zinc-800/80 pt-3">
                  <span className="text-2xl font-black text-indigo-400 font-mono flex items-center gap-2">
                    {requests.length}
                    {requests.length > 0 && <span className="w-2.5 h-2.5 rounded-full bg-indigo-500 animate-pulse" />}
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsRequestsModalOpen(true)}
                    className={`px-4.5 py-2.5 rounded-xl text-xs font-bold transition cursor-pointer active:scale-95 flex items-center gap-1.5 ${
                      requests.length > 0 
                        ? 'bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-600/25' 
                        : 'bg-zinc-800 hover:bg-zinc-700 text-zinc-400'
                    }`}
                  >
                    <span>Ver Solicitudes ({requests.length})</span>
                    {requests.length > 0 && <span className="bg-white text-indigo-600 text-[10px] px-1.5 py-0.5 rounded-full font-extrabold">{requests.length}</span>}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col xl:flex-row gap-4 justify-between items-stretch">
              {/* Search clients */}
              <div className="relative flex-1">
                <input
                  id="client-search-input"
                  type="text"
                  placeholder="Buscar por Nombre, DNI o Localidad..."
                  value={clientSearch}
                  onChange={(e) => setClientSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm text-zinc-100 placeholder-zinc-500"
                />
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 pointer-events-none" />
              </div>

              {/* Overdue Clients Quick Toggle Button */}
              <button
                type="button"
                onClick={() => setShowOnlyOverdue(!showOnlyOverdue)}
                className={`px-4 py-3 rounded-2xl text-xs font-bold transition flex items-center justify-center gap-2 active:scale-[0.98] shrink-0 cursor-pointer ${
                  showOnlyOverdue
                    ? 'bg-rose-600 text-white border border-rose-550 shadow-lg shadow-rose-500/15'
                    : 'bg-zinc-900 hover:bg-zinc-800 border border-zinc-850 text-rose-450 text-rose-400'
                }`}
                title="Filtrar por clientes que están pasado de fecha (tienen cuotas de préstamos vencidos)"
              >
                <AlertCircle className={`w-4 h-4 shrink-0 ${showOnlyOverdue ? 'text-white' : 'text-rose-400'}`} />
                <span>⚠️ Pasados de Fecha ({clients.filter(c => loans.some(l => l.clientId === c.id && l.status === 'overdue')).length})</span>
              </button>

              {/* Active Loans Clients Quick Toggle Button */}
              <button
                type="button"
                onClick={() => setShowOnlyWithActiveLoans(!showOnlyWithActiveLoans)}
                className={`px-4 py-3 rounded-2xl text-xs font-bold transition flex items-center justify-center gap-2 active:scale-[0.98] shrink-0 cursor-pointer ${
                  showOnlyWithActiveLoans
                    ? 'bg-emerald-600 text-white border border-emerald-555 shadow-lg shadow-emerald-500/15'
                    : 'bg-zinc-900 hover:bg-zinc-800 border border-zinc-850 text-emerald-400'
                }`}
                title="Filtrar por clientes que tienen préstamos activos"
              >
                <CheckCircle className={`w-4 h-4 shrink-0 ${showOnlyWithActiveLoans ? 'text-white' : 'text-emerald-400'}`} />
                <span>🟢 Préstamos Activos ({clients.filter(c => loans.some(l => l.clientId === c.id && l.status !== 'paid')).length})</span>
              </button>

              {/* Excel Import/Export Clients */}
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowImportClientsHelp(!showImportClientsHelp)}
                  className={`px-4 py-2.5 border rounded-2xl text-xs font-bold transition flex items-center justify-center gap-2 active:scale-95 cursor-pointer ${
                    showImportClientsHelp
                      ? 'bg-amber-500/10 border-amber-500/35 text-amber-400 font-bold'
                      : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-800 text-amber-400'
                  }`}
                  title="Ayuda / Descargar Plantilla Excel"
                >
                  <Info className="w-3.5 h-3.5" />
                  <span>¿Cómo importar?</span>
                </button>
                <button
                  type="button"
                  onClick={() => exportClientsToExcel(clients)}
                  className="px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-2xl text-xs font-bold transition flex items-center gap-2 active:scale-95"
                  title="Exportar Clientes a Excel"
                >
                  <Download className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Exportar Clientes (.xlsx)</span>
                </button>
                <label 
                  className="px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-2xl text-xs font-bold cursor-pointer transition flex items-center gap-2 active:scale-95"
                  title="Importar Clientes desde Excel"
                >
                  <Upload className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Importar Clientes (.xlsx)</span>
                  <input
                    type="file"
                    accept=".xlsx, .xls"
                    onChange={handleImportClients}
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            {showImportClientsHelp && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-zinc-900/90 border border-amber-500/30 p-6 rounded-[32px] space-y-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Info className="w-5 h-5 text-amber-500 shrink-0" />
                    <h3 className="text-zinc-100 font-bold font-display text-base">Guía de Importación de Clientes</h3>
                  </div>
                  <button 
                    onClick={() => setShowImportClientsHelp(false)}
                    className="text-zinc-500 hover:text-zinc-300 text-xs font-bold px-2 py-1 rounded"
                  >
                    ✕ Cerrar
                  </button>
                </div>
                <div className="text-zinc-300 text-sm leading-relaxed space-y-3">
                  <p>
                    Para importar tus clientes correctamente, puedes diseñar un archivo de Excel (.xlsx o .xls) con columnas para cada dato. Nuestro sistema ahora es <strong>flexible</strong> y reconoce distintos nombres de columnas (mayúsculas, minúsculas, con o sin tildes).
                  </p>
                  
                  <div className="overflow-x-auto bg-zinc-950/60 rounded-2xl border border-zinc-800 p-3">
                    <table className="w-full text-left text-xs text-zinc-400 border-collapse">
                      <thead>
                        <tr className="border-b border-zinc-850 text-zinc-300 text-left">
                          <th className="pb-2 font-bold px-2">Columna en Excel</th>
                          <th className="pb-2 font-bold px-2">Obligatorio</th>
                          <th className="pb-2 font-bold px-2">Variaciones aceptadas</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-850">
                        <tr>
                          <td className="py-2 px-2 text-zinc-200 font-mono">DNI</td>
                          <td className="py-2 px-3 text-rose-400 font-semibold">Sí</td>
                          <td className="py-2 px-2">DNI, dni, Documento, Nro Documento</td>
                        </tr>
                        <tr>
                          <td className="py-2 px-2 text-zinc-200 font-mono">Nombre</td>
                          <td className="py-2 px-3 text-rose-400 font-semibold">Sí</td>
                          <td className="py-2 px-2">Nombre, nombre, firstName, Name</td>
                        </tr>
                        <tr>
                          <td className="py-2 px-2 text-zinc-200 font-mono">Apellido</td>
                          <td className="py-2 px-3 text-rose-400 font-semibold">Sí</td>
                          <td className="py-2 px-2">Apellido, apellido, lastName, LastName</td>
                        </tr>
                        <tr>
                          <td className="py-2 px-2 text-zinc-200 font-mono">Teléfono</td>
                          <td className="py-2 px-3 text-zinc-500">No</td>
                          <td className="py-2 px-2">Teléfono, Celular, telefono, phone, Contacto</td>
                        </tr>
                        <tr>
                          <td className="py-2 px-2 text-zinc-200 font-mono">Email</td>
                          <td className="py-2 px-3 text-zinc-500">No</td>
                          <td className="py-2 px-2">Email, Correo, email, mail, correo</td>
                        </tr>
                        <tr>
                          <td className="py-2 px-2 text-zinc-200 font-mono">Dirección</td>
                          <td className="py-2 px-3 text-zinc-500">No</td>
                          <td className="py-2 px-2">Dirección, Direccion, Calle, address</td>
                        </tr>
                        <tr>
                          <td className="py-2 px-2 text-zinc-200 font-mono">Ciudad</td>
                          <td className="py-2 px-3 text-zinc-500">No</td>
                          <td className="py-2 px-2">Ciudad, Localidad, ciudad, city</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <p className="text-amber-400/90 text-xs flex items-center gap-1.5 bg-amber-500/5 p-3 rounded-xl border border-amber-500/10">
                    <span>💡 Tip: La forma más segura es descargar nuestra plantilla oficial prediseñada, rellenarla con tus datos y luego subirla desde este mismo portal.</span>
                  </p>
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={downloadClientsTemplate}
                    className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-zinc-950 rounded-2xl font-bold transition flex items-center gap-2 active:scale-95 text-xs shadow-lg shadow-amber-500/10 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-zinc-950" />
                    Descargar Plantilla Excel de Clientes (.xlsx)
                  </button>
                </div>
              </motion.div>
            )}

            {/* Grid list of clients */}
            {filteredClients.length === 0 ? (
              <div className="text-center p-16 bg-zinc-900 border border-zinc-800 rounded-[32px]">
                <div className="w-14 h-14 bg-zinc-800 rounded-full flex items-center justify-center mx-auto mb-4 text-zinc-600">
                  <Users className="w-7 h-7" />
                </div>
                <p className="text-zinc-400 font-medium text-sm">No se encontraron clientes registrados.</p>
                <button 
                  onClick={() => {
                    setClientToEdit(null);
                    setIsClientModalOpen(true);
                  }}
                  className="mt-4 px-4 py-2 bg-indigo-600 text-xs font-bold rounded-lg text-white"
                >
                  Registrar Primer Cliente
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredClients.map((client) => {
                  const clientLoans = loans.filter(l => l.clientId === client.id);
                  const clientActiveLoans = clientLoans.filter(l => l.status !== 'paid');
                  const clientTotalRemaining = clientLoans.reduce((sum, l) => sum + l.remainingAmount, 0);

                  return (
                    <div 
                      key={client.id}
                      className="bg-zinc-900 border border-zinc-800 rounded-[32px] p-6 hover:border-zinc-700 transition"
                    >
                      <div className="flex items-start justify-between gap-3 mb-4">
                        <div className="flex items-center gap-3 min-w-0">
                          {/* Client Avatar/Photo */}
                          <div className="w-12 h-12 rounded-2xl overflow-hidden bg-zinc-800 border border-zinc-750 shrink-0 flex items-center justify-center">
                            {client.avatarUrl ? (
                              <img 
                                src={client.avatarUrl} 
                                alt={`${client.firstName}`} 
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(client.firstName)}+${encodeURIComponent(client.lastName)}&background=random`;
                                }}
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center text-pink-300 font-bold bg-gradient-to-br from-indigo-500/20 to-pink-500/20 text-base">
                                {client.firstName[0].toUpperCase()}
                              </div>
                            )}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5 min-w-0 max-w-full">
                              <h3 className="font-bold text-zinc-100 text-base font-display whitespace-nowrap overflow-x-auto scrollbar-none max-w-full block pb-0.5">
                                {client.lastName}, {client.firstName}
                              </h3>
                              {clientLoans.some(l => l.status === 'overdue') && (
                                <span className="px-1.5 py-0.5 bg-rose-500/10 border border-rose-500/20 text-[9px] font-extrabold rounded text-rose-450 uppercase tracking-wider shrink-0 animate-pulse">
                                  Mora
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 text-xs text-zinc-500 mt-1">
                              <span className="font-mono bg-zinc-800 px-2 py-0.5 rounded text-[10px]">DNI: {client.dni}</span>
                              {client.city && <span className="truncate max-w-[100px]" title={client.city}>📍 {client.city}</span>}
                            </div>
                          </div>
                        </div>

                        {/* Dropdown or quick operators */}
                        <div className="flex gap-1.5 shrink-0 items-center">
                          <button
                            onClick={() => {
                              setClientToEdit(client);
                              setIsClientModalOpen(true);
                            }}
                            className="p-2 bg-zinc-800 hover:bg-zinc-700 hover:text-indigo-300 rounded-xl text-xs font-bold text-indigo-400 transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                            title="Editar Datos"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Editar</span>
                          </button>
                          <button
                            onClick={() => handleDeleteClient(client.id)}
                            className="p-2 bg-rose-500/10 hover:bg-rose-500/20 hover:text-rose-300 rounded-xl text-xs font-bold text-rose-400 transition flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                            title="Eliminar Cliente"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span className="hidden sm:inline">Eliminar</span>
                          </button>
                        </div>
                      </div>

                      {/* Info lines */}
                      <div className="space-y-2 py-3 border-t border-b border-zinc-800/80 text-xs text-zinc-400">
                        {client.phone && (
                          <div className="flex items-center gap-2">
                            <Phone className="w-3.5 h-3.5 text-zinc-500" />
                            <span>{client.phone}</span>
                          </div>
                        )}
                        {client.email && (
                          <div className="flex items-center gap-2">
                            <Mail className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                            <span className="truncate" title={client.email}>{client.email}</span>
                          </div>
                        )}
                        {client.address && (
                          <div className="flex items-center gap-2">
                            <MapPin className="w-3.5 h-3.5 text-zinc-500 truncate" />
                            <span className="truncate">{client.address}</span>
                          </div>
                        )}
                      </div>

                      {/* Loan aggregates */}
                      <div className="pt-4 flex justify-between items-center text-xs">
                        <div>
                          <span className="text-zinc-500 uppercase tracking-wider block text-[9px] font-bold">Activos / Totales</span>
                          <span className="font-bold text-zinc-200 mt-0.5 block">{clientActiveLoans.length} / {clientLoans.length} Préstamos</span>
                        </div>
                        <div className="text-right">
                          <span className="text-zinc-500 uppercase tracking-wider block text-[9px] font-bold">Saldo Deudor</span>
                          <span className={`font-mono font-bold text-sm block ${clientTotalRemaining > 0 ? 'text-amber-500' : 'text-zinc-400'}`}>
                            ${formatCurrency(clientTotalRemaining)}
                          </span>
                        </div>
                      </div>

                      {/* Debt Lookups Option */}
                      <div className="mt-4">
                        <button
                          onClick={() => setDebtCheckClient(client)}
                          className="w-full py-2.5 bg-amber-500/10 hover:bg-amber-500 hover:text-zinc-950 text-amber-500 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 border border-amber-500/20 active:scale-[0.98] cursor-pointer shadow-sm"
                        >
                          💸 Consultar ¿Cuánto Debe?
                        </button>
                      </div>

                      {/* Fast actions */}
                      <div className="flex flex-col sm:flex-row gap-2 mt-4">
                        <button
                          onClick={() => setExplorerClient(client)}
                          className="w-full sm:flex-1 py-2.5 bg-indigo-600/10 hover:bg-indigo-600 text-indigo-400 hover:text-white rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 border border-indigo-500/20"
                        >
                          📂 Ver Préstamos
                          <span className="bg-indigo-500/20 text-indigo-300 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold">
                            {clientLoans.length}
                          </span>
                        </button>
                        <button
                          onClick={() => {
                            setRequirementsInitialName(`${client.firstName} ${client.lastName}`);
                            setRequirementsInitialPhone(client.phone || '');
                            setIsRequirementsModalOpen(true);
                          }}
                          className="w-full sm:w-auto px-3 py-2.5 bg-zinc-800 hover:bg-zinc-750 text-zinc-300 hover:text-emerald-400 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 border border-zinc-750"
                          title="Enviar requisitos de préstamo"
                        >
                          <FileText className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Requisitos</span>
                        </button>
                        <button
                          onClick={() => {
                            setSelectedClientId(client.id);
                            setIsLoanModalOpen(true);
                          }}
                          className="w-full sm:w-auto px-3 py-2.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1"
                          title={`Prestar a ${client.firstName}`}
                        >
                          <Plus className="w-3.5 h-3.5 text-emerald-400" />
                          <span>Prestar</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* LOANS MANAGEMENT TAB */}
        {activeTab === 'loans' && (
          <div className="space-y-6">
            <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch">
              
              {/* Search loans */}
              <div className="relative flex-1">
                <input
                  id="loan-search-input"
                  type="text"
                  placeholder="Buscar préstamos por Cliente o DNI..."
                  value={loanSearch}
                  onChange={(e) => setLoanSearch(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 bg-zinc-900 border border-zinc-800 rounded-2xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm text-zinc-100 placeholder-zinc-500"
                />
                <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 pointer-events-none" />
              </div>

              {/* Filtering selector */}
              <div className="flex gap-1.5 p-1 bg-zinc-900 border border-zinc-800 rounded-2xl">
                <button
                  onClick={() => setLoanFilterStatus('all')}
                  className={`px-4 py-2 text-xs font-bold rounded-xl transition ${
                    loanFilterStatus === 'all' ? 'bg-zinc-800 text-white' : 'text-zinc-400'
                  }`}
                >
                  Todos
                </button>
                <button
                  onClick={() => setLoanFilterStatus('active')}
                  className={`px-4 py-2 text-xs font-bold rounded-xl transition ${
                    loanFilterStatus === 'active' ? 'bg-[#6366f1]/20 text-[#6366f1] border border-[#6366f1]/30' : 'text-zinc-400'
                  }`}
                >
                  Adeudados [Activos]
                </button>
                <button
                  onClick={() => setLoanFilterStatus('paid')}
                  className={`px-4 py-2 text-xs font-bold rounded-xl transition ${
                    loanFilterStatus === 'paid' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'text-zinc-400'
                  }`}
                >
                  Saldados
                </button>
                <button
                  onClick={() => setLoanFilterStatus('overdue')}
                  className={`px-4 py-2 text-xs font-bold rounded-xl transition ${
                    loanFilterStatus === 'overdue' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' : 'text-zinc-400'
                  }`}
                >
                  Vencidos
                </button>
              </div>
            </div>

            {/* Excel Actions Block for Loans */}
            <div className="flex flex-wrap gap-2 justify-end">
              <button
                type="button"
                onClick={() => setShowImportLoansHelp(!showImportLoansHelp)}
                className={`px-4 py-2.5 border rounded-2xl text-xs font-bold transition flex items-center justify-center gap-2 active:scale-95 cursor-pointer ${
                  showImportLoansHelp
                    ? 'bg-amber-500/10 border-amber-500/35 text-amber-400 font-bold'
                    : 'bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-amber-400'
                }`}
                title="Ayuda / Descargar Plantilla Excel"
              >
                <Info className="w-3.5 h-3.5" />
                <span>¿Cómo importar?</span>
              </button>
              <button
                type="button"
                onClick={() => exportLoansToExcel(loans)}
                className="px-4 py-2.5 bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 rounded-2xl text-xs font-bold transition flex items-center justify-center gap-2 active:scale-95"
                title="Exportar Préstamos a Excel"
              >
                <Download className="w-3.5 h-3.5 text-indigo-400" />
                <span>Exportar Préstamos (.xlsx)</span>
              </button>
              <label 
                className="px-4 py-2.5 bg-zinc-900 hover:bg-zinc-805 border border-zinc-800 text-zinc-300 rounded-2xl text-xs font-bold cursor-pointer transition flex items-center justify-center gap-2 active:scale-95"
                title="Importar Préstamos desde Excel"
              >
                <Upload className="w-3.5 h-3.5 text-emerald-400" />
                <span>Importar Préstamos (.xlsx)</span>
                <input
                  type="file"
                  accept=".xlsx, .xls"
                  onChange={handleImportLoans}
                  className="hidden"
                />
              </label>
            </div>

            {showImportLoansHelp && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-zinc-900/90 border border-amber-500/30 p-6 rounded-[32px] space-y-4 text-left"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Info className="w-5 h-5 text-amber-500 shrink-0" />
                    <h3 className="text-zinc-100 font-bold font-display text-base">Guía de Importación de Préstamos</h3>
                  </div>
                  <button 
                    onClick={() => setShowImportLoansHelp(false)}
                    className="text-zinc-500 hover:text-zinc-300 text-xs font-bold px-2 py-1 rounded"
                  >
                    ✕ Cerrar
                  </button>
                </div>
                <div className="text-zinc-300 text-sm leading-relaxed space-y-3">
                  <p>
                    Para poder importar préstamos, <strong>primero debes tener cargados tus clientes</strong> en el sistema. Cada préstamo se vinculará automáticamente con un cliente existente de acuerdo a su número de DNI.
                  </p>
                  
                  <div className="overflow-x-auto bg-zinc-950/60 rounded-2xl border border-zinc-800 p-3">
                    <table className="w-full text-left text-xs text-zinc-400 border-collapse">
                      <thead>
                        <tr className="border-b border-zinc-850 text-zinc-300 text-left">
                          <th className="pb-2 font-bold px-2">Columna en Excel</th>
                          <th className="pb-2 font-bold px-2">Obligatorio</th>
                          <th className="pb-2 font-bold px-2">Variaciones aceptadas</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-850">
                        <tr>
                          <td className="py-2 px-2 text-zinc-200 font-mono">DNI Cliente</td>
                          <td className="py-2 px-3 text-rose-400 font-semibold">Sí</td>
                          <td className="py-2 px-2">DNI Cliente, dni_cliente, dni cliente, Dni, DNI, dni, Documento Cliente</td>
                        </tr>
                        <tr>
                          <td className="py-2 px-2 text-zinc-200 font-mono">Monto Otorgado</td>
                          <td className="py-2 px-3 text-rose-400 font-semibold">Sí</td>
                          <td className="py-2 px-2">Monto Otorgado, monto, amount, Monto, credito, Crédito, monto otorgado</td>
                        </tr>
                        <tr>
                          <td className="py-2 px-2 text-zinc-200 font-mono">Cantidad Cuotas</td>
                          <td className="py-2 px-3 text-rose-400 font-semibold">Sí</td>
                          <td className="py-2 px-2">Cantidad Cuotas, cuotas, Plazo, Cuotas, cantidad cuotas</td>
                        </tr>
                        <tr>
                          <td className="py-2 px-2 text-zinc-200 font-mono">Tasa Interés (%)</td>
                          <td className="py-2 px-3 text-zinc-500">No (Def: 20%)</td>
                          <td className="py-2 px-2">Tasa Interés (%), interes, interestRate, Tasa, tasa, Interés (%)</td>
                        </tr>
                        <tr>
                          <td className="py-2 px-2 text-zinc-200 font-mono">Estado</td>
                          <td className="py-2 px-3 text-zinc-500">No</td>
                          <td className="py-2 px-2">Estado, status, estado (e.g. "Activo" o "Pagado")</td>
                        </tr>
                      </tbody>
                    </table>
                  </div>

                  <p className="text-amber-400/90 text-xs flex items-center gap-1.5 bg-amber-500/5 p-3 rounded-xl border border-amber-500/10">
                    <span>💡 Tip: La forma más segura es descargar la plantilla oficial, agregar tus préstamos usando los DNI de tus clientes ya registrados en SocioPrest, y luego subirla en esta sección.</span>
                  </p>
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={downloadLoansTemplate}
                    className="px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-zinc-950 rounded-2xl font-bold transition flex items-center gap-2 active:scale-95 text-xs shadow-lg shadow-amber-500/10 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-zinc-950" />
                    Descargar Plantilla Excel de Préstamos (.xlsx)
                  </button>
                </div>
              </motion.div>
            )}

            {/* Loans Table / list */}
            {filteredLoans.length === 0 ? (
              <div className="text-center p-16 bg-zinc-900 border border-zinc-800 rounded-[32px]">
                <div className="w-14 h-14 bg-zinc-800 rounded-full flex items-center justify-center mx-auto mb-4 text-zinc-600">
                  <Landmark className="w-7 h-7" />
                </div>
                <p className="text-zinc-400 font-medium text-sm">No se encontraron préstamos activos bajo estos filtros.</p>
                <button 
                  onClick={() => setIsLoanModalOpen(true)}
                  className="mt-4 px-4 py-2 bg-indigo-600 text-xs font-bold rounded-lg text-white"
                >
                  Otorgar Primer Préstamo
                </button>
              </div>
            ) : (
              <div className="bg-zinc-900 border border-zinc-800 rounded-[32px] overflow-hidden">
                <div className="divide-y divide-zinc-850">
                  {filteredLoans.map((loan) => {
                    const daysRemaining = l => {
                      const diff = l.dueDate.toDate().getTime() - Date.now();
                      return Math.ceil(diff / (1000 * 60 * 60 * 24));
                    };
                    const remainingDaysNum = daysRemaining(loan);
                    const clientForLoan = clients.find(c => c.id === loan.clientId);

                    return (
                      <div 
                        key={loan.id}
                        className="p-5 sm:p-6 flex flex-col gap-5 hover:bg-zinc-850/30 duration-150 transition group"
                      >
                        {/* Upper row: Avatar, Name and Details, statistics and progress gauge */}
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 w-full">
                          {/* Name and details */}
                          <div className="flex items-center gap-4 min-w-0 lg:flex-1">
                            <div className="relative w-12 h-12 shrink-0">
                              {/* Client Photo */}
                              <div className="w-full h-full rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 flex items-center justify-center">
                                {clientForLoan?.avatarUrl ? (
                                  <img 
                                    src={clientForLoan.avatarUrl} 
                                    alt="" 
                                    className="w-full h-full object-cover animate-fade-in" 
                                    referrerPolicy="no-referrer"
                                    onError={(e) => {
                                      (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(loan.clientName)}&background=random`;
                                    }}
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-pink-300 font-bold bg-gradient-to-br from-indigo-500/20 to-pink-500/20 text-sm">
                                    {loan.clientName?.[0] || '?'}
                                  </div>
                                )}
                              </div>
                              {/* Status Overlay Badge */}
                              <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center shadow-md">
                                {loan.status === 'paid' ? (
                                  <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                                ) : loan.status === 'overdue' ? (
                                  <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                                ) : (
                                  <Clock className="w-3.5 h-3.5 text-amber-500" />
                                )}
                              </div>
                            </div>
                            <div className="min-w-0 flex-1">
                              <h4 className="font-bold text-zinc-100 text-sm sm:text-base whitespace-nowrap md:whitespace-nowrap md:truncate overflow-x-auto md:overflow-hidden scrollbar-none pb-0.5 max-w-full block leading-none" title={loan.clientName}>{loan.clientName}</h4>
                              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                <span className="text-[10px] font-bold text-zinc-400 bg-zinc-800 px-2 py-0.5 rounded">DNI: {loan.clientDni}</span>
                                <span className="text-[10px] text-zinc-400 font-semibold font-mono">
                                  Vence: {loan.dueDate.toDate().toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' })}
                                </span>
                                {loan.status !== 'paid' && (
                                  <span className={`text-[10px] font-semibold ${
                                    remainingDaysNum < 0 ? 'text-rose-400 font-bold' : 'text-zinc-500'
                                  }`}>
                                    ({remainingDaysNum < 0 ? `Vencido` : `Faltan ${remainingDaysNum} d.`})
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Stats and micro progress gauge side by side or stacked */}
                          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5 sm:gap-8 lg:shrink-0 w-full lg:w-auto">
                            {/* Mid statistics: original amount and installments counts */}
                            <div className="grid grid-cols-3 gap-6 text-xs text-left min-w-[280px] w-full sm:w-auto">
                              <div>
                                <span className="text-zinc-500 text-[9px] uppercase tracking-wider font-bold">Monto Otorgado</span>
                                <div className="font-bold text-zinc-200 mt-0.5 font-mono">${formatCurrency(loan.amount)}</div>
                              </div>
                              <div>
                                <span className="text-zinc-500 text-[9px] uppercase tracking-wider font-bold">Cuotas Totales</span>
                                <div className="font-bold text-zinc-200 mt-0.5 font-mono">{loan.installmentsCount} cts. ({loan.interestRate}%)</div>
                              </div>
                              <div>
                                <span className="text-zinc-500 text-[9px] uppercase tracking-wider font-bold">Monto Pendiente</span>
                                <div className="font-bold text-amber-500 mt-0.5 font-mono">${formatCurrency(loan.remainingAmount)}</div>
                              </div>
                            </div>

                            {/* Progress micro gauge */}
                            <div className="text-left sm:text-right text-xs shrink-0 w-full sm:w-auto">
                              <div className="font-semibold text-zinc-200 font-mono">
                                ${formatCurrency(loan.totalPaid)} Cobrados ({((loan.totalPaid/loan.totalAmountToPay)*100).toFixed(0)}%)
                              </div>
                              <div className="h-1.5 w-full sm:w-24 bg-zinc-800 rounded-full mt-1 overflow-hidden sm:ml-auto">
                                <div className="h-full bg-emerald-500" style={{ width: `${Math.min((loan.totalPaid/loan.totalAmountToPay)*100, 100)}%` }} />
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Bottom Actions Row - Below the main info & stats, identical on mobile and desktop */}
                        <div className="border-t border-zinc-800/60 pt-4 flex flex-wrap items-center gap-2.5 w-full">
                          <button
                            onClick={() => setPromissoryNoteLoan(loan)}
                            className="px-3.5 py-2 bg-orange-600/10 hover:bg-orange-600 text-orange-400 hover:text-white border border-orange-500/20 rounded-xl text-xs font-bold transition flex items-center gap-1.5 active:scale-95 shrink-0 duration-150"
                            title="Ver, Compartir o Enviar Pagaré"
                          >
                            <FileText className="w-3.5 h-3.5 shrink-0" />
                            <span>Ver Pagaré</span>
                          </button>
                          <button
                            onClick={() => {
                              setLoanToEdit(loan);
                              setIsLoanModalOpen(true);
                            }}
                            className="px-3.5 py-2 bg-amber-600/10 hover:bg-amber-600 text-amber-400 hover:text-white border border-amber-500/20 rounded-xl text-xs font-bold transition flex items-center gap-1.5 active:scale-95 shrink-0 duration-150"
                            title="Editar Préstamo"
                          >
                            <Edit2 className="w-3.5 h-3.5 shrink-0" />
                            <span>Editar</span>
                          </button>
                          <button
                            onClick={() => {
                              setSelectedLoanId(loan.id);
                              setIsDetailsOpen(true);
                            }}
                            className="px-4 py-2 bg-indigo-600/10 hover:bg-indigo-600 text-indigo-400 hover:text-white border border-indigo-500/20 rounded-xl text-xs font-bold transition flex items-center gap-1.5 active:scale-95 shrink-0 duration-150"
                            title="Registrar Cobro"
                          >
                            <DollarSign className="w-3.5 h-3.5 shrink-0" />
                            <span>Registrar Pago</span>
                          </button>
                          <button
                            onClick={() => handleDeleteLoan(loan.id)}
                            className="px-3.5 py-2 bg-rose-600/10 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/20 hover:border-rose-500 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1.5 active:scale-95 duration-150 shrink-0 sm:ml-auto"
                            title="Borrar Préstamo"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Eliminar</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* COLLECTIONS VIEW BY MONTH */}
        {activeTab === 'collections' && (() => {
          const getMonthInstallments = () => {
            const result: {
              loan: Loan;
              client: Client | undefined;
              installment: Installment;
            }[] = [];

            loans.forEach(loan => {
              loan.installments.forEach(inst => {
                const dueDate = inst.dueDate.toDate();
                if (dueDate.getMonth() === selectedMonth && dueDate.getFullYear() === selectedYear) {
                  const clientObj = clients.find(c => c.id === loan.clientId);
                  result.push({
                    loan,
                    client: clientObj,
                    installment: inst
                  });
                }
              });
            });

            // Sort by day ascending
            return result.sort((a, b) => a.installment.dueDate.toMillis() - b.installment.dueDate.toMillis());
          };

          const getMonthInstallmentsGrouped = () => {
            const groups: { [clientId: string]: {
              clientId: string;
              clientName: string;
              clientDni: string;
              client: Client | undefined;
              totalAmount: number;
              totalPaid: number;
              installmentsCount: number;
              installments: { loan: Loan; installment: Installment }[];
            } } = {};

            loans.forEach(loan => {
              loan.installments.forEach(inst => {
                const dueDate = inst.dueDate.toDate();
                if (dueDate.getMonth() === selectedMonth && dueDate.getFullYear() === selectedYear) {
                  const clientId = loan.clientId;
                  const clientObj = clients.find(c => c.id === clientId);
                  
                  if (!groups[clientId]) {
                    groups[clientId] = {
                      clientId,
                      clientName: loan.clientName || (clientObj ? `${clientObj.lastName}, ${clientObj.firstName}` : 'Cliente Desconocido'),
                      clientDni: loan.clientDni || clientObj?.dni || '',
                      client: clientObj,
                      totalAmount: 0,
                      totalPaid: 0,
                      installmentsCount: 0,
                      installments: []
                    };
                  }
                  
                  groups[clientId].totalAmount += inst.amount;
                  groups[clientId].totalPaid += inst.paidAmount;
                  groups[clientId].installmentsCount += 1;
                  groups[clientId].installments.push({
                    loan,
                    installment: inst
                  });
                }
              });
            });

            return Object.values(groups).sort((a, b) => a.clientName.localeCompare(b.clientName));
          };

          const getInstallmentCountForMonth = (monthIndex: number, year: number) => {
            let count = 0;
            loans.forEach(loan => {
              loan.installments.forEach(inst => {
                const dueDate = inst.dueDate.toDate();
                if (dueDate.getMonth() === monthIndex && dueDate.getFullYear() === year) {
                  count++;
                }
              });
            });
            return count;
          };

          const getInstallmentCountForYear = (yearNum: number) => {
            let count = 0;
            loans.forEach(loan => {
              loan.installments.forEach(inst => {
                const dueDate = inst.dueDate.toDate();
                if (dueDate.getFullYear() === yearNum) {
                  count++;
                }
              });
            });
            return count;
          };

          const getCombinedInstallments = () => {
            const result: {
              loan: Loan;
              client: Client | undefined;
              installment: Installment;
            }[] = [];

            loans.forEach(loan => {
              if (loan.status === 'paid') return;
              loan.installments.forEach(inst => {
                const isPaid = inst.status === 'paid' || (inst.amount - inst.paidAmount) <= 0.05;
                if (!isPaid) {
                  const clientObj = clients.find(c => c.id === loan.clientId);
                  result.push({
                    loan,
                    client: clientObj,
                    installment: inst
                  });
                }
              });
            });

            return result.sort((a, b) => a.installment.dueDate.toMillis() - b.installment.dueDate.toMillis());
          };

          const getCombinedInstallmentsGrouped = () => {
            const groups: { [clientId: string]: {
              clientId: string;
              clientName: string;
              clientDni: string;
              client: Client | undefined;
              totalAmount: number;
              totalPaid: number;
              installmentsCount: number;
              installments: { loan: Loan; installment: Installment }[];
            } } = {};

            loans.forEach(loan => {
              if (loan.status === 'paid') return;
              loan.installments.forEach(inst => {
                const isPaid = inst.status === 'paid' || (inst.amount - inst.paidAmount) <= 0.05;
                if (!isPaid) {
                  const clientId = loan.clientId;
                  const clientObj = clients.find(c => c.id === clientId);
                  
                  if (!groups[clientId]) {
                    groups[clientId] = {
                      clientId,
                      clientName: loan.clientName || (clientObj ? `${clientObj.lastName}, ${clientObj.firstName}` : 'Cliente Desconocido'),
                      clientDni: loan.clientDni || clientObj?.dni || '',
                      client: clientObj,
                      totalAmount: 0,
                      totalPaid: 0,
                      installmentsCount: 0,
                      installments: []
                    };
                  }
                  
                  groups[clientId].totalAmount += inst.amount;
                  groups[clientId].totalPaid += inst.paidAmount;
                  groups[clientId].installmentsCount += 1;
                  groups[clientId].installments.push({
                    loan,
                    installment: inst
                  });
                }
              });
            });

            return Object.values(groups).sort((a, b) => a.clientName.localeCompare(b.clientName));
          };

          const isTotalMode = collectionsCombinedMode === 'total';

          const rawMonthlyInstallments = isTotalMode ? getCombinedInstallments() : getMonthInstallments();
          const rawGroupedInstallments = isTotalMode ? getCombinedInstallmentsGrouped() : getMonthInstallmentsGrouped();

          const monthlyInstallments = showOnlyDebtors 
            ? rawMonthlyInstallments.filter(item => item.installment.status !== 'paid' && (item.installment.amount - item.installment.paidAmount) > 0.05)
            : rawMonthlyInstallments;

          const groupedInstallments = showOnlyDebtors
            ? rawGroupedInstallments
                .map(group => {
                  const pendingInsts = group.installments.filter(item => item.installment.status !== 'paid' && (item.installment.amount - item.installment.paidAmount) > 0.05);
                  const totalPendingAmount = pendingInsts.reduce((sum, item) => sum + item.installment.amount, 0);
                  const totalPendingPaid = pendingInsts.reduce((sum, item) => sum + item.installment.paidAmount, 0);
                  return {
                    ...group,
                    totalAmount: totalPendingAmount,
                    totalPaid: totalPendingPaid,
                    installmentsCount: pendingInsts.length,
                    installments: pendingInsts
                  };
                })
                .filter(group => group.installments.length > 0)
            : rawGroupedInstallments;

          const cleanedSearch = collectionsSearch.trim().toLowerCase();
          const filteredGroupedInstallments = cleanedSearch 
            ? groupedInstallments.filter(group => 
                group.clientName.toLowerCase().includes(cleanedSearch) || 
                group.clientDni.includes(cleanedSearch)
              )
            : groupedInstallments;

          const filteredMonthlyInstallments = cleanedSearch
            ? monthlyInstallments.filter(item => 
                item.loan.clientName.toLowerCase().includes(cleanedSearch) || 
                item.loan.clientDni.includes(cleanedSearch)
              )
            : monthlyInstallments;

          // Stats ribbon can update dynamically if search is active
          const ribbonInstallments = cleanedSearch ? filteredMonthlyInstallments : monthlyInstallments;
          const monthlyPlanned = ribbonInstallments.reduce((sum, item) => sum + item.installment.amount, 0);
          const monthlyCollected = ribbonInstallments.reduce((sum, item) => sum + item.installment.paidAmount, 0);
          const monthlyPending = Math.max(0, monthlyPlanned - monthlyCollected);

          // Calculate exact pending installments and who owes them (quienes y cuantos)
          const pendingInstallmentsArray = (cleanedSearch ? filteredMonthlyInstallments : monthlyInstallments).filter(item => {
            const isPaid = item.installment.status === 'paid' || (item.installment.amount - item.installment.paidAmount) <= 0.05;
            return !isPaid;
          });

          const totalPendingCount = pendingInstallmentsArray.length;
          const totalPendingClientsMap = new Map<string, {
            clientId: string;
            clientName: string;
            clientDni: string;
            client: Client | undefined;
            pendingAmount: number;
            pendingCount: number;
            installments: Array<{
              number: number;
              total: number;
              amount: number;
              paidAmount: number;
              remaining: number;
              loanId: string;
            }>;
          }>();

          pendingInstallmentsArray.forEach(item => {
            const clientId = item.loan.clientId;
            const clientName = item.loan.clientName || (item.client ? `${item.client.lastName}, ${item.client.firstName}` : 'Cliente Desconocido');
            const clientDni = item.loan.clientDni || item.client?.dni || '';
            const remaining = Math.max(0, item.installment.amount - item.installment.paidAmount);
            
            if (!totalPendingClientsMap.has(clientId)) {
              totalPendingClientsMap.set(clientId, {
                clientId,
                clientName,
                clientDni,
                client: item.client,
                pendingAmount: 0,
                pendingCount: 0,
                installments: []
              });
            }
            const exist = totalPendingClientsMap.get(clientId)!;
            exist.pendingAmount += remaining;
            exist.pendingCount += 1;
            exist.installments.push({
              number: item.installment.number,
              total: item.loan.installmentsCount,
              amount: item.installment.amount,
              paidAmount: item.installment.paidAmount,
              remaining: remaining,
              loanId: item.loan.id
            });
          });

          const totalPendingClientsArray = Array.from(totalPendingClientsMap.values());
          const totalPendingSum = pendingInstallmentsArray.reduce((sum, item) => sum + Math.max(0, item.installment.amount - item.installment.paidAmount), 0);

          return (
            <div className="space-y-6 font-sans">
              {/* Filter controls */}
              <div className="flex flex-col xl:flex-row gap-4 bg-zinc-900 border border-zinc-800 p-6 rounded-[32px] justify-between xl:items-center">
                <div className="flex items-center gap-3">
                  <Calendar className="w-5 h-5 text-indigo-400 shrink-0" />
                  <div>
                    <h4 className="font-bold text-zinc-100 text-sm font-display">
                      {isTotalMode ? "Deuda Unificada de Clientes" : "Cobranzas Mensuales"}
                    </h4>
                    <p className="text-xs text-zinc-500 font-medium">
                      {isTotalMode 
                        ? "Muestra el total consolidado sumando todos los préstamos activos y cuotas adeudadas de cada cliente." 
                        : "Muestra las cuotas programadas para vencer en el mes seleccionado."}
                    </p>
                  </div>
                </div>
                
                <div className="flex flex-wrap xl:flex-nowrap gap-3 items-center w-full xl:w-auto">
                  {/* Consolidation mode switcher */}
                  <div className="flex bg-zinc-950 p-1 border border-zinc-800 rounded-xl w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => setCollectionsCombinedMode('total')}
                      className={`flex-1 sm:flex-initial px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
                        collectionsCombinedMode === 'total' 
                          ? 'bg-amber-500/10 text-amber-400 font-bold border border-amber-500/20' 
                          : 'text-zinc-500 hover:text-zinc-300 font-medium'
                      }`}
                      title="Suma todos los préstamos y cuotas de cada cliente en un único total consolidado."
                    >
                      💼 Sumar Todo
                    </button>
                    <button
                      type="button"
                      onClick={() => setCollectionsCombinedMode('month')}
                      className={`flex-1 sm:flex-initial px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
                        collectionsCombinedMode === 'month' 
                          ? 'bg-zinc-800 text-indigo-300 font-bold' 
                          : 'text-zinc-500 hover:text-zinc-300 font-medium'
                      }`}
                      title="Filtra y muestra solamente las cuotas del mes seleccionado."
                    >
                      📅 Filtrar por Mes
                    </button>
                  </div>

                  {/* View Mode Toggle */}
                  <div className="flex bg-zinc-950 p-1 border border-zinc-800 rounded-xl w-full sm:w-auto">
                    <button
                      type="button"
                      onClick={() => setCollectionsViewMode('grouped')}
                      className={`flex-1 sm:flex-initial px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
                        collectionsViewMode === 'grouped' 
                          ? 'bg-zinc-800 text-indigo-300 shadow-md shadow-zinc-950/20' 
                          : 'text-zinc-500 hover:text-zinc-300 font-medium'
                      }`}
                    >
                      👥 Agrupar Clientes
                    </button>
                    <button
                      type="button"
                      onClick={() => setCollectionsViewMode('detailed')}
                      className={`flex-1 sm:flex-initial px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all ${
                        collectionsViewMode === 'detailed' 
                          ? 'bg-zinc-800 text-indigo-300 shadow-md shadow-zinc-950/20' 
                          : 'text-zinc-500 hover:text-zinc-300 font-medium'
                      }`}
                    >
                      📄 Ver Detalle
                    </button>
                  </div>

                  {/* Debtors Toggle Button */}
                  <button
                    type="button"
                    onClick={() => setShowOnlyDebtors(!showOnlyDebtors)}
                    className={`px-3.5 py-2 text-xs font-bold rounded-xl border transition-all flex items-center justify-center gap-2 cursor-pointer w-full sm:w-auto shrink-0 ${
                      showOnlyDebtors 
                        ? 'bg-rose-500/10 border-rose-500/35 text-rose-455 shadow-md shadow-rose-500/5' 
                        : 'bg-zinc-950 hover:bg-zinc-900 text-zinc-400 border-zinc-700/60'
                    }`}
                  >
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    <span>⚠️ Solo Pendientes {showOnlyDebtors ? '(Activo)' : ''}</span>
                  </button>

                  {/* Custom Month Selector Popover - Only visible in Month mode */}
                  {!isTotalMode ? (
                    <div className="relative flex-1 sm:w-44 z-30">
                      <button
                        type="button"
                        onClick={() => {
                          setIsMonthPickerOpen(!isMonthPickerOpen);
                          setIsYearPickerOpen(false);
                        }}
                        className="w-full px-4 py-2 bg-zinc-805 border border-zinc-700/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm text-zinc-100 font-bold flex items-center justify-between cursor-pointer transition-colors hover:border-zinc-500"
                      >
                        <span className="truncate">{MONTH_NAMES[selectedMonth]}</span>
                        <ChevronDown className={`w-4 h-4 ml-2 text-zinc-400 shrink-0 transition-transform duration-200 ${isMonthPickerOpen ? 'rotate-180' : ''}`} />
                      </button>
                      
                      <AnimatePresence>
                        {isMonthPickerOpen && (
                          <>
                            <div className="fixed inset-0 z-10" onClick={() => setIsMonthPickerOpen(false)} />
                            <motion.div
                              initial={{ opacity: 0, y: 8, scale: 0.95 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: 8, scale: 0.95 }}
                              transition={{ duration: 0.15, ease: 'easeOut' }}
                              className="absolute left-0 mt-2 min-w-[280px] sm:min-w-[320px] bg-zinc-950 border border-zinc-800 rounded-2xl shadow-xl z-20 p-3.5"
                            >
                              <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2.5 px-1 flex items-center justify-between">
                                <span>Seleccionar Mes</span>
                                <span className="font-mono text-indigo-400">{selectedYear}</span>
                              </div>
                              <div className="grid grid-cols-3 gap-1.5">
                                {MONTH_NAMES.map((name, i) => {
                                  const count = getInstallmentCountForMonth(i, selectedYear);
                                  const isSelected = selectedMonth === i;
                                  return (
                                    <button
                                      key={i}
                                      type="button"
                                      onClick={() => {
                                        setSelectedMonth(i);
                                        setIsMonthPickerOpen(false);
                                      }}
                                      className={`py-2 px-1.5 rounded-xl text-center transition active:scale-95 flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
                                        isSelected
                                          ? 'bg-indigo-600 text-white font-bold'
                                          : 'bg-zinc-900 border border-zinc-850 hover:bg-zinc-855 text-zinc-200 font-semibold'
                                      }`}
                                    >
                                      <span className="text-xs">{name}</span>
                                      {count > 0 && (
                                        <span className={`text-[8px] px-1.5 py-0.2 rounded font-mono font-bold leading-normal ${
                                          isSelected
                                            ? 'bg-indigo-500 text-white'
                                            : 'bg-zinc-950 text-indigo-300 border border-zinc-850'
                                        }`}>
                                          {count}
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </motion.div>
                          </>
                        )}
                      </AnimatePresence>
                    </div>
                  ) : (
                    <div className="hidden sm:flex px-4 py-2 bg-amber-500/10 border border-amber-500/20 text-amber-400 font-bold text-xs rounded-xl items-center gap-1.5">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                      </span>
                      <span>Deudas Consolidadas</span>
                    </div>
                  )}

                  {/* Custom Year Selector Popover */}
                  {!isTotalMode && (
                    <div className="relative w-28 z-30 font-sans">
                      <button
                        type="button"
                        onClick={() => {
                          setIsYearPickerOpen(!isYearPickerOpen);
                          setIsMonthPickerOpen(false);
                        }}
                        className="w-full px-4 py-2 bg-zinc-805 border border-zinc-700/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500/40 text-sm text-zinc-100 font-bold font-mono flex items-center justify-between cursor-pointer transition-colors hover:border-zinc-500"
                      >
                        <span>{selectedYear}</span>
                        <ChevronDown className={`w-4 h-4 ml-1 text-zinc-400 shrink-0 transition-transform duration-200 ${isYearPickerOpen ? 'rotate-180' : ''}`} />
                      </button>

                      <AnimatePresence>
                        {isYearPickerOpen && (
                          <>
                            <div className="fixed inset-0 z-10" onClick={() => setIsYearPickerOpen(false)} />
                            <motion.div
                              initial={{ opacity: 0, y: 8, scale: 0.95 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: 8, scale: 0.95 }}
                              transition={{ duration: 0.15, ease: 'easeOut' }}
                              className="absolute right-0 mt-2 w-36 bg-zinc-950 border border-zinc-800 rounded-2xl shadow-xl z-20 p-2.5 font-sans"
                            >
                              <div className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest mb-2 px-1 text-center">
                                Seleccionar Año
                              </div>
                              <div className="flex flex-col gap-1">
                                {[2024, 2025, 2026, 2027, 2028].map(yr => {
                                  const count = getInstallmentCountForYear(yr);
                                  const isSelected = selectedYear === yr;
                                  return (
                                    <button
                                      key={yr}
                                      type="button"
                                      onClick={() => {
                                        setSelectedYear(yr);
                                        setIsYearPickerOpen(false);
                                      }}
                                      className={`py-2 px-3 rounded-lg text-left font-mono font-bold text-xs flex justify-between items-center transition active:scale-95 cursor-pointer ${
                                        isSelected
                                          ? 'bg-indigo-600 text-white font-bold'
                                          : 'bg-zinc-900 border border-zinc-850 hover:bg-zinc-855 text-zinc-200'
                                      }`}
                                    >
                                      <span>{yr}</span>
                                      {count > 0 && (
                                        <span className={`text-[8px] px-1 py-0.2 rounded font-mono font-bold leading-normal ${
                                          isSelected
                                            ? 'bg-indigo-500 text-white'
                                            : 'bg-zinc-950 text-indigo-300 border border-zinc-850'
                                        }`}>
                                          {count}
                                        </span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            </motion.div>
                          </>
                        )}
                      </AnimatePresence>
                    </div>
                  )}
                </div>
              </div>

              {/* Búsqueda de clientes en Cobranzas */}
              <div className="relative font-sans bg-zinc-900 border border-zinc-800 p-4 rounded-[24px] focus-within:border-indigo-500/50 transition-colors duration-150">
                <span className="text-[10px] text-zinc-400 font-bold uppercase tracking-wider block mb-2 px-1">
                  🔍 Buscar Cliente en esta Sección
                </span>
                <div className="relative">
                  <input
                    type="text"
                    placeholder="Escribe el nombre, apellido o DNI del cliente..."
                    value={collectionsSearch}
                    onChange={(e) => setCollectionsSearch(e.target.value)}
                    className="w-full bg-zinc-950 text-zinc-100 placeholder-zinc-500 font-bold text-xs sm:text-sm pl-11 pr-24 py-3 rounded-xl border border-zinc-800 focus:border-indigo-650 focus:outline-none focus:ring-1 focus:ring-indigo-500/45 hover:border-zinc-700 transition"
                  />
                  <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500 pointer-events-none" />
                  {collectionsSearch && (
                    <button
                      type="button"
                      onClick={() => setCollectionsSearch('')}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[10px] font-bold text-zinc-400 bg-zinc-850 hover:bg-zinc-800 px-3 py-1.5 rounded-lg border border-zinc-800 hover:text-white transition cursor-pointer"
                    >
                      Limpiar
                    </button>
                  )}
                </div>
              </div>

              {/* Stats ribbon */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
                <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-[32px]">
                  <span className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider block">
                    {isTotalMode ? "Deuda Planificada (Cuotas Activas)" : `Cobros Planificados (${MONTH_NAMES[selectedMonth]})`}
                  </span>
                  <span className="font-bold font-mono text-2xl text-zinc-100 mt-2 block">${formatCurrency(monthlyPlanned)}</span>
                </div>
                <div className="bg-zinc-905 border border-zinc-800 p-6 rounded-[32px]">
                  <span className="text-[10px] text-emerald-500 font-bold uppercase tracking-wider block">
                    {isTotalMode ? "Cobrado (Cuotas Activas)" : "Cobros Realizados"}
                  </span>
                  <span className="font-bold font-mono text-2xl text-emerald-400 mt-2 block">${formatCurrency(monthlyCollected)}</span>
                </div>
                <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-[32px]">
                  <span className="text-[10px] text-amber-500 font-bold uppercase tracking-wider block">
                    {isTotalMode ? "Total Restante Unificado" : "Cobros Pendientes"}
                  </span>
                  <span className="font-bold font-mono text-2xl text-amber-500 mt-2 block">${formatCurrency(monthlyPending)}</span>
                </div>
              </div>

              {/* Detailed view of who owes and how many cuotas (quiénes y cuántos) */}
              <div className="bg-zinc-900 border border-zinc-800 rounded-[32px] p-6 space-y-5 relative overflow-hidden shadow-xl shadow-zinc-950/20 font-sans">
                <div className="absolute inset-0 bg-gradient-to-tr from-amber-500/5 via-transparent to-transparent opacity-40 pointer-events-none" />
                
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-zinc-850 relative z-10">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex items-center justify-center text-amber-500">
                      <AlertCircle className="w-5 h-5 animate-pulse" />
                    </div>
                    <div>
                      <h3 className="font-bold text-zinc-100 text-sm sm:text-base font-display flex items-center gap-2">
                        📋 Cobros Pendientes: ¿Quiénes y Cuántos?
                      </h3>
                      <p className="text-xs text-zinc-500 font-medium font-sans">
                        Identifica rápidamente qué clientes registran saldos pendientes en este período y qué cuotas deben.
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="bg-zinc-950/90 px-3 py-1.5 rounded-xl border border-zinc-850 font-mono text-[10px] text-zinc-400 font-bold flex items-center gap-1">
                      <span className="font-sans">Cuotas:</span>
                      <span className="text-amber-500">{totalPendingCount}</span>
                    </div>
                    <div className="bg-zinc-950/90 px-3 py-1.5 rounded-xl border border-zinc-850 font-mono text-[10px] text-zinc-400 font-bold flex items-center gap-1">
                      <span className="font-sans">Personas:</span>
                      <span className="text-amber-500">{totalPendingClientsArray.length}</span>
                    </div>
                    <div className="bg-amber-500/10 px-3.5 py-1.5 rounded-xl border border-amber-500/25 font-mono text-[11px] text-amber-400 font-black flex items-center gap-1.5 shadow-lg shadow-amber-500/5">
                      <span className="font-sans font-bold text-zinc-350">Total Adeudado:</span>
                      <span>${formatCurrency(totalPendingSum)} ARS</span>
                    </div>
                  </div>
                </div>

                {totalPendingCount === 0 ? (
                  <div className="text-zinc-500 text-xs py-4 text-center font-medium relative z-10">
                    🎉 ¡Al día! Todos los cobros han sido realizados con éxito en este período.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 relative z-10">
                    {totalPendingClientsArray.map((pendingClient) => (
                      <div 
                        key={pendingClient.clientId || pendingClient.clientDni}
                        className="bg-zinc-950/40 hover:bg-zinc-950/90 border border-zinc-850 hover:border-amber-500/30 p-4 rounded-[22px] transition duration-200 flex flex-col justify-between hover:shadow-lg hover:shadow-amber-500/5 group"
                      >
                        <div>
                          <div className="flex justify-between items-start gap-2">
                            <h4 className="font-extrabold text-xs text-zinc-200 group-hover:text-white transition line-clamp-1 font-display">
                              {pendingClient.clientName}
                            </h4>
                            <span className="text-[9px] bg-amber-500/10 text-amber-500 border border-amber-500/20 font-black font-mono px-2 py-0.5 rounded-lg shrink-0">
                              {pendingClient.pendingCount} {pendingClient.pendingCount === 1 ? 'CUOTA' : 'CUOTAS'}
                            </span>
                          </div>
                          <span className="text-[10px] font-mono text-zinc-500 block mt-1 hover:text-zinc-400 transition">
                            DNI: {pendingClient.clientDni || '---'}
                          </span>

                          {/* List of specific unpaid installments */}
                          <div className="mt-3.5 space-y-1.5">
                            <span className="text-[9px] uppercase font-bold text-zinc-500 tracking-wider block px-1">
                              Cuotas en Mora de este Mes:
                            </span>
                            <div className="space-y-1 max-h-[140px] overflow-y-auto pr-1">
                              {pendingClient.installments.map((inst, idx) => (
                                <div 
                                  key={idx} 
                                  className="flex justify-between items-center text-[10px] bg-zinc-950/85 px-2.5 py-1.5 rounded-xl border border-zinc-900"
                                >
                                  <span className="text-zinc-400 font-bold flex items-center gap-1 font-sans">
                                    📌 Cuota {inst.number}/{inst.total}
                                  </span>
                                  <span className="font-mono font-extrabold text-amber-500">
                                    ${formatCurrency(inst.remaining)}
                                  </span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>

                        <div className="mt-4 pt-3 border-t border-zinc-850/60 flex items-center justify-between gap-2">
                          <div>
                            <span className="text-[8px] uppercase tracking-wider text-zinc-500 font-bold block">Suma Pendiente</span>
                            <span className="font-black font-mono text-sm text-amber-400">
                              ${formatCurrency(pendingClient.pendingAmount)}
                            </span>
                          </div>

                          <button
                            onClick={() => {
                              const targetClient = pendingClient.client || {
                                id: pendingClient.clientId,
                                firstName: pendingClient.clientName.split(', ')[1] || pendingClient.clientName,
                                lastName: pendingClient.clientName.split(', ')[0] || '',
                                dni: pendingClient.clientDni,
                                phone: '',
                                email: '',
                                address: '',
                                city: '',
                                createdAt: Timestamp.now(),
                                createdBy: user.uid
                              };
                              setDebtCheckClient(targetClient);
                            }}
                            className="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500 text-amber-500 hover:text-zinc-950 rounded-xl text-[10px] font-extrabold transition-all flex items-center gap-1 border border-amber-500/20 hover:border-amber-400 active:scale-95 cursor-pointer"
                          >
                            <DollarSign className="w-3 h-3" />
                            <span>¿Cuánto Debe?</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Installments table */}
              {monthlyInstallments.length === 0 ? (
                <div className="text-center p-16 bg-zinc-900 border border-zinc-800 rounded-[32px]">
                  <div className="w-14 h-14 bg-zinc-800 rounded-full flex items-center justify-center mx-auto mb-4 text-zinc-500">
                    <Clock className="w-7 h-7" />
                  </div>
                  <p className="text-zinc-400 font-medium text-sm">
                    {isTotalMode 
                      ? "No se registraron préstamos activos o cuotas pendientes de cobro." 
                      : `No hay cuotas programadas para vencer en ${MONTH_NAMES[selectedMonth]} del ${selectedYear}.`}
                  </p>
                </div>
              ) : (collectionsViewMode === 'grouped' ? filteredGroupedInstallments : filteredMonthlyInstallments).length === 0 ? (
                <div className="text-center p-16 bg-zinc-900 border border-zinc-800 rounded-[32px]">
                  <div className="w-14 h-14 bg-zinc-800 rounded-full flex items-center justify-center mx-auto mb-4 text-amber-500 animate-pulse">
                    <Search className="w-7 h-7" />
                  </div>
                  <p className="text-zinc-400 font-bold text-sm">
                    No se encontraron resultados para "{collectionsSearch}"
                  </p>
                  <p className="text-zinc-500 text-xs mt-1">
                    Prueba modificando el texto de búsqueda o limpiándolo para ver todos los clientes de este mes.
                  </p>
                  <button
                    onClick={() => setCollectionsSearch('')}
                    className="mt-4 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl transition cursor-pointer active:scale-95"
                  >
                    Limpiar Búsqueda
                  </button>
                </div>
              ) : collectionsViewMode === 'grouped' ? (
                <div className="bg-zinc-900 border border-zinc-800 rounded-[32px] overflow-hidden">
                  <div className="divide-y divide-zinc-850">
                    {filteredGroupedInstallments.map((group) => {
                      const remaining = Math.max(0, group.totalAmount - group.totalPaid);
                      
                      return (
                        <div 
                          key={group.clientId}
                          className="p-5 sm:p-6 flex flex-col md:grid md:grid-cols-12 md:items-center gap-4 md:gap-6 hover:bg-zinc-850/20 transition-all duration-150"
                        >
                          {/* Client details */}
                          <div className="flex items-center gap-4 min-w-0 md:col-span-4 lg:col-span-4">
                            {/* Client Photo */}
                            <div className="relative w-12 h-12 shrink-0">
                              <div className="w-full h-full rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 flex items-center justify-center animate-fade-in">
                                {group.client?.avatarUrl ? (
                                  <img 
                                    src={group.client.avatarUrl} 
                                    alt="" 
                                    className="w-full h-full object-cover" 
                                    referrerPolicy="no-referrer"
                                    onError={(e) => {
                                      (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(group.clientName)}&background=random`;
                                    }}
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-pink-300 font-bold bg-gradient-to-br from-indigo-500/20 to-pink-500/20 text-sm">
                                    {group.clientName?.[0] || '?'}
                                  </div>
                                )}
                              </div>
                              <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center shadow-md">
                                {remaining <= 0.05 ? (
                                  <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                                ) : (
                                  <Clock className="w-3.5 h-3.5 text-amber-500" />
                                )}
                              </div>
                            </div>

                            <div className="min-w-0 flex-1">
                              <h4 className="font-bold text-zinc-100 text-sm sm:text-base whitespace-nowrap md:whitespace-nowrap md:truncate overflow-x-auto md:overflow-hidden scrollbar-none pb-0.5 max-w-full block leading-none" title={group.clientName}>{group.clientName}</h4>
                              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                <span className="text-[9px] font-bold text-zinc-400 bg-zinc-850 px-2 py-0.5 rounded">
                                  DNI: {group.clientDni}
                                </span>
                                <span className="text-[10px] text-zinc-400 font-semibold font-mono">
                                  {group.installmentsCount} {group.installmentsCount === 1 ? 'cuota' : 'cuotas'} este mes
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Cumulative amounts details */}
                          <div className="grid grid-cols-3 gap-6 text-xs text-left md:text-center shrink-0 md:col-span-4 lg:col-span-4 md:grid-cols-3 py-3 md:py-0 border-t border-b border-zinc-800/40 md:border-none">
                            <div>
                              <span className="text-zinc-500 text-[8px] uppercase tracking-wider font-bold">Total Mensual</span>
                              <div className="font-bold text-zinc-200 mt-0.5 font-mono">${formatCurrency(group.totalAmount)}</div>
                            </div>
                            <div>
                              <span className="text-zinc-500 text-[8px] uppercase tracking-wider font-bold">Cobrado</span>
                              <div className="font-bold text-emerald-400 mt-0.5 font-mono">${formatCurrency(group.totalPaid)}</div>
                            </div>
                            <div>
                              <span className="text-zinc-500 text-[8px] uppercase tracking-wider font-bold">Falta</span>
                              <div className={`font-bold mt-0.5 font-mono ${remaining > 0 ? 'text-amber-500' : 'text-zinc-400'}`}>
                                ${formatCurrency(remaining)}
                              </div>
                            </div>
                          </div>

                          {/* Action Button - Opens Client Multi-Loan Explorer */}
                          <div className="flex flex-wrap items-center gap-2 justify-between md:justify-end shrink-0 md:col-span-4 lg:col-span-4 w-full md:w-auto">
                            {remaining > 0.05 && (
                              <button
                                onClick={() => {
                                  const targetClient = group.client || {
                                    id: group.clientId,
                                    firstName: group.clientName.split(', ')[1] || group.clientName,
                                    lastName: group.clientName.split(', ')[0] || '',
                                    dni: group.clientDni,
                                    phone: '',
                                    email: '',
                                    address: '',
                                    city: '',
                                    createdAt: Timestamp.now(),
                                    createdBy: user.uid
                                  };
                                  const pendingOnly = group.installments.filter(
                                    item => item.installment.status !== 'paid' && 
                                    (item.installment.amount - item.installment.paidAmount) > 0.05
                                  );
                                  setDebtorNotificationData({
                                    client: targetClient,
                                    installments: pendingOnly,
                                    month: selectedMonth,
                                    year: selectedYear
                                  });
                                }}
                                className="px-3.5 py-2.5 bg-amber-500/10 hover:bg-amber-650 text-amber-400 hover:text-white border border-amber-500/20 text-xs font-bold rounded-xl transition flex items-center gap-1.5 shadow-lg shadow-amber-500/5 cursor-pointer active:scale-95"
                                title="Enviar Recordatorio por Mail o WhatsApp"
                              >
                                <Bell className="w-3.5 h-3.5 text-amber-500 hover:text-white" />
                                <span className="hidden sm:inline">Avisar Deudor</span>
                              </button>
                            )}

                            <button
                              onClick={() => {
                                const targetClient = group.client || {
                                  id: group.clientId,
                                  firstName: group.clientName.split(', ')[1] || group.clientName,
                                  lastName: group.clientName.split(', ')[0] || '',
                                  dni: group.clientDni,
                                  phone: '',
                                  email: '',
                                  address: '',
                                  city: '',
                                  createdAt: Timestamp.now(),
                                  createdBy: user.uid
                                };
                                setDebtCheckClient(targetClient);
                              }}
                              className="px-3.5 py-2.5 bg-indigo-500/10 hover:bg-indigo-650 text-indigo-400 hover:text-white border border-indigo-500/20 text-xs font-bold rounded-xl transition flex items-center gap-1.5 shadow-lg shadow-indigo-500/5 cursor-pointer active:scale-95"
                              title="Consultar la deuda real de este mes o de forma consolidada"
                            >
                              <DollarSign className="w-3.5 h-3.5" />
                              <span>¿Cuánto Debe?</span>
                            </button>

                            <button
                              onClick={() => {
                                if (group.client) {
                                  setExplorerClient(group.client);
                                } else {
                                  setExplorerClient({
                                    id: group.clientId,
                                    firstName: group.clientName.split(', ')[1] || group.clientName,
                                    lastName: group.clientName.split(', ')[0] || '',
                                    dni: group.clientDni,
                                    phone: '',
                                    email: '',
                                    address: '',
                                    city: '',
                                    createdAt: Timestamp.now(),
                                    createdBy: user.uid
                                  });
                                }
                              }}
                              className="px-4 py-2.5 bg-indigo-600/10 hover:bg-indigo-600 text-indigo-400 hover:text-white border border-indigo-500/20 text-xs font-bold rounded-xl transition flex items-center gap-2"
                            >
                              <span>📂 Ver y Cobrar ({group.installmentsCount})</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                <div className="bg-zinc-900 border border-zinc-800 rounded-[32px] overflow-hidden">
                  <div className="divide-y divide-zinc-850">
                    {filteredMonthlyInstallments.map(({ loan, client: itemClient, installment: inst }) => {
                      const remaining = Math.max(0, inst.amount - inst.paidAmount);
                      
                      return (
                        <div 
                          key={`${loan.id}_${inst.number}`}
                          className="p-5 sm:p-6 flex flex-col md:grid md:grid-cols-12 md:items-center gap-4 md:gap-6 hover:bg-zinc-850/20 transition-all duration-150"
                        >
                          {/* Client details & due info */}
                          <div className="flex items-center gap-4 min-w-0 md:col-span-4 lg:col-span-4">
                            {/* Client Photo */}
                            <div className="relative w-12 h-12 shrink-0">
                              <div className="w-full h-full rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 flex items-center justify-center animate-fade-in">
                                {itemClient?.avatarUrl ? (
                                  <img 
                                    src={itemClient.avatarUrl} 
                                    alt="" 
                                    className="w-full h-full object-cover" 
                                    referrerPolicy="no-referrer"
                                    onError={(e) => {
                                      (e.target as HTMLImageElement).src = `https://ui-avatars.com/api/?name=${encodeURIComponent(loan.clientName)}&background=random`;
                                    }}
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-pink-300 font-bold bg-gradient-to-br from-indigo-500/20 to-pink-500/20 text-sm">
                                    {loan.clientName?.[0] || '?'}
                                  </div>
                                )}
                              </div>
                              <div className="absolute -bottom-1 -right-1 w-5 h-5 rounded-lg bg-zinc-900 border border-zinc-800 flex items-center justify-center shadow-md">
                                {inst.status === 'paid' ? (
                                  <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                                ) : (
                                  <Clock className="w-3.5 h-3.5 text-rose-500" />
                                )}
                              </div>
                            </div>

                            <div className="min-w-0 flex-1">
                              <h4 className="font-bold text-zinc-100 text-sm sm:text-base whitespace-nowrap md:whitespace-nowrap md:truncate overflow-x-auto md:overflow-hidden scrollbar-none pb-0.5 max-w-full block leading-none" title={loan.clientName}>{loan.clientName}</h4>
                              <div className="flex flex-wrap items-center gap-2 mt-1.5">
                                <span className="text-[9px] font-bold text-zinc-400 bg-zinc-850 px-2 py-0.5 rounded">
                                  DNI: {loan.clientDni}
                                </span>
                                <span className="text-[10px] text-zinc-400 font-semibold font-mono">
                                  Vence: {inst.dueDate.toDate().toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}
                                </span>
                                <span className="text-[10px] text-zinc-500">
                                  (Cuota {inst.number}/{loan.installmentsCount})
                                </span>
                              </div>
                            </div>
                          </div>

                          {/* Installment amounts details */}
                          <div className="grid grid-cols-3 gap-6 text-xs text-left md:text-center shrink-0 md:col-span-4 lg:col-span-4 md:grid-cols-3 py-3 md:py-0 border-t border-b border-zinc-800/40 md:border-none">
                            <div>
                              <span className="text-zinc-500 text-[8px] uppercase tracking-wider font-bold">Monto Cuota</span>
                              <div className="font-bold text-zinc-200 mt-0.5 font-mono">${formatCurrency(inst.amount)}</div>
                            </div>
                            <div>
                              <span className="text-zinc-500 text-[8px] uppercase tracking-wider font-bold">Cobrado</span>
                              <div className="font-bold text-emerald-400 mt-0.5 font-mono">${formatCurrency(inst.paidAmount)}</div>
                            </div>
                            <div>
                              <span className="text-zinc-500 text-[8px] uppercase tracking-wider font-bold">Falta</span>
                              <div className={`font-bold mt-0.5 font-mono ${remaining > 0 ? 'text-amber-500' : 'text-zinc-400'}`}>
                                ${formatCurrency(remaining)}
                              </div>
                            </div>
                          </div>

                          {/* Direct Actions in Collections View */}
                          <div className="flex flex-wrap items-center gap-2 justify-between md:justify-end shrink-0 md:col-span-4 lg:col-span-4 w-full md:w-auto">
                            {remaining > 0.05 && (
                              <button
                                onClick={() => {
                                  const targetClient = itemClient || {
                                    id: loan.clientId,
                                    firstName: loan.clientName.split(', ')[1] || loan.clientName,
                                    lastName: loan.clientName.split(', ')[0] || '',
                                    dni: loan.clientDni,
                                    phone: '',
                                    email: '',
                                    address: '',
                                    city: '',
                                    createdAt: Timestamp.now(),
                                    createdBy: user.uid
                                  };
                                  setDebtorNotificationData({
                                    client: targetClient,
                                    installments: [{ loan, installment: inst }],
                                    month: selectedMonth,
                                    year: selectedYear
                                  });
                                }}
                                className="p-2 bg-amber-500/10 hover:bg-amber-650 text-amber-400 hover:text-white border border-amber-500/20 rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 shadow-lg shadow-amber-500/5 cursor-pointer active:scale-95"
                                title="Avisar Deudor por Correo / WhatsApp"
                              >
                                <Bell className="w-3.5 h-3.5 text-amber-400 hover:text-white" />
                                <span className="hidden lg:inline">Avisar</span>
                              </button>
                            )}

                            {/* Fast toggle status */}
                            {inst.status !== 'paid' ? (
                              <button
                                onClick={() => handleToggleInstallmentStatus(loan.id, inst.number, true)}
                                className="px-3 py-2 bg-emerald-600/15 hover:bg-emerald-600 text-emerald-400 hover:text-white border border-emerald-500/20 hover:border-transparent rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                              >
                                <CheckCircle className="w-3.5 h-3.5" />
                                <span>Marcar Pagada</span>
                              </button>
                            ) : (
                              <button
                                onClick={() => handleToggleInstallmentStatus(loan.id, inst.number, false)}
                                className="px-3 py-2 bg-rose-600/15 hover:bg-rose-600 text-rose-400 hover:text-white border border-rose-500/20 hover:border-transparent rounded-xl text-xs font-bold transition flex items-center gap-1.5"
                              >
                                <Clock className="w-3.5 h-3.5" />
                                <span>Marcar Adeudada</span>
                              </button>
                            )}

                            {/* Link to open Full Client view */}
                            <button
                              onClick={() => {
                                if (itemClient) {
                                  setExplorerClient(itemClient);
                                } else {
                                  setSelectedLoanId(loan.id);
                                  setIsDetailsOpen(true);
                                }
                              }}
                              className="px-3 py-2 bg-zinc-800 hover:bg-zinc-750 text-zinc-300 rounded-xl text-xs font-bold transition-all"
                            >
                              🔍 Ver Cliente
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          );
        })()}
      </div>

      {/* RENDER MODAL WINDOWS */}
      
      {/* 1. Client form modal overlay */}
      <AnimatePresence>
        {isClientModalOpen && (
          <ClientForm
            clientToEdit={clientToEdit}
            onClose={() => {
              setIsClientModalOpen(false);
              setClientToEdit(null);
            }}
            onSave={handleSaveClient}
          />
        )}
      </AnimatePresence>

      {/* Onboarding Request List Overlay */}
      <AnimatePresence>
        {isRequestsModalOpen && (
          <ClientRequestsModal
            requests={requests}
            onClose={() => setIsRequestsModalOpen(false)}
            onApprove={handleApproveRequest}
            onReject={handleRejectRequest}
            theme={theme}
          />
        )}
      </AnimatePresence>

      {/* 2. Loan Form Modal overlay */}
      <AnimatePresence>
        {isLoanModalOpen && (
          <LoanForm
            clients={clients}
            onClose={() => {
              setIsLoanModalOpen(false);
              setSelectedClientId(null);
              setLoanToEdit(null);
            }}
            onSave={async (loanData) => {
              if (loanToEdit) {
                await handleUpdateLoan(loanToEdit.id, loanData);
              } else {
                await handleSaveLoan(loanData);
              }
              setIsLoanModalOpen(false);
              setLoanToEdit(null);
            }}
            preselectedClientId={selectedClientId}
            loanToEdit={loanToEdit}
          />
        )}
      </AnimatePresence>

      {/* 3. Loan Details Modal & Interactive Payments */}
      <AnimatePresence>
        {isDetailsOpen && selectedLoan && (
          <LoanDetails
            loan={selectedLoan}
            client={selectedLoanClient}
            onClose={() => {
              setIsDetailsOpen(false);
              setSelectedLoanId(null);
            }}
            onRegisterPayment={handleRegisterPayment}
            onToggleInstallmentStatus={handleToggleInstallmentStatus}
            onShowPromissoryNote={(ln) => setPromissoryNoteLoan(ln)}
            onDeleteLoan={handleDeleteLoan}
            onEditLoan={(loan) => {
              setIsDetailsOpen(false);
              setSelectedLoanId(null);
              setLoanToEdit(loan);
              setIsLoanModalOpen(true);
            }}
          />
        )}
      </AnimatePresence>

      {/* 4. Client's Multi-Loan Explorer Modal */}
      <AnimatePresence>
        {explorerClient && (
          <ClientLoansExplorer
            client={explorerClient}
            loans={loans}
            onClose={() => setExplorerClient(null)}
            onRegisterPayment={handleRegisterPayment}
            onToggleInstallmentStatus={handleToggleInstallmentStatus}
            onShowPromissoryNote={(ln) => setPromissoryNoteLoan(ln)}
            onDeleteLoan={handleDeleteLoan}
          />
        )}
      </AnimatePresence>

      {/* 5. Receipt Share Modal */}
      <AnimatePresence>
        {receiptData && (
          <ReceiptShareModal
            receipt={receiptData}
            onClose={() => setReceiptData(null)}
            onUpdateClientContact={handleUpdateClientContact}
          />
        )}
      </AnimatePresence>

      {/* 6. Promissory Note Modal */}
      <AnimatePresence>
        {promissoryNoteLoan && (
          <PromissoryNoteModal
            loan={promissoryNoteLoan}
            client={clients.find(c => c.id === promissoryNoteLoan.clientId)}
            onClose={() => setPromissoryNoteLoan(null)}
          />
        )}
      </AnimatePresence>

      {/* 7. Loan Simulator Modal */}
      <AnimatePresence>
        {isSimulatorModalOpen && (
          <SimulatorModal
            clients={clients}
            onClose={() => setIsSimulatorModalOpen(false)}
          />
        )}
      </AnimatePresence>

      {/* 8. Loan Requirements Modal */}
      <AnimatePresence>
        {isRequirementsModalOpen && (
          <RequirementsModal
            initialName={requirementsInitialName}
            initialPhone={requirementsInitialPhone}
            onClose={() => {
              setIsRequirementsModalOpen(false);
              setRequirementsInitialName('');
              setRequirementsInitialPhone('');
            }}
          />
        )}
      </AnimatePresence>

      {/* 9. Install PWA Modal */}
      <AnimatePresence>
        {isInstallModalOpen && (
          <InstallPwaModal
            onClose={() => setIsInstallModalOpen(false)}
          />
        )}
      </AnimatePresence>

       {/* 11. Debtor Reminder Modal */}
      <AnimatePresence>
        {debtorNotificationData && (
          <DebtorReminderModal
            client={debtorNotificationData.client}
            installments={debtorNotificationData.installments}
            month={debtorNotificationData.month}
            year={debtorNotificationData.year}
            onClose={() => setDebtorNotificationData(null)}
            onUpdateClientContact={handleUpdateClientContact}
            isConsolidated={collectionsCombinedMode === 'total'}
          />
        )}
      </AnimatePresence>

      {/* 12. Debt Check Modal */}
      <AnimatePresence>
        {debtCheckClient && (
          <DebtCheckModal
            client={debtCheckClient}
            loans={loans}
            onClose={() => setDebtCheckClient(null)}
            initialMonth={selectedMonth}
            initialYear={selectedYear}
          />
        )}
      </AnimatePresence>

      {/* 10. Custom Interactive Confirmation Modal (safe for cross-origin iframes) */}
      <AnimatePresence>
        {confirmState.isOpen && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setConfirmState(prev => ({ ...prev, isOpen: false }))}
              className="absolute inset-0 bg-black/75 backdrop-blur-sm"
            />
            {/* Modal Body */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ type: 'spring', duration: 0.3 }}
              className="relative w-full max-w-md overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-950 p-6 shadow-2xl text-center"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-rose-500/10 text-rose-500 mb-4 animate-pulse">
                <span className="text-lg font-black leading-none">!</span>
              </div>
              <h3 className="text-lg font-bold text-zinc-100 mb-2">
                {confirmState.title}
              </h3>
              <p className="text-sm text-zinc-400 mb-6 whitespace-pre-wrap leading-relaxed">
                {confirmState.message}
              </p>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <button
                  type="button"
                  onClick={() => setConfirmState(prev => ({ ...prev, isOpen: false }))}
                  className="w-full order-2 sm:order-1 py-3 px-4 rounded-xl text-sm font-semibold text-zinc-400 bg-zinc-900 border border-zinc-800 hover:bg-zinc-800 hover:text-zinc-200 transition active:scale-95 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    confirmState.onConfirm();
                  }}
                  className={`w-full order-1 sm:order-2 py-3 px-4 rounded-xl text-sm font-bold text-white transition active:scale-95 cursor-pointer shadow-lg outline-none ${
                    confirmState.isDestructive
                      ? 'bg-rose-600 hover:bg-rose-500'
                      : 'bg-indigo-600 hover:bg-indigo-500'
                  }`}
                >
                  {confirmState.confirmText || 'Confirmar'}
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Floating AI Assistant Widget globally accessible */}
      <AiAssistantWidget onSaveLoan={handleSaveLoan} />

    </div>
  );
}
