/**
 * AI Chatbot popup
 */
import React, { useEffect, useRef, useState } from "react";
import { X, Send, MessageCircle, Sparkles } from "lucide-react";
import { useStore } from "@/lib/store";
import api from "@/lib/api";
import ReactMarkdown from "react-markdown";

export default function ChatPopup() {
  const { chatOpen, setChatOpen, user } = useStore();
  const [messages, setMessages] = useState([
    { from: "ai", text: "Hey camper! I'm CampSmart AI. Tell me about your next trip — destination, season, group size — and I'll help you pack smart." },
  ]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [sessionId, setSessionId] = useState(() => localStorage.getItem("cs_chat_id") || (() => { const v = crypto.randomUUID(); localStorage.setItem("cs_chat_id", v); return v; })());
  const scrollRef = useRef(null);
  const prevUserRef = useRef(undefined);

  useEffect(() => {
    if (user !== null && prevUserRef.current !== undefined && prevUserRef.current !== user?.id) {
      const v = crypto.randomUUID();
      localStorage.setItem("cs_chat_id", v);
      setSessionId(v);
      setMessages([
        { from: "ai", text: "Hey camper! I'm CampSmart AI. Tell me about your next trip — destination, season, group size — and I'll help you pack smart." },
      ]);
    }
    if (user !== null) {
      prevUserRef.current = user?.id;
    }
  }, [user]);

  useEffect(() => { scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" }); }, [messages, chatOpen]);

  const send = async (e) => {
    e?.preventDefault();
    if (!input.trim() || busy) return;
    const msg = input.trim();
    setInput(""); setMessages((m) => [...m, { from: "user", text: msg }]); setBusy(true);
    try {
      const { data } = await api.post("/ai/chat", { session_id: sessionId, message: msg });
      setMessages((m) => [...m, { from: "ai", text: data.reply }]);
    } catch (e) {
      setMessages((m) => [...m, { from: "ai", text: "Hmm, the trail signal dropped. Try again in a moment." }]);
    } finally { setBusy(false); }
  };

  return (
    <>
      <button data-testid="ai-chat-fab" onClick={() => setChatOpen(true)} className={`fixed bottom-6 right-6 z-30 btn btn-primary !rounded-full !p-4 shadow-lg transition-transform ${chatOpen ? "scale-0" : "scale-100"}`}>
        <MessageCircle size={22}/>
      </button>
      {chatOpen && (
        <div data-testid="ai-chat-window" className="fixed bottom-6 right-6 z-40 w-[92vw] max-w-md h-[600px] max-h-[80vh] bg-bg-2 border border-line shadow-xl flex flex-col fade-up">
          <div className="flex items-center justify-between px-5 py-3 border-b border-line bg-primary text-white">
            <div className="flex items-center gap-2">
              <Sparkles size={18}/>
              <div>
                <div className="font-semibold text-sm">CampSmart AI</div>
                <div className="text-xs text-white/70">Your gear concierge</div>
              </div>
            </div>
            <button data-testid="ai-chat-close" onClick={() => setChatOpen(false)} className="hover:bg-white/10 p-1.5 rounded"><X size={18}/></button>
          </div>
          <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 flex flex-col">
            {messages.map((m, i) => (
              <div key={i} className={m.from === "user" ? "chat-bubble-user" : "chat-bubble-ai prose prose-sm prose-p:leading-snug prose-li:my-0 max-w-none dark:prose-invert"}>
                {m.from === "user" ? m.text : <ReactMarkdown>{m.text}</ReactMarkdown>}
              </div>
            ))}
            {busy && <div className="chat-bubble-ai"><span className="inline-flex gap-1"><span className="w-1.5 h-1.5 bg-secondary rounded-full animate-bounce"/><span className="w-1.5 h-1.5 bg-secondary rounded-full animate-bounce" style={{animationDelay:'0.1s'}}/><span className="w-1.5 h-1.5 bg-secondary rounded-full animate-bounce" style={{animationDelay:'0.2s'}}/></span></div>}
          </div>
          <form onSubmit={send} className="border-t border-line p-3 flex gap-2">
            <input data-testid="ai-chat-input" value={input} onChange={(e) => setInput(e.target.value)} placeholder="Ask about gear, trips, layering..." className="input"/>
            <button data-testid="ai-chat-send" type="submit" disabled={busy} className="btn btn-primary !px-4"><Send size={16}/></button>
          </form>
        </div>
      )}
    </>
  );
}
