import * as XLSX from 'xlsx';
import { Client, Loan, Installment } from '../types';
import { Timestamp } from 'firebase/firestore';

// Export Clients to XLSX
export function exportClientsToExcel(clients: Client[]) {
  const dataToExport = clients.map(c => ({
    'DNI': c.dni,
    'Nombre': c.firstName,
    'Apellido': c.lastName,
    'Email': c.email || '',
    'Teléfono': c.phone,
    'Dirección': c.address,
    'Ciudad': c.city,
    'ID de Cliente': c.id,
    'Creado El': typeof c.createdAt.toDate === 'function' 
      ? c.createdAt.toDate().toLocaleDateString('es-ES')
      : new Date().toLocaleDateString('es-ES')
  }));

  const worksheet = XLSX.utils.json_to_sheet(dataToExport);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Clientes');
  
  // Set column widths
  const maxW = [{ wch: 15 }, { wch: 20 }, { wch: 20 }, { wch: 25 }, { wch: 20 }, { wch: 25 }, { wch: 20 }, { wch: 25 }, { wch: 15 }];
  worksheet['!cols'] = maxW;

  XLSX.writeFile(workbook, 'Clientes.xlsx');
}

// Export Loans to XLSX
export function exportLoansToExcel(loans: Loan[]) {
  const dataToExport = loans.map(l => {
    const startDateForm = typeof l.startDate.toDate === 'function' 
      ? l.startDate.toDate().toLocaleDateString('es-ES')
      : new Date().toLocaleDateString('es-ES');
    const dueDateForm = typeof l.dueDate.toDate === 'function' 
      ? l.dueDate.toDate().toLocaleDateString('es-ES')
      : new Date().toLocaleDateString('es-ES');

    return {
      'ID Préstamo': l.id,
      'Cliente': l.clientName,
      'DNI Cliente': l.clientDni,
      'Monto Otorgado': l.amount,
      'Tasa Interés (%)': l.interestRate,
      'Cantidad Cuotas': l.installmentsCount,
      'Total a Devolver': l.totalAmountToPay,
      'Total Cobrado': l.totalPaid,
      'Monto Pendiente': l.remainingAmount,
      'Estado': l.status === 'active' ? 'Activo' : l.status === 'paid' ? 'Pagado' : 'Vencido',
      'Fecha Emisión': startDateForm,
      'Último Vencimiento': dueDateForm,
      'ID Cliente': l.clientId
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(dataToExport);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Préstamos');

  const maxW = [
    { wch: 25 }, { wch: 25 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, 
    { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 15 }, { wch: 12 }, 
    { wch: 15 }, { wch: 15 }, { wch: 25 }
  ];
  worksheet['!cols'] = maxW;

  XLSX.writeFile(workbook, 'Prestamos.xlsx');
}

// Read and parse imported Clients XLSX file
export function parseImportedClientsExcel(file: File): Promise<Omit<Client, 'id' | 'createdBy' | 'createdAt'>[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const rawJson = XLSX.utils.sheet_to_json(worksheet) as any[];

        const parsed: Omit<Client, 'id' | 'createdBy' | 'createdAt'>[] = [];

        rawJson.forEach(row => {
          // Normalize column headers flexibly (insensitive to casing, spaces, accents)
          const findValue = (possibleKeys: string[]) => {
            const keysInRow = Object.keys(row);
            // First check exact match normalized (lowercase and trimmed)
            for (const pk of possibleKeys) {
              const cleanedPk = pk.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
              const matchedKey = keysInRow.find(k => {
                const cleanedK = k.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                return cleanedK === cleanedPk;
              });
              if (matchedKey && row[matchedKey] !== undefined) {
                return row[matchedKey];
              }
            }
            // Second check partial match if not found
            for (const pk of possibleKeys) {
              const cleanedPk = pk.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
              const matchedKey = keysInRow.find(k => {
                const cleanedK = k.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                return cleanedK.includes(cleanedPk) || cleanedPk.includes(cleanedK);
              });
              if (matchedKey && row[matchedKey] !== undefined) {
                return row[matchedKey];
              }
            }
            return undefined;
          };

          const dni = findValue(['DNI', 'dni', 'Documento', 'Nro Documento', 'id'])?.toString() || '';
          const firstName = findValue(['Nombre', 'firstName', 'Name', 'nombre'])?.toString() || '';
          const lastName = findValue(['Apellido', 'lastName', 'LastName', 'apellido'])?.toString() || '';
          const email = findValue(['Email', 'email', 'Correo', 'correo', 'mail'])?.toString() || '';
          const phone = findValue(['Teléfono', 'telefono', 'phone', 'Celular', 'celular', 'Contacto', 'contacto', 'Tel'])?.toString() || '';
          const address = findValue(['Dirección', 'direccion', 'address', 'Direccion', 'Calle', 'calle'])?.toString() || '';
          const city = findValue(['Ciudad', 'ciudad', 'city', 'Localidad', 'localidad'])?.toString() || 'Neuquén';

          if (dni && firstName && lastName) {
            parsed.push({
              dni: dni.trim(),
              firstName: firstName.trim(),
              lastName: lastName.trim(),
              email: email ? email.trim() : undefined,
              phone: phone ? phone.trim() : '',
              address: address ? address.trim() : '',
              city: city ? city.trim() : ''
            });
          }
        });

        resolve(parsed);
      } catch (err) {
        reject(new Error('Formato de archivo Excel inválido. Asegúrese de que use las columnas correspondientes (DNI, Nombre, Apellido, Celular/Teléfono).'));
      }
    };
    reader.onerror = () => reject(new Error('Error al leer el archivo.'));
    reader.readAsArrayBuffer(file);
  });
}

