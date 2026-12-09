import type { Metadata } from "next";
import ChatbotClient from "./ChatbotClient";
import { AppJsonLd } from "@/components/seo/AppJsonLd";
import { buildAppMetadata } from "@/lib/appSeo";

export const metadata: Metadata = buildAppMetadata("ai-chatbot");

export default function ChatbotPage() {
  return (
    <>
      <AppJsonLd slug="ai-chatbot" />
      <ChatbotClient />
    </>
  );
}
