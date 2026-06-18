import express from "express";
import path from "path";
import fs from "fs";
import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, doc, getDoc, setDoc } from "firebase/firestore";
import { GoogleGenAI, Type } from "@google/genai";
import { createServer as createViteServer } from "vite";
import { fileURLToPath } from "url";

// ES module compatibility
const __filename = typeof import.meta !== "undefined" && import.meta.url ? fileURLToPath(import.meta.url) : "";
const __dirname = __filename ? path.dirname(__filename) : "";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // JSON middleware
  app.use(express.json());

  // Initialize Firebase App
  let db: any;
  try {
    const configPath = path.join(process.cwd(), "firebase-applet-config.json");
    if (fs.existsSync(configPath)) {
      const firebaseConfig = JSON.parse(fs.readFileSync(configPath, { encoding: "utf-8" }));
      const firebaseApp = initializeApp(firebaseConfig);
      db = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId || "(default)");
      console.log("Firebase initialized inside backend Express app securely.");
    } else {
      console.warn("firebase-applet-config.json not found, dynamic Firestore functionality disabled on backend.");
    }
  } catch (err) {
    console.error("Critical: Cannot initialize Firebase in Express backend context:", err);
  }

  // Initialize Gemini Client
  const geminiApiKey = process.env.GEMINI_API_KEY || "";
  const ai = new GoogleGenAI({
    apiKey: geminiApiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });

  const localTokenPath = path.join(process.cwd(), "telegram-token-local.json");

  // Dynamic helper functions for Firestore database
  async function getBotTokenFromFirestore() {
    const HARDCODED_FALLBACK = "8750830011:AAGuQm_XOGSRFwyzMM78AfRF_EMdLx4JyP8";
    
    // 1. Try reading from local file fallback first
    try {
      if (fs.existsSync(localTokenPath)) {
        const localData = JSON.parse(fs.readFileSync(localTokenPath, "utf-8"));
        if (localData && localData.botToken) {
          const cleaned = localData.botToken.replace(/\s+/g, "");
          if (cleaned) return cleaned;
        }
      }
    } catch (localErr) {
      console.warn("Could not read local token file fallback:", localErr);
    }

    if (!db) return (process.env.TELEGRAM_BOT_TOKEN || HARDCODED_FALLBACK).replace(/\s+/g, "");
    try {
      const docRef = doc(db, 'telegram_config', 'config');
      const docSnap = await getDoc(docRef);
      if (docSnap.exists()) {
        const dbToken = docSnap.data().botToken || "";
        if (dbToken) {
          const cleaned = dbToken.replace(/\s+/g, "");
          if (cleaned) {
            // Cache locally for safety and to avoid duplicate permissions issues
            try {
              fs.writeFileSync(localTokenPath, JSON.stringify({ 
                botToken: cleaned, 
                updatedAt: new Date().toISOString() 
              }));
            } catch (writeErr) {
              console.error("Failed to sync bot token locally:", writeErr);
            }
            return cleaned;
          }
        }
      }
    } catch (err) {
      console.error("Error getBotTokenFromFirestore (Firestore read skipped/failed, using fallback):", err);
    }
    return (process.env.TELEGRAM_BOT_TOKEN || HARDCODED_FALLBACK).replace(/\s+/g, "");
  }

  async function getClientsFromFirestore() {
    if (!db) return [];
    try {
      const colRef = collection(db, 'clients');
      const snap = await getDocs(colRef);
      return snap.docs.map(doc => {
        const d = doc.data();
        return {
          id: doc.id,
          firstName: d.firstName || "",
          lastName: d.lastName || "",
          dni: d.dni || "",
          phone: d.phone || "",
          address: d.address || "",
          city: d.city || "",
        };
      });
    } catch (err) {
      console.error("Error getClientsFromFirestore:", err);
      return [];
    }
  }

  async function getLoansFromFirestore() {
    if (!db) return [];
    try {
      const colRef = collection(db, 'loans');
      const snap = await getDocs(colRef);
      return snap.docs.map(doc => {
        const d = doc.data();
        return {
          id: doc.id,
          clientId: d.clientId || "",
          clientName: d.clientName || "",
          clientDni: d.clientDni || "",
          amount: d.amount || 0,
          totalAmountToPay: d.totalAmountToPay || 0,
          totalPaid: d.totalPaid || 0,
          remainingAmount: d.remainingAmount || 0,
          status: d.status || "active",
          startDate: d.startDate?.seconds ? new Date(d.startDate.seconds * 1000).toISOString() : d.startDate,
          dueDate: d.dueDate?.seconds ? new Date(d.dueDate.seconds * 1000).toISOString() : d.dueDate,
          paymentFrequency: d.paymentFrequency || "monthly",
          installments: d.installments?.map((inst: any) => ({
            number: inst.number,
            amount: inst.amount,
            paidAmount: inst.paidAmount,
            dueDate: inst.dueDate?.seconds ? new Date(inst.dueDate.seconds * 1000).toISOString() : inst.dueDate,
            status: inst.status
          })) || []
        };
      });
    } catch (err) {
      console.error("Error getLoansFromFirestore:", err);
      return [];
    }
  }

  // Helper to run generateContent on Gemini with retry and multiple model fallbacks in case of 503/429
  async function generateContentWithFallback(params: {
    contents: any;
    config?: any;
    primaryModel?: string;
  }): Promise<any> {
    const { contents, config } = params;
    const modelCandidates = [
      params.primaryModel || 'gemini-3.5-flash',
      'gemini-3.1-flash-lite',
      'gemini-flash-latest'
    ];

    let lastError: any = null;

    for (const modelName of modelCandidates) {
      // Try up to 2 times for each model (transient/jittered retry)
      for (let attempt = 1; attempt <= 2; attempt++) {
        try {
          console.log(`[Gemini] Requesting model ${modelName} (Attempt ${attempt}/2)...`);
          const response = await ai.models.generateContent({
            model: modelName,
            contents,
            config,
          });
          return response;
        } catch (err: any) {
          lastError = err;
          const errMsg = String(err.message || "").toLowerCase();
          const errStatus = String(err.status || "").toLowerCase();
          
          console.error(`[Gemini] Error with model ${modelName} on attempt ${attempt}:`, err.message || err);

          // If it's a quota issue (RESOURCE_EXHAUSTED / code 429), break or try fallback
          const isQuota = errMsg.includes("resource_exhausted") || errMsg.includes("quota") || errStatus.includes("resource_exhausted") || String(err.code) === "429";
          const isRateLimitOrUnavailable = isQuota || errMsg.includes("demand") || errMsg.includes("temporary") || errMsg.includes("unavailable") || String(err.code) === "503";

          if (attempt === 2 && !isRateLimitOrUnavailable) {
            break;
          }

          if (attempt < 2) {
            await new Promise(resolve => setTimeout(resolve, 250 + Math.random() * 250));
          }
        }
      }
    }

    throw lastError;
  }

  // Main Gemini Agent query router with function calling
  async function runAgentQuery(contents: any): Promise<{ text: string; action: any | null }> {
    if (!geminiApiKey) {
      return {
        text: "⚠️ Error: No se detectó la clave de API GEMINI_API_KEY en el servidor de SocioPrest. Por favor, agregala en Settings > Secrets.",
        action: null
      };
    }

    let actionMetadata: any = null;

    try {
      const systemInstruction = `Eres un agente de Inteligencia Artificial especializado para la plataforma de administración de préstamos 'SocioPrest'. Administras los datos de clientes, préstamos y cuotas. Tu tarea es responder con amabilidad, precisión y utilizando modismos y formas cordiales de Argentina (como el voseo, ej: 'Hola', 'mirá', 'encontré', 'debés', 'tenés').

Tienes herramientas asociadas que consultan la base de datos en tiempo real para recuperar clientes y préstamos, y proponer la creación de un nuevo préstamo. Úsalas siempre para cualquier consulta.

Directivas de búsqueda flexible:
1. Búsqueda por Apellido o Nombre de pila (ej. "Contreras"):
   - Si el usuario pregunta por un apellido (como "Contreras") o un nombre incompleto, consulta la herramienta 'getClients' para obtener todos los clientes. Revisa los campos 'lastName' (apellido) y 'firstName' para identificar cuál o cuáles de ellos coinciden.
   - Una vez identificado el id de cliente (o los ids si hay varios), consulta 'getLoans' y busca aquellos préstamos que pertenezcan a ese clientId o contengan ese apellido en 'clientName'. Calcula las deudas correspondientes de forma exacta.
2. Búsqueda por Teléfono:
   - Si el usuario te indica un número de teléfono (o parte de él), búscalo en el listado de 'getClients' comparando el campo 'phone'. Luego busca su préstamo correspondiente.
3. Si te consultan cuánto debe un cliente:
   - Detalla cuántas cuotas tiene pendientes en este mes o anteriores, el monto de cada cuota y cuándo vencen.
   - Brinda la suma total de lo que debe o el estado general del préstamo (monto total original, monto ya pagado y saldo restante).
4. Si te preguntan quién tiene deuda del mes pasado u atrasos:
   - Consulta los préstamos y revisa las cuotas cuyo vencimiento sea previo a la fecha de hoy (hoy es 7 de Junio de 2026), y que tengan estado 'pending' o 'partially_paid'.
   - Haz una lista clara con nombres, montos debidos e incluso su teléfono de contacto para que el cobrador sepa.
5. Si el usuario te pide crear, generar, registrar o realizar un préstamo (por ejemplo: "Crea un préstamo de 50.000 pesos para Juan en 3 cuotas"):
   - DEBES llamar a la herramienta 'proposeCreateLoan'. Pásale el nombre o apellido del deudor en 'clientSearchName', el capital/monto sin interés en 'amount' y la cantidad de cuotas en 'installmentsCount'. Opcionalmente, si el usuario los especifica, pásale 'interestRate', 'paymentFrequency' y 'startDate'.
   - El sistema validará la coincidencia de clientes y te responderá con el resultado. Si la herramienta retorna status "success", confírmale alegremente al usuario que ya preparaste la orden del préstamo para que la confirme con un clic.
   - Si retorna status "ambiguous", pídele amablemente al usuario que especifique a cuál de los posibles clientes se refiere.
   - Si retorna status "error", explícale que no se encontró ningún cliente con ese nombre y que primero debe registrarlo en la pestaña de Clientes.
6. Formatea siempre los montos monetarios de forma prolija en pesos argentinos (ej: $350.000).
7. Sé extremamente breve, ordenado y claro.`;

      const response = await generateContentWithFallback({
        primaryModel: 'gemini-3.5-flash',
        contents,
        config: {
          systemInstruction,
          tools: [{
            functionDeclarations: [
              {
                name: "getClients",
                description: "Devuelve todos los clientes del sistema en tiempo real. Incluye dni, firstName, lastName, phone, address, city."
              },
              {
                name: "getLoans",
                description: "Devuelve todos los préstamos registrados. Incluye clientName, totalAmountToPay, remainingAmount, status y listado detallado de cuotas (installments) con montos, cobros y estado de pago."
              },
              {
                name: "proposeCreateLoan",
                description: "Llama a esta función cuando el usuario pida explícitamente generar, registrar, realizar o crear un nuevo préstamo para un cliente. Obligatorios: clientSearchName, amount, installmentsCount. Opcionales: interestRate, paymentFrequency, startDate.",
                parameters: {
                  type: Type.OBJECT,
                  properties: {
                    clientSearchName: { type: Type.STRING, description: "Nombre o apellido del cliente (por ej. 'Juan' o 'Perez') para buscar y enlazar." },
                    amount: { type: Type.NUMBER, description: "Monto del capital del préstamo (ej. 50000)." },
                    installmentsCount: { type: Type.NUMBER, description: "Cantidad de cuotas (ej: 1, 3, 4, 5, 6, 8, 10, 12, 14, 15, 16, 18, 20, 22, 24)." },
                    interestRate: { type: Type.NUMBER, description: "Tasa de interés expresada en % (ejemplo: 20 en vez de 0.20)." },
                    paymentFrequency: { type: Type.STRING, description: "Frecuencia de las cuotas. Valores posibles: 'monthly' (mensual), 'weekly' (semanal), 'biweekly' (quincenal).", enum: ["monthly", "weekly", "biweekly"] },
                    startDate: { type: Type.STRING, description: "Fecha de inicio del préstamo en formato YYYY-MM-DD. Omitir para usar la fecha actual." }
                  },
                  required: ["clientSearchName", "amount", "installmentsCount"]
                }
              }
            ]
          }]
        }
      });

      const functionCalls = response.functionCalls;
      if (functionCalls && functionCalls.length > 0) {
        const contentParts: any[] = [];

        for (const call of functionCalls) {
          const { name, id } = call;
          let resultData: any = {};

          if (name === "getClients") {
            resultData = await getClientsFromFirestore();
          } else if (name === "getLoans") {
            resultData = await getLoansFromFirestore();
          } else if (name === "proposeCreateLoan") {
            const allClients = await getClientsFromFirestore();
            const search = String((call.args as any)?.clientSearchName || "").trim().toLowerCase();
            
            const matchedClients = allClients.filter(c => {
              const fullName = `${c.lastName} ${c.firstName}`.toLowerCase();
              return c.firstName.toLowerCase().includes(search) || 
                     c.lastName.toLowerCase().includes(search) ||
                     c.dni.includes(search) || 
                     fullName.includes(search);
            });

            if (matchedClients.length === 0) {
              resultData = {
                status: "error",
                message: `No encontré ningún cliente en SocioPrest que coincida con la búsqueda "${search}".\n\nPor favor, primero dale de alta en la pestaña 'Clientes' para poder asignarle préstamos.`
              };
            } else if (matchedClients.length > 1) {
              resultData = {
                status: "ambiguous",
                message: `Encontré varios clientes parecidos con "${search}": ${matchedClients.map(c => `${c.lastName}, ${c.firstName} (DNI ${c.dni})`).join("; ")}. ¿A cuál de ellos te referís? Pásame el DNI o el apellido exacto.`
              };
            } else {
              const targetClient = matchedClients[0];
              const amount = Number((call.args as any)?.amount) || 0;
              const installmentsCount = Number((call.args as any)?.installmentsCount) || 1;
              
              let interestRate = Number((call.args as any)?.interestRate);
              if (isNaN(interestRate) || interestRate === undefined || interestRate === null) {
                const rates: { [key: number]: number } = {
                  1: 78, 2: 95, 3: 120, 4: 150, 5: 180, 6: 195, 
                  8: 215, 10: 229, 12: 238, 14: 249, 15: 261, 
                  16: 279, 18: 291, 20: 310, 22: 323, 24: 330
                };
                interestRate = rates[installmentsCount] !== undefined 
                  ? rates[installmentsCount] 
                  : Math.round(installmentsCount * 3.33);
              }

              const paymentFrequency = (call.args as any)?.paymentFrequency || "monthly";
              const startDate = (call.args as any)?.startDate || new Date().toISOString().split('T')[0];

              resultData = {
                status: "success",
                client: {
                  id: targetClient.id,
                  name: `${targetClient.lastName}, ${targetClient.firstName}`,
                  dni: targetClient.dni
                },
                amount,
                installmentsCount,
                interestRate,
                paymentFrequency,
                startDate
              };

              // Capture action metadata to pass down to the front-end
              actionMetadata = {
                type: "create_loan",
                clientId: targetClient.id,
                clientName: `${targetClient.lastName}, ${targetClient.firstName}`,
                clientDni: targetClient.dni,
                amount,
                installmentsCount,
                interestRate,
                paymentFrequency,
                startDate
              };
            }
          }

          contentParts.push({
            functionResponse: {
              name,
              response: { result: resultData },
              id
            }
          });
        }

        // Send execution results back to get final conversational answer
        const finalRes = await generateContentWithFallback({
          primaryModel: 'gemini-3.5-flash',
          contents: [
            ...(Array.isArray(contents) ? contents : [{ role: 'user', parts: [{ text: contents }] }]),
            response.candidates?.[0]?.content,
            {
              role: 'user',
              parts: contentParts
            }
          ],
          config: {
            systemInstruction
          }
        });

        return {
          text: finalRes.text || "No obtuve una respuesta conversacional clara.",
          action: actionMetadata
        };
      }

      return {
        text: response.text || "No se pudo interpretar la orden.",
        action: null
      };
    } catch (err: any) {
      console.error("Agent query execution error:", err);
      
      const errMsg = String(err.message || "");
      const isQuotaExceeded = errMsg.includes("RESOURCE_EXHAUSTED") || errMsg.includes("quota") || err.status === "RESOURCE_EXHAUSTED";
      const isUnavailable = errMsg.includes("503") || errMsg.includes("UNAVAILABLE") || errMsg.toLowerCase().includes("high demand") || errMsg.toLowerCase().includes("temporary") || errMsg.toLowerCase().includes("unavailable");

      if (isQuotaExceeded) {
        return {
          text: `⚠️ ¡Hola de nuevo! Mirá, superamos el límite diario de consultas de la versión gratuita de Gemini para este asistente. Podés volver a intentarlo más tarde o configurar tu propia API Key de Google para consultas ilimitadas y mayor velocidad.`,
          action: null
        };
      }

      if (isUnavailable) {
        return {
          text: `⚠️ ¡Hola! En este momento, los servidores de Inteligencia Artificial de Google están experimentando una alta demanda temporal y no pudieron procesar tu consulta.\n\nPor favor, **esperá unos segundos y volvé a consultar o reintentar**, que suele corregirse muy rápido.`,
          action: null
        };
      }

      return {
        text: `⚠️ Disculpame, ocurrió un inconveniente al procesar tu consulta con la IA. Mensaje de error: ${err.message || "Error desconocido"}`,
        action: null
      };
    }
  }

  // API Route: Check Telegram Config
  app.get("/api/telegram/config", async (req, res) => {
    try {
      const botToken = await getBotTokenFromFirestore();
      if (botToken) {
        // Automatically sync webhook on configuration request if on-demand url is valid
        const host = req.get('host') || "";
        const protocol = req.headers['x-forwarded-proto'] || req.protocol;
        const appUrl = `${protocol}://${host}`;
        const webhookUrl = `${appUrl}/api/telegram/webhook`;

        // Async setting to keep it snappy and responsive
        (async () => {
          try {
            console.log(`Setting on-demand bot webhook to: ${webhookUrl}`);
            const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/setWebhook?url=${webhookUrl}`);
            const tgData: any = await tgRes.json();
            console.log(`On-demand Register result for ${webhookUrl}:`, JSON.stringify(tgData));
          } catch (webhookErr) {
            console.error(`Failed to refresh on-demand webhook for ${webhookUrl}:`, webhookErr);
          }
        })();

        const masked = botToken.substring(0, 6) + "..." + botToken.substring(botToken.length - 4);
        return res.json({ configured: true, botToken: masked });
      }
      return res.json({ configured: false });
    } catch (err: any) {
      return res.json({ configured: false, error: err.message });
    }
  });

  // API Route: Setup Telegram Bot Webhook
  app.post("/api/telegram/setup", async (req, res) => {
    const { botToken } = req.body;
    if (!botToken) {
      return res.status(400).json({ error: "Falta el botToken en la solicitud" });
    }

    try {
      const cleanToken = botToken.trim();

      // 1. Save configuration locally first (ensures reliability)
      try {
        fs.writeFileSync(localTokenPath, JSON.stringify({ 
          botToken: cleanToken, 
          updatedAt: new Date().toISOString() 
        }));
        console.log("Token saved locally securely.");
      } catch (localWriteErr) {
        console.error("Failed to write token locally:", localWriteErr);
      }

      // 2. Try to save configuration permanently in Firestore, but don't fail if permissions are missing
      if (db) {
        try {
          const docRef = doc(db, 'telegram_config', 'config');
          await setDoc(docRef, { 
            botToken: cleanToken, 
            updatedAt: new Date().toISOString() 
          });
          console.log("Token synced to Firestore successfully.");
        } catch (dbErr) {
          console.warn("Could not save token to Firestore (missing rules or permissions), proceeding with local copy:", dbErr);
        }
      }

      // Calculate deployment host URL
      const host = req.get('host') || "";
      const protocol = req.headers['x-forwarded-proto'] || req.protocol;
      const appUrl = `${protocol}://${host}`;
      const webhookUrl = `${appUrl}/api/telegram/webhook`;

      console.log(`Configuring Telegram Bot Webhook. Destination URL: ${webhookUrl}`);

      // Call Telegram setWebhook
      const tgRes = await fetch(`https://api.telegram.org/bot${cleanToken}/setWebhook?url=${webhookUrl}`);
      const tgData: any = await tgRes.json();

      if (tgData.ok) {
        return res.json({ 
          success: true, 
          message: "¡Bot de Telegram configurado con éxito! Webhook enlazado correctamente." 
        });
      } else {
        return res.status(500).json({ 
          error: `Telegram setWebhook falló: ${tgData.description}` 
        });
      }
    } catch (err: any) {
      console.error("Error setting up Telegram:", err);
      return res.status(500).json({ error: "Ocurrió un error de red: " + err.message });
    }
  });

  // API Route: Test query simulator right in the Browser Web console
  app.post("/api/telegram/test-query", async (req, res) => {
    const { query: testQuery } = req.body;
    if (!testQuery) {
      return res.status(400).json({ error: "Falta el query para evaluar." });
    }

    try {
      const response = await runAgentQuery(testQuery);
      return res.json({ result: response.text, action: response.action });
    } catch (err: any) {
      return res.status(500).json({ error: err.message });
    }
  });

  // helper function to send Telegram message
  async function sendTelegramMessage(botToken: string, chatId: number, text: string) {
    try {
      await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text,
          parse_mode: "Markdown"
        })
      });
    } catch (err) {
      console.error("Error sendTelegramMessage:", err);
    }
  }

  // API Route: Telegram Webhook Ingress
  app.post("/api/telegram/webhook", async (req, res) => {
    const update = req.body;
    if (!update || !update.message) {
      return res.sendStatus(200); // Standard ACK
    }

    const message = update.message;
    const chatId = message.chat.id;
    const botToken = await getBotTokenFromFirestore();

    if (!botToken) {
      console.warn("Telegram message received but botToken is not yet configured on server.");
      return res.sendStatus(200);
    }

    try {
      let responseText = "";

      // 1. Text command handler
      if (message.text) {
        const text = message.text;
        if (text.startsWith("/start")) {
          responseText = `¡Hola! Soy tu asistente de Inteligencia Artificial para *SocioPrest* 🤖💰.

Puedo ayudarte a consultar tus cobranzas, el estado de tus préstamos y los saldos de tus deudores en tiempo real. 

*Podés escribirme cosas como:*
• _"¿Cuánto me debe Jesica Destefano este mes?"_
• _"¿Quién tiene cuotas vencidas del mes pasado?"_
• _"Resumen de deudores activos"_
• _"¿Cuáles cuotas vencen hoy?"_

*¡Y también podés mandarme notas de voz!* Las voy a escuchar nativamente y te responderé en base a la información real de tu negocio. ¡Probame ahora!`;
        } else {
          const agentRes = await runAgentQuery(text);
          responseText = agentRes.text;
        }
      }
      // 2. Multimodal voice note handler!
      else if (message.voice) {
        const fileId = message.voice.file_id;

        // Query file location from Telegram bot API
        const fileInfoRes = await fetch(`https://api.telegram.org/bot${botToken}/getFile?file_id=${fileId}`);
        const fileInfo: any = await fileInfoRes.json();

        if (fileInfo.ok && fileInfo.result?.file_path) {
          const filePath = fileInfo.result.file_path;
          const fileUrl = `https://api.telegram.org/file/bot${botToken}/${filePath}`;

          // Tell user we are analyzing voice note
          await sendTelegramMessage(botToken, chatId, "🎙️ _Escuchando tu nota de voz con Inteligencia Artificial de SocioPrest..._");

          // Download voice file
          const audioRes = await fetch(fileUrl);
          const arrayBuffer = await audioRes.arrayBuffer();
          const buffer = Buffer.from(arrayBuffer);
          const base64Data = buffer.toString("base64");

          // Assemble multimodal Gemini parameter
          const contents = [
            {
              inlineData: {
                data: base64Data,
                mimeType: "audio/ogg"
              }
            },
            {
              text: "Interpreta el mensaje de voz anterior del administrador de SocioPrest y responde su consulta utilizando las herramientas a tu disposición en la base de datos."
            }
          ];

          const agentRes = await runAgentQuery(contents);
          responseText = agentRes.text;
        } else {
          responseText = "⚠️ Disculpame, no pude descargar tu nota de voz desde los servidores de Telegram para analizarla.";
        }
      }

      if (responseText) {
        await sendTelegramMessage(botToken, chatId, responseText);
      }
    } catch (err: any) {
      console.error("Telegram webhook error:", err);
      await sendTelegramMessage(botToken, chatId, `⚠️ Ocurrió un error al procesar tu mensaje de voz/texto: ${err.message}`);
    }

    return res.sendStatus(200);
  });

  // Mount Vite middleware for development or serve built files in production
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
    
    // Catch-all route to serve and transform index.html for page loads inside dev/preview modes
    app.get("*", async (req, res, next) => {
      const url = req.originalUrl;
      try {
        let template = fs.readFileSync(
          path.resolve(process.cwd(), "index.html"),
          "utf-8"
        );
        template = await vite.transformIndexHtml(url, template);
        res.status(200).set({ "Content-Type": "text/html" }).end(template);
      } catch (e) {
        vite.ssrFixStacktrace(e as Error);
        next(e);
      }
    });
    console.log("Vite development server middleware and index.html catch-all mounted on Express wrapper.");
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
    console.log("Serving production build static files.");
  }

  app.listen(PORT, "0.0.0.0", async () => {
    console.log(`SocioPrest fullstack app is up and running on port ${PORT}`);

    // Self-configuration startup hook for user
    try {
      const userProvidedToken = "8750830011:AAGuQm_XOGSRFwyzMM78AfRF_EMdLx4JyP8"; // Cleaned completely, no spaces
      
      // Save locally first to guarantee fast loaded states
      try {
        fs.writeFileSync(localTokenPath, JSON.stringify({ 
          botToken: userProvidedToken, 
          updatedAt: new Date().toISOString() 
        }));
        console.log("Self-configuration hook: Main token saved/cleaned locally.");
      } catch (localWriteErr) {
        console.error("Self-configuration hook: failed to write locally:", localWriteErr);
      }

      // Save to Firestore as a dynamic sync (ignores permission errors)
      if (db) {
        try {
          const docRef = doc(db, 'telegram_config', 'config');
          await setDoc(docRef, { 
            botToken: userProvidedToken, 
            updatedAt: new Date().toISOString() 
          });
          console.log("Self-configuration hook: Token of Telegram saved dynamically inside Firestore document.");
        } catch (dbErr) {
          console.warn("Self-configuration startup hook Firestore write skipped (using local fallback):", dbErr);
        }
      }

      // Set Webhook for both URLs on startup
      const webhooksToRegister = [
        "https://ais-pre-mapbdkwuvjwdlhxj76pf4r-749186845593.us-east1.run.app/api/telegram/webhook",
        "https://ais-dev-mapbdkwuvjwdlhxj76pf4r-749186845593.us-east1.run.app/api/telegram/webhook"
      ];

      for (const webhookUrl of webhooksToRegister) {
        try {
          console.log(`Registering webhook for URL on startup: ${webhookUrl}`);
          const tgRes = await fetch(`https://api.telegram.org/bot${userProvidedToken}/setWebhook?url=${webhookUrl}`);
          const tgData: any = await tgRes.json();
          if (tgData.ok) {
            console.log(`Telegram Bot webhook successfully linked for ${webhookUrl}`);
          } else {
            console.warn(`Telegram Bot webhook rejected for ${webhookUrl}: ${tgData.description}`);
          }
        } catch (webhookErr) {
          console.error(`Failed to register webhook at ${webhookUrl}:`, webhookErr);
        }
      }
    } catch (startupErr) {
      console.error("Startup Telegram Setup Hook Error:", startupErr);
    }
  });
}

startServer();
