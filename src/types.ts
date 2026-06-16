import { Timestamp } from 'firebase/firestore';

export interface UserProfile {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
  createdAt: Timestamp;
}

export interface Client {
  id: string;
  dni: string;
  firstName: string;
  lastName: string;
  avatarUrl?: string;
  email?: string;
  phone: string;
  address: string;
  city: string;
  createdBy: string;
  createdAt: Timestamp;
  facebook?: string;
  familyGroup?: string;
  isPendingApproval?: boolean;
  onboardingNotes?: string;
}

export interface Payment {
  id: string;
  amount: number;
  date: Timestamp;
  note?: string;
  installmentNumber: number;
}

export interface Installment {
  number: number;
  amount: number;
  paidAmount: number;
  dueDate: Timestamp;
  status: 'pending' | 'partially_paid' | 'paid';
  payments: Payment[];
}

export interface Loan {
  id: string;
  clientId: string;
  clientName: string; // "LastName, FirstName"
  clientDni: string;
  amount: number; // Principal amount
  installmentsCount: number; // e.g. 1, 3, 6, 12
  interestRate: number; // e.g. 10 for 10%
  totalAmountToPay: number; // amount + (amount * (interestRate/100))
  totalPaid: number;
  remainingAmount: number;
  status: 'active' | 'paid' | 'overdue';
  startDate: Timestamp;
  dueDate: Timestamp; // final installment due date
  createdBy: string;
  createdAt: Timestamp;
  installments: Installment[];
  paymentFrequency?: 'monthly' | 'weekly' | 'biweekly';
}

