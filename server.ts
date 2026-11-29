import express from "express";
import path from "path";
import crypto from "crypto";
import fs from "fs";
import cors from "cors";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";

interface FirebaseAppletConfig {
  apiKey?: string;
  projectId?: string;
}

function loadFirebaseConfig(): FirebaseAppletConfig {
  try {
    const raw = fs.readFileSync(path.join(process.cwd(), "firebase-applet-config.json"), "utf-8");
    return JSON.parse(raw) as FirebaseAppletConfig;
  } catch {
    return {};
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(cors());
  app.use(express.json({ limit: '50mb' }));

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });
  const telegramSessionSecret =
    process.env.TELEGRAM_SESSION_SECRET || crypto.randomBytes(32).toString("hex");
  const telegramBotUrl = process.env.TELEGRAM_BOT_URL || "https://t.me/arura_bot";
  const firebaseConfig = loadFirebaseConfig();
  const BOOTSTRAPPED_ADMIN_EMAIL = "chanthan25c@gmail.com";
  const adminEmails = new Set(
    [
      BOOTSTRAPPED_ADMIN_EMAIL,
      ...(process.env.ADMIN_EMAILS ? process.env.ADMIN_EMAILS.split(",").map((s) => s.trim().toLowerCase()) : []),
    ].filter(Boolean)
  );

  // ផ្ទៀងផ្ទាត់ហត្ថលេខា HMAC-SHA256 នៃ Telegram Mini App initData
  const verifyTelegramInitData = (initData: string, botToken: string) => {
    const params = new URLSearchParams(initData);
    const hash = params.get("hash");

    if (!hash || !/^[0-9a-f]{64}$/i.test(hash)) {
      return { valid: false as const, error: "Invalid Telegram signature format" };
    }

    const authDateStr = params.get("auth_date");
    const authDate = authDateStr ? Number(authDateStr) : NaN;
    const nowSec = Math.floor(Date.now() / 1000);
    if (!Number.isFinite(authDate) || authDate > nowSec + 300 || nowSec - authDate > 86400) {
      return { valid: false as const, error: "Telegram auth_date expired or invalid" };
    }

    const pairs: string[] = [];
    params.forEach((value, key) => {
      if (key !== "hash") {
        pairs.push(`${key}=${value}`);
      }
    });
    pairs.sort();
    const dataCheckString = pairs.join("\n");

    const secretKey = crypto
      .createHmac("sha256", "WebAppData")
      .update(botToken)
      .digest();
    const calculatedHash = crypto
      .createHmac("sha256", secretKey)
      .update(dataCheckString)
      .digest("hex");

    const expectedBuf = Buffer.from(calculatedHash, "hex");
    const receivedBuf = Buffer.from(hash, "hex");
    if (
      expectedBuf.length !== receivedBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, receivedBuf)
    ) {
      return { valid: false as const, error: "Telegram initData signature mismatch" };
    }

    let user: Record<string, unknown> | null = null;
    const userRaw = params.get("user");
    if (userRaw) {
      try {
        const parsed = JSON.parse(userRaw);
        if (parsed && typeof parsed === "object" && typeof parsed.id === "number") {
          user = parsed;
        }
      } catch {
        return { valid: false as const, error: "Invalid Telegram user payload" };
      }
    }

    return { valid: true as const, user, authDate };
  };

  // បង្កើត និងផ្ទៀងផ្ទាត់ Token សម័យប្រើប្រាស់ Telegram (មិនជឿលើ User ID ពី Frontend ទេ)
  const signTelegramSessionToken = (user: Record<string, unknown> | null) => {
    const nowSec = Math.floor(Date.now() / 1000);
    const payload = Buffer.from(
      JSON.stringify({
        tgId: user?.id ?? null,
        username: user?.username ?? null,
        firstName: user?.first_name ?? null,
        lastName: user?.last_name ?? null,
        photoUrl: user?.photo_url ?? null,
        iat: nowSec,
        exp: nowSec + 86400,
      })
    ).toString("base64url");
    const sig = crypto
      .createHmac("sha256", telegramSessionSecret)
      .update(payload)
      .digest("base64url");
    return `${payload}.${sig}`;
  };

  const verifyTelegramSessionToken = (token: string) => {
    const parts = token.split(".");
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    if (!payload || !sig) return null;

    const expectedSig = crypto
      .createHmac("sha256", telegramSessionSecret)
      .update(payload)
      .digest("base64url");
    const expectedBuf = Buffer.from(expectedSig);
    const actualBuf = Buffer.from(sig);
    if (
      expectedBuf.length !== actualBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, actualBuf)
    ) {
      return null;
    }

    try {
      const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf-8"));
      const nowSec = Math.floor(Date.now() / 1000);
      if (!parsed || typeof parsed.exp !== "number" || parsed.exp < nowSec) {
        return null;
      }
      return parsed as {
        tgId: number | null;
        username: string | null;
        firstName: string | null;
        lastName: string | null;
        photoUrl: string | null;
        iat: number;
        exp: number;
      };
    } catch {
      return null;
    }
  };

  // ផ្ទៀងផ្ទាត់ Firebase ID Token នៅលើ Server
  const verifyFirebaseIdToken = async (idToken: string) => {
    if (!firebaseConfig.apiKey || !idToken) return null;
    try {
      const res = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ idToken }),
        }
      );
      if (!res.ok) return null;
      const data = (await res.json()) as {
        users?: Array<{
          localId: string;
          email?: string;
          emailVerified?: boolean;
          displayName?: string;
        }>;
      };
      const fbUser = data.users?.[0];
      if (!fbUser?.localId) return null;
      return fbUser;
    } catch {
      return null;
    }
  };

  const requireVerifiedAdmin = async (req: express.Request, res: express.Response) => {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) {
      res.status(401).json({ isAdmin: false, error: "Missing authorization token" });
      return null;
    }
    const fbUser = await verifyFirebaseIdToken(token);
    if (!fbUser || !fbUser.email || !fbUser.emailVerified) {
      res.status(401).json({ isAdmin: false, error: "Invalid or unverified user token" });
      return null;
    }
    if (!adminEmails.has(fbUser.email.toLowerCase())) {
      res.status(403).json({ isAdmin: false, error: "Administrator access required" });
      return null;
    }
    return fbUser;
  };

  // Telegram Mini App Routes
  app.get("/api/telegram/config", async (_req, res) => {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    if (!botToken) {
      return res.json({
        configured: false,
        botConnected: false,
        botUsername: null,
        botUrl: telegramBotUrl,
      });
    }

    try {
      const tgRes = await fetch(`https://api.telegram.org/bot${botToken}/getMe`);
      const tgJson = (await tgRes.json()) as {
        ok?: boolean;
        result?: { username?: string; first_name?: string };
      };
      return res.json({
        configured: true,
        botConnected: Boolean(tgJson?.ok),
        botUsername: tgJson?.result?.username ?? null,
        botUrl: tgJson?.result?.username
          ? `https://t.me/${tgJson.result.username}`
          : telegramBotUrl,
      });
    } catch {
      return res.json({
        configured: true,
        botConnected: false,
        botUsername: null,
        botUrl: telegramBotUrl,
      });
    }
  });

  app.post("/api/telegram/verify", (req, res) => {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    if (!botToken) {
      return res.status(503).json({
        valid: false,
        configured: false,
        botUrl: telegramBotUrl,
        error: "TELEGRAM_BOT_TOKEN is not configured on the server",
      });
    }

    const { initData } = req.body ?? {};
    if (typeof initData !== "string" || initData.length === 0 || initData.length > 8192) {
      return res.status(400).json({
        valid: false,
        configured: true,
        error: "Invalid initData payload",
      });
    }

    const verification = verifyTelegramInitData(initData, botToken);
    if (!verification.valid) {
      return res.status(401).json({
        valid: false,
        configured: true,
        error: verification.error,
      });
    }

    const sessionToken = signTelegramSessionToken(verification.user);

    return res.json({
      valid: true,
      configured: true,
      user: verification.user,
      sessionToken,
      botUrl: telegramBotUrl,
    });
  });

  app.get("/api/auth/telegram/me", (req, res) => {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const verified = token ? verifyTelegramSessionToken(token) : null;
    if (!verified || !verified.tgId) {
      return res.status(401).json({ authenticated: false, error: "Invalid or expired Telegram session" });
    }
    return res.json({
      authenticated: true,
      user: {
        id: verified.tgId,
        username: verified.username,
        first_name: verified.firstName,
        last_name: verified.lastName,
        photo_url: verified.photoUrl,
      },
    });
  });

  app.post("/api/telegram/link-account", async (req, res) => {
    const authHeader = req.headers.authorization || "";
    const idToken = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const fbUser = await verifyFirebaseIdToken(idToken);
    if (!fbUser) {
      return res.status(401).json({ linked: false, error: "Invalid Firebase authentication" });
    }

    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    if (!botToken) {
      return res.status(503).json({ linked: false, error: "TELEGRAM_BOT_TOKEN is not configured" });
    }

    const { initData } = req.body ?? {};
    if (typeof initData !== "string" || initData.length === 0 || initData.length > 8192) {
      return res.status(400).json({ linked: false, error: "Invalid initData payload" });
    }

    const verification = verifyTelegramInitData(initData, botToken);
    if (!verification.valid || !verification.user) {
      return res.status(401).json({ linked: false, error: verification.error || "Verification failed" });
    }

    return res.json({
      linked: true,
      firebaseUid: fbUser.localId,
      telegramUser: verification.user,
    });
  });

  // Admin Verification & System Status Routes
  app.post("/api/admin/verify-session", async (req, res) => {
    const adminUser = await requireVerifiedAdmin(req, res);
    if (!adminUser) return;
    return res.json({
      isAdmin: true,
      uid: adminUser.localId,
      email: adminUser.email,
    });
  });

  app.get("/api/admin/system-status", async (req, res) => {
    const adminUser = await requireVerifiedAdmin(req, res);
    if (!adminUser) return;
    return res.json({
      isAdmin: true,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      telegramConfigured: Boolean(process.env.TELEGRAM_BOT_TOKEN),
      telegramBotUrl,
      uptimeSec: Math.floor(process.uptime()),
      nodeVersion: process.version,
      environment: process.env.NODE_ENV || "development",
    });
  });

  // API Routes
  app.post("/api/gemini/chat", async (req, res) => {
    try {
      const { 
        prompt, 
        history, 
        model, 
        systemInstruction,
        temperature,
        maxOutputTokens,
        stopSequences,
        safetySettings,
        topP,
        topK
      } = req.body;
      const contents = [];
      if (history && history.length > 0) {
         history.forEach((msg: any) => {
            contents.push({
               role: msg.role === 'model' ? 'model' : 'user',
               parts: [{ text: msg.content || '' }]
            });
         });
      }
      contents.push({ role: 'user', parts: [{ text: prompt }] });

      // Build generation config
      const generationConfig: any = {
        systemInstruction: systemInstruction
      };
      
      if (typeof temperature === 'number') generationConfig.temperature = temperature;
      if (typeof maxOutputTokens === 'number') generationConfig.maxOutputTokens = maxOutputTokens;
      if (Array.isArray(stopSequences) && stopSequences.length > 0) generationConfig.stopSequences = stopSequences;
      if (Array.isArray(safetySettings) && safetySettings.length > 0) generationConfig.safetySettings = safetySettings;
      if (typeof topP === 'number') generationConfig.topP = topP;
      if (typeof topK === 'number') generationConfig.topK = topK;

      const responseStream = await ai.models.generateContentStream({
        model: model || "gemini-3.5-flash",
        contents: contents,
        config: generationConfig
      });
      
      res.setHeader('Content-Type', 'text/plain');
      for await (const chunk of responseStream) {
        if (chunk.text) {
          res.write(chunk.text);
        }
      }
      res.end();
    } catch (error) {
      console.error("Gemini Chat Error:", error);
      res.status(500).json({ error: "Failed to process AI request" });
    }
  });

  app.post("/api/gemini/generate", async (req, res) => {
    try {
      const { prompt, model } = req.body;
      const result = await ai.models.generateContent({
        model: model || "gemini-3.5-flash",
        contents: prompt
      });
      res.json({ text: result.text });
    } catch (error) {
      console.error("Gemini Generate Error:", error);
      res.status(500).json({ error: "Failed to generate AI content" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`ARURA Server running on http://localhost:${PORT}`);
  });
}

startServer();
