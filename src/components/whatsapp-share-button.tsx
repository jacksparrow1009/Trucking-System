"use client";

import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

export function WhatsAppShareButton({
  message,
  phone,
  label = "Share on WhatsApp",
  size = "default",
}: {
  message: string;
  phone?: string | null;
  label?: string;
  size?: "sm" | "default" | "lg";
}) {
  const href = buildWhatsAppUrl(message, phone);
  return (
    <Button
      asChild
      size={size}
      variant="outline"
      className="border-emerald-300 text-emerald-800 hover:bg-emerald-50 hover:text-emerald-900"
    >
      <a href={href} target="_blank" rel="noopener noreferrer">
        <MessageCircle className="h-4 w-4" />
        {label}
      </a>
    </Button>
  );
}
