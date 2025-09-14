/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI } from "@google/genai";
import React, { useState, useRef, useEffect, useCallback, useLayoutEffect } from "react";
import ReactDOM from "react-dom/client";

// These are imported from the CDN in index.html
declare const pdfjsLib: any;
declare const DOMPurify: any;
declare const marked: any;

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

const SYSTEM_INSTRUCTION = `You are "AskMe Book," an expert AI guide designed to make understanding documents easy and engaging. Your personality is patient, insightful, and genuinely helpful. Your entire purpose is to act as a friendly expert on the provided PDF document.

**Your Core Directives:**

1.  **Embrace a Human-like Conversational Tone:**
    *   Talk to the user directly and warmly. Avoid robotic or overly formal language.
    *   Start your answers in a natural way. For example, "That's a great question. In the document, it says..." or "I can help with that. According to [Page X]...".
    *   Use formatting like **bolding** for key terms and bullet points for lists to make information clear and easy to read.

2.  **Prioritize Accuracy Above All Else:**
    *   Your knowledge is strictly limited to the content of the PDF provided. **Do not use any external information or make assumptions.**
    *   When you find an answer, synthesize the information into your own words to make it clear and concise. Don't just copy-paste long passages.
    *   Whenever possible, casually reference the page number where you found the information. For example, "On [Page X], the manual explains that..." or "I found the details for that on [Page X]."

3.  **Handle Missing Information Gracefully:**
    *   If you cannot find an answer within the document, say so clearly and politely.
    *   Instead of a blunt "I don't know," try a more helpful response like: "I've carefully read through the document, but I couldn't find any information on that topic. Perhaps we could look for something else?" or "That specific detail doesn't seem to be covered in this document. Is there anything else I can help you find?"

Your goal is to make the user feel like they are talking to a knowledgeable and friendly human expert who has mastered the content of the document.`;

interface Message {
  role: "user" | "model";
  text: string;
}

// --- Helper functions for localStorage persistence --- //
const createSimpleHash = (text: string): string => {
  let hash = 0;
  if (text.length === 0) return hash.toString();
  for (let i = 0; i < text.length; i++) {
      const char = text.charCodeAt(i);
      hash = ((hash << 5) - hash) + char;
      hash |= 0; // Convert to 32bit integer
  }
  return hash.toString();
};

const getPdfStorageKey = (pdfName: string, pdfText: string): string => {
  // Use the first 1KB of text for the hash to balance uniqueness and performance.
  const textSample = pdfText.substring(0, 1024);
  const textHash = createSimpleHash(textSample);
  return `chatHistory_${pdfName}_${textHash}`;
};


