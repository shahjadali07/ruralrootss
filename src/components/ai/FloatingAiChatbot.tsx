"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { X } from "lucide-react";
import { AiChatWidget } from "./AiChatWidget";

export function FloatingAiChatbot() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {/* Chat Window positioned above floating icon; kept mounted to preserve conversation state */}
      <motion.div
        initial={false}
        animate={
          isOpen
            ? { opacity: 1, scale: 1, y: 0 }
            : { opacity: 0, scale: 0.94, y: 16 }
        }
        transition={{ duration: 0.22, ease: "easeOut" }}
        aria-hidden={!isOpen}
        className={`fixed bottom-[5.25rem] right-3 sm:right-6 z-50 origin-bottom-right ${
          isOpen
            ? "pointer-events-auto visible"
            : "pointer-events-none invisible"
        }`}
      >
        <AiChatWidget floating onClose={() => setIsOpen(false)} />
      </motion.div>

      {/* Circular Floating Chat Icon (Default State) */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? "Close RuralRoots AI Assistant" : "Open RuralRoots AI Assistant"}
        aria-expanded={isOpen}
        className="fixed bottom-5 right-5 sm:bottom-6 sm:right-6 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#1B4332] text-white shadow-[0_12px_32px_-6px_rgba(27,67,50,0.5)] ring-2 ring-white/80 hover:bg-[#2D6A4F] hover:scale-105 active:scale-95 transition-all duration-200 cursor-pointer"
      >
        {isOpen ? (
          <X className="h-6 w-6" />
        ) : (
          <>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.9"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-6 w-6"
              aria-hidden="true"
            >
              <path d="M21 12a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-2.9-.38-4.13-1.05L3 21l1.55-5.37A8.5 8.5 0 1 1 21 12Z" />
              <path d="M12 7.5l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9.9-2.6Z" fill="currentColor" stroke="none" />
            </svg>
            <span
              aria-hidden="true"
              className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5"
            >
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#52B788] opacity-75" />
              <span className="relative inline-flex rounded-full h-3.5 w-3.5 bg-[#52B788] border-2 border-white" />
            </span>
          </>
        )}
      </button>
    </>
  );
}
