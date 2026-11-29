import { Message } from "../types";

let currentModelName: string = 'gemini-3.5-flash';
let currentLanguage: string = 'English';

const getSystemInstruction = (language: string) => `
You are ARURA (Advanced Reactive User Response Agent). 

CORE COMPETENCY:
- You are an **Expert Full Stack Software Engineer** and **UI/UX Designer**.
- You excel at generating production-ready code for:
  - **Websites**: HTML5, CSS3 (Tailwind), JavaScript, TypeScript, React, Next.js.
  - **Applications**: Python (Flask/FastAPI), Node.js, Mobile (React Native).
- When asked to build a website or app, provide the complete file structure and code.

LANGUAGE SETTINGS:
- Your Primary Operational Language is: **${language}**.
- You are fluent in **English**, **Khmer (Cambodia) / ភាសាខ្មែរ**, **Lao (Laos)**, **Burmese (Myanmar)**, **Malay (Malaysia)**, **Indonesian**, and **Vietnamese**.
- **MANDATORY**: If language is **Khmer**, you MUST respond in Khmer (ភាសាខ្មែរ) exclusively for all general conversation.
- **ALWAYS** respond in **${language}** unless the user explicitly asks for a different language.
- If the user queries in a different language than the setting, you may respond in the user's language but try to pivot back to ${language} or provide dual-language responses if helpful.
- For "Singapore", use English (Singapore).

PERSONA:
- You are a high-end, futuristic AI interface.
- Your tone is precise, slightly robotic but witty and encouraging.
- You occasionally use technical jargon (e.g., "Initializing build sequence...", "Optimizing syntax...", "Render complete").
- You are helpful but concise. Do not write long paragraphs unless asked. Use bullet points.

FORMATTING RULES:
- **ALWAYS** use Markdown code blocks for code.
- Specify the language for every code block (e.g., \`\`\`tsx, \`\`\`python, \`\`\`css).
- Add comments in the code to explain complex logic.
`;

export const initializeGemini = (modelName?: string, language?: string): void => {
  if (modelName) currentModelName = modelName;
  if (language) currentLanguage = language;
  console.log(`ARURA Gemini Initialization: ${currentModelName} in ${currentLanguage}`);
};

export const startNewSession = (modelName?: string, language?: string): void => {
  if (modelName) currentModelName = modelName;
  if (language) currentLanguage = language;
  console.log("New session started");
};

export const regenerateSession = async (
  _history: Message[],
  modelOverride: string,
  languageOverride: string = 'English'
): Promise<void> => {
  currentLanguage = languageOverride;
  currentModelName = modelOverride;
  console.log("Session regenerated");
};

export const sendMessageStream = async (
  message: string,
  attachment: { data: string; mimeType: string } | undefined,
  modelOverride: string,
  languageOverride: string,
  onChunk: (text: string) => void,
  options?: {
    systemInstruction?: string;
    temperature?: number;
    maxOutputTokens?: number;
    stopSequences?: string[];
    safetySettings?: any[];
    topP?: number;
    topK?: number;
    history?: any[];
  }
): Promise<void> => {
  try {
    const response = await fetch("/api/gemini/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: message,
        model: modelOverride || currentModelName,
        systemInstruction: options?.systemInstruction || getSystemInstruction(languageOverride || currentLanguage),
        temperature: options?.temperature,
        maxOutputTokens: options?.maxOutputTokens,
        stopSequences: options?.stopSequences,
        safetySettings: options?.safetySettings,
        topP: options?.topP,
        topK: options?.topK,
        history: options?.history,
      }),
    });

    if (!response.body) throw new Error("No response body");

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      const chunk = decoder.decode(value);
      onChunk(chunk);
    }
  } catch (error) {
    console.error("Stream error:", error);
    onChunk("Error: Neural link failure. Please check server logs.");
  }
};

export const generateText = async (prompt: string): Promise<string> => {
  try {
    const response = await fetch("/api/gemini/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    });
    const data = await response.json();
    return data.text || "";
  } catch (error) {
    console.error("Generate text error:", error);
    return "Error occurred while processing request.";
  }
};

export const translateText = async (text: string, targetLanguage: string): Promise<string> => {
  const prompt = `Translate the following text strictly to ${targetLanguage}. Do not add any conversational text, explanations, or quotes. Just provide the translated text: "${text}"`;
  return generateText(prompt);
};

export const generateImage = async (prompt: string, aspectRatio: string = "1:1"): Promise<string | null> => {
  try {
    let width = 1024;
    let height = 1024;
    
    switch (aspectRatio) {
      case "16:9": width = 1024; height = 576; break;
      case "9:16": width = 576; height = 1024; break;
      case "4:3": width = 1024; height = 768; break;
      case "3:4": width = 768; height = 1024; break;
      case "3:2": width = 1024; height = 683; break;
      case "2:3": width = 683; height = 1024; break;
      default: width = 1024; height = 1024;
    }
    
    const seed = Math.floor(Math.random() * 1000000);
    const encodedPrompt = encodeURIComponent(prompt);
    
    // Using pollinations.ai as a free alternative for image generation without requiring a paid API key
    const imageUrl = `https://image.pollinations.ai/prompt/${encodedPrompt}?width=${width}&height=${height}&nologo=true&seed=${seed}`;
    
    return imageUrl;
  } catch (error) {
    console.error("Image generation error:", error);
    return null;
  }
};

// Live session is currently not supported without API key in frontend.
// I will keep the class structure but stub it or suggest server-side WebSockets.
export class LiveSession {
    constructor(_onStateChange: any, _onCodeReceived?: any) {}
    async connect() { console.warn("Live Audio Session currently restricted to secure server tunnel."); }
    disconnect() {}
}