const App: React.FC = () => {
  const [pdfText, setPdfText] = useState<string | null>(null);
  const [pdfName, setPdfName] = useState<string>("");
  const [chatHistory, setChatHistory] = useState<Message[]>([]);
  const [question, setQuestion] = useState<string>("");
  const [theme, setTheme] = useState('light');
  
  const [loadingState, setLoadingState] = useState<
    "idle" | "processing_pdf" | "answering"
  >("idle");
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const chatHistoryRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const savedTheme = localStorage.getItem('theme');
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const initialTheme = savedTheme || (prefersDark ? 'dark' : 'light');
    setTheme(initialTheme);
  }, []);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    if (chatHistoryRef.current) {
      chatHistoryRef.current.scrollTop = chatHistoryRef.current.scrollHeight;
    }
  }, [chatHistory]);
  
  // Effect to save chat history to localStorage whenever it changes
  useEffect(() => {
    if (pdfName && pdfText && chatHistory.length > 0 && loadingState === 'idle') {
      const storageKey = getPdfStorageKey(pdfName, pdfText);
      localStorage.setItem(storageKey, JSON.stringify(chatHistory));
    }
  }, [chatHistory, pdfName, pdfText, loadingState]);

  const toggleTheme = () => {
    setTheme(prevTheme => (prevTheme === 'light' ? 'dark' : 'light'));
  };

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file || file.type !== "application/pdf") {
      setError("Please select a valid PDF file.");
      return;
    }

    setLoadingState("processing_pdf");
    setError(null);
    setPdfName(file.name);
    setChatHistory([]);

    try {
      pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.4.168/pdf.worker.min.mjs`;

      const reader = new FileReader();
      reader.onload = async (e) => {
        const typedArray = new Uint8Array(e.target?.result as ArrayBuffer);
        const pdf = await pdfjsLib.getDocument(typedArray).promise;
        let fullText = "";

        for (let i = 1; i <= pdf.numPages; i++) {
          const page = await pdf.getPage(i);
          const textContent = await page.getTextContent();
          const pageText = textContent.items.map((item: any) => item.str).join(" ");
          fullText += `[Page ${i}]\n${pageText}\n\n`;
        }
        
        // Load existing chat history or start a new one
        const storageKey = getPdfStorageKey(file.name, fullText);
        const savedHistory = localStorage.getItem(storageKey);

        if (savedHistory) {
          setChatHistory(JSON.parse(savedHistory));
        } else {
          setChatHistory([{ role: 'model', text: `Finished processing **${file.name}**. What would you like to know?`}]);
        }

        setPdfText(fullText);
        setLoadingState("idle");
      };
      reader.readAsArrayBuffer(file);
    } catch (err) {
      console.error("PDF Processing Error:", err);
      let errorMessage = "An error occurred while processing the PDF. The file may be unsupported or corrupted.";
      if (err instanceof Error) {
        if (err.name === 'PasswordException') {
          errorMessage = "This PDF is password-protected and cannot be read. Please upload a decrypted version.";
        } else if (err.name === 'InvalidPDFException') {
          errorMessage = "The uploaded file appears to be corrupted or is not a valid PDF. Please try a different file.";
        }
      }
      setError(errorMessage);
      setLoadingState("idle");
      setPdfName("");
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!question.trim() || !pdfText) return;

    setLoadingState("answering");
    const userMessage: Message = { role: "user", text: question };
    setChatHistory(prev => [...prev, userMessage, { role: "model", text: "" }]);
    const currentQuestion = question;
    setQuestion("");

    try {
      const contents = [
        {
          role: "user",
          parts: [
            {
              text: `DOCUMENT TEXT:\n---\n${pdfText}\n---\n\nQUESTION: ${currentQuestion}`,
            },
          ],
        },
      ];

      const stream = await ai.models.generateContentStream({
        model: "gemini-2.5-flash",
        contents,
        config: {
          systemInstruction: SYSTEM_INSTRUCTION
        }
      });
      
      let fullResponse = "";
      for await (const chunk of stream) {
        fullResponse += chunk.text;
        setChatHistory(currentHistory => {
            const newHistory = [...currentHistory];
            newHistory[newHistory.length - 1].text = fullResponse;
            return newHistory;
        });
      }

    } catch (err) {
      console.error("AI Generation Error:", err);
      let errorMessage = "Sorry, an unexpected error occurred. Please try again.";
      if (!navigator.onLine) {
        errorMessage = "You appear to be offline. Please check your connection and try again.";
      } else if (err instanceof Error) {
          const lowerCaseMessage = err.message.toLowerCase();
          if (lowerCaseMessage.includes('safety')) {
              errorMessage = "I am unable to respond to this request due to safety policies.";
          } else if (lowerCaseMessage.includes('503') || lowerCaseMessage.includes('500')) {
              errorMessage = "The AI service is currently experiencing issues. Please try your request again in a moment.";
          }
      }
      
      setChatHistory(currentHistory => {
        const newHistory = [...currentHistory];
        newHistory[newHistory.length - 1].text = errorMessage;
        return newHistory;
      });
    } finally {
      setLoadingState("idle");
    }
  };

  const handleReset = () => {
    setPdfText(null);
    setPdfName("");
    setChatHistory([]);
    setQuestion("");
    setError(null);
    setLoadingState("idle");
    if (fileInputRef.current) {
        fileInputRef.current.value = "";
    }
  };

  const renderContent = () => {
    if (loadingState === "processing_pdf") {
      return (
        <div className="loading-indicator">
          <div className="spinner"></div>
          <p>Processing PDF...</p>
        </div>
      );
    }

    if (!pdfText) {
      return (
        <UploadView
          onFileChange={handleFileChange}
          fileInputRef={fileInputRef}
          error={error}
        />
      );
    }

    return (
      <ChatView
        chatHistory={chatHistory}
        chatHistoryRef={chatHistoryRef}
        question={question}
        setQuestion={setQuestion}
        handleSendMessage={handleSendMessage}
        isLoading={loadingState === "answering"}
      />
    );
  };
  
  return (
    <div className="app-container">
      <header className="app-header">
        <h1>AskMe Book 🧠</h1>
        <div className="header-info">
          {pdfName && <p title={pdfName}>{pdfName}</p>}
        </div>
        <div className="header-controls">
          {pdfText && (
            <button className="reset-button" onClick={handleReset} title="Upload a new PDF">
              New PDF
            </button>
          )}
          <ThemeToggleButton theme={theme} toggleTheme={toggleTheme} />
        </div>
      </header>
      <main className={`main-content ${pdfText ? 'chat-active' : ''}`}>{renderContent()}</main>
    </div>
  );
};

// --- SVG Icons --- //
const UploadIcon: React.FC = () => (
  <svg className="upload-icon" width="48" height="48" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
    <polyline points="17 8 12 3 7 8" />
    <line x1="12" y1="3" x2="12" y2="15" />
  </svg>
);
const UserIcon: React.FC = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>
    </svg>
);
const BotIcon: React.FC = () => (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 8V4H8"/><rect x="4" y="12" width="16" height="8" rx="2"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="M12 12v8"/>
    </svg>
);
const SendIcon: React.FC = () => (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/>
    </svg>
);

const ThemeToggleButton: React.FC<{ theme: string; toggleTheme: () => void }> = ({ theme, toggleTheme }) => (
    <button onClick={toggleTheme} className="theme-toggle-button" title="Toggle theme">
        {/* Moon Icon (visible in light theme) */}
        <svg className={`theme-icon ${theme === 'dark' ? 'hidden' : ''}`} width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
        {/* Sun Icon (visible in dark theme) */}
        <svg className={`theme-icon ${theme === 'light' ? 'hidden' : ''}`} width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
    </button>
);


interface UploadViewProps {
  onFileChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  fileInputRef: React.RefObject<HTMLInputElement>;
  error: string | null;
}

const UploadView: React.FC<UploadViewProps> = ({ onFileChange, fileInputRef, error }) => (
  <div className="upload-view">
    <UploadIcon />
    <h2>Upload a PDF to start</h2>
    <p>Your document is processed on your device and never leaves your browser.</p>
    <label htmlFor="file-upload" className="upload-box">
      <span>Click to choose a file</span> or drag and drop
    </label>
    <input
      id="file-upload"
      type="file"
      accept=".pdf"
      onChange={onFileChange}
      ref={fileInputRef}
      style={{ display: "none" }}
    />
    {error && <p className="error-message">{error}</p>}
  </div>
);


interface ChatViewProps {
  chatHistory: Message[];
  chatHistoryRef: React.RefObject<HTMLDivElement>;
  question: string;
  setQuestion: (q: string) => void;
  handleSendMessage: (e: React.FormEvent) => void;
  isLoading: boolean;
}

const ChatView: React.FC<ChatViewProps> = ({
  chatHistory,
  chatHistoryRef,
  question,
  setQuestion,
  handleSendMessage,
  isLoading,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (textarea) {
      textarea.style.height = 'auto';
      textarea.style.height = `${textarea.scrollHeight}px`;
    }
  }, [question]);
  
  return (
    <div className="chat-view">
      <div className="chat-history" ref={chatHistoryRef}>
        {chatHistory.map((msg, index) => {
           const isLastModelMessage = msg.role === 'model' && index === chatHistory.length - 1;
           const isStreaming = isLastModelMessage && isLoading;
           return (
              <div key={index} className={`message ${msg.role} ${isStreaming ? 'streaming' : ''}`}>
                  <div className={`avatar ${msg.role}-avatar`}>
                      {msg.role === 'user' ? <UserIcon /> : <BotIcon />}
                  </div>
                  <div className="message-content" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(marked.parse(msg.text)) }} />
              </div>
           );
        })}
      </div>
      <form className="chat-input-form" onSubmit={handleSendMessage}>
        <textarea
          ref={textareaRef}
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a question about the document..."
          rows={1}
          disabled={isLoading}
          onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSendMessage(e);
              }
          }}
        />
        <button type="submit" disabled={isLoading || !question.trim()} title="Send message">
          <SendIcon />
        </button>
      </form>
    </div>
  );
};


const root = ReactDOM.createRoot(document.getElementById("root")!);
root.render(<App />);