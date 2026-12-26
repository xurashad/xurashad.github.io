"use client";

import dynamic from "next/dynamic";

const ChatbotApp = dynamic(() => import("./ChatbotApp"), {
  ssr: false,
  loading: () => (
    <div
      className="bg-slate-50 text-slate-600 dark:bg-[#0f1115] dark:text-[#94a3b8]"
      style={{
        height: "100dvh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontFamily: "'Inter', sans-serif",
        fontSize: "0.9rem",
      }}
    >
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: "2rem", marginBottom: 12 }}>🤖</div>
        <div>Loading AI Chatbot…</div>
      </div>
    </div>
  ),
});

export default function ChatbotClient() {
  return <ChatbotApp />;
}