// Read and parse imported Loans XLSX file
export function parseImportedLoansExcel(file: File, clients: Client[]): Promise<Omit<Loan, 'id' | 'createdBy' | 'createdAt'>[]> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        const rawJson = XLSX.utils.sheet_to_json(worksheet) as any[];

        const parsed: Omit<Loan, 'id' | 'createdBy' | 'createdAt'>[] = [];

        rawJson.forEach(row => {
          const findValue = (possibleKeys: string[]) => {
            const keysInRow = Object.keys(row);
            // First check exact match normalized (lowercase, trimmed, sans accent)
            for (const pk of possibleKeys) {
              const cleanedPk = pk.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
              const matchedKey = keysInRow.find(k => {
                const cleanedK = k.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                return cleanedK === cleanedPk;
              });
              if (matchedKey && row[matchedKey] !== undefined) {
                return row[matchedKey];
              }
            }
            // Second check partial match
            for (const pk of possibleKeys) {
              const cleanedPk = pk.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
              const matchedKey = keysInRow.find(k => {
                const cleanedK = k.trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
                return cleanedK.includes(cleanedPk) || cleanedPk.includes(cleanedK);
              });
              if (matchedKey && row[matchedKey] !== undefined) {
                return row[matchedKey];
              }
            }
            return undefined;
          };

          const clientDni = findValue(['DNI Cliente', 'dni_cliente', 'dni cliente', 'Dni', 'DNI', 'dni', 'Documento Cliente'])?.toString() || '';
          const amountStr = findValue(['Monto Otorgado', 'monto', 'amount', 'Monto', 'monto otorgado', 'credito', 'Crédito'])?.toString() || '';
          const interestRateStr = findValue(['Tasa Interés (%)', 'interes', 'interestRate', 'Tasa (%)', 'Tasa', 'tasa', 'Interés (%)', 'Interes (%)', 'Tasa Interes'])?.toString() || '20';
          const installmentsCountStr = findValue(['Cantidad Cuotas', 'cuotas', 'installmentsCount', 'Cuotas', 'cantidad cuotas', 'Plazo'])?.toString() || '6';
          const statusStr = findValue(['Estado', 'status', 'estado'])?.toString() || 'active';

          const destClient = clients.find(c => c.dni.trim() === clientDni.trim());
          const amount = parseFloat(amountStr) || 0;
          const interestRate = parseFloat(interestRateStr) || 20;
          const installmentsCount = parseInt(installmentsCountStr) || 6;

          if (destClient && amount > 0 && installmentsCount > 0) {
            const totalToPay = amount + (amount * interestRate / 100);
            const instValue = parseFloat((totalToPay / installmentsCount).toFixed(2));
            
            // Build default empty installments list
            const installments: Installment[] = [];
            const baseDate = new Date();
            baseDate.setMonth(baseDate.getMonth() + 1);

            for (let i = 1; i <= installmentsCount; i++) {
              const dueD = new Date(baseDate);
              dueD.setMonth(baseDate.getMonth() + (i - 1));
              installments.push({
                number: i,
                amount: instValue,
                paidAmount: 0,
                status: 'pending',
                dueDate: Timestamp.fromDate(dueD),
                payments: []
              });
            }

            const cleanStatus: 'active' | 'paid' | 'overdue' = 
              statusStr.toLowerCase().includes('pagado') || statusStr.toLowerCase() === 'paid' ? 'paid' : 'active';

            parsed.push({
              clientId: destClient.id,
              clientName: `${destClient.lastName}, ${destClient.firstName}`,
              clientDni: destClient.dni,
              amount,
              installmentsCount,
              interestRate,
              totalAmountToPay: parseFloat(totalToPay.toFixed(2)),
              totalPaid: 0,
              remainingAmount: parseFloat(totalToPay.toFixed(2)),
              status: cleanStatus,
              startDate: Timestamp.now(),
              dueDate: Timestamp.fromDate(baseDate),
              installments
            });
          }
        });

        resolve(parsed);
      } catch (err) {
        reject(new Error('Formato de archivo Excel inválido. Verifique las columnas DNI Cliente, Monto Otorgado, Cantidad Cuotas, etc.'));
      }
    };
    reader.onerror = () => reject(new Error('Error al leer el archivo.'));
    reader.readAsArrayBuffer(file);
  });
}

// Generate and Download Client Template Excel
export function downloadClientsTemplate() {
  const sampleData = [
    {
      'DNI': '12345678',
      'Nombre': 'Juan Ramón',
      'Apellido': 'Pérez',
      'Email': 'juanperez@ejemplo.com',
      'Teléfono': '299123456',
      'Dirección': 'Av. Argentina 123',
      'Ciudad': 'Neuquén'
    },
    {
      'DNI': '87654321',
      'Nombre': 'María de los Ángeles',
      'Apellido': 'Gómez',
      'Email': 'mariagomez@ejemplo.com',
      'Teléfono': '294456789',
      'Dirección': 'San Martín 456',
      'Ciudad': 'Bariloche'
    }
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Plantilla Clientes');

  // Set column widths
  worksheet['!cols'] = [{ wch: 15 }, { wch: 25 }, { wch: 20 }, { wch: 25 }, { wch: 15 }, { wch: 25 }, { wch: 15 }];

  XLSX.writeFile(workbook, 'Plantilla_Clientes.xlsx');
}

// Generate and Download Loans Template Excel
export function downloadLoansTemplate() {
  const sampleData = [
    {
      'DNI Cliente': '12345678',
      'Monto Otorgado': 150000,
      'Tasa Interés (%)': 25,
      'Cantidad Cuotas': 6,
      'Estado': 'Activo'
    },
    {
      'DNI Cliente': '87654321',
      'Monto Otorgado': 80000,
      'Tasa Interés (%)': 20,
      'Cantidad Cuotas': 4,
      'Estado': 'Activo'
    }
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleData);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Plantilla Préstamos');

  // Set column widths
  worksheet['!cols'] = [{ wch: 15 }, { wch: 18 }, { wch: 18 }, { wch: 18 }, { wch: 15 }];

  XLSX.writeFile(workbook, 'Plantilla_Prestamos.xlsx');
}
