"use client";

import { useState, useSyncExternalStore } from "react";
import { Check, Copy, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";

const noSubscribe = () => () => {};

export function InviteLink({ token }: { token: string }) {
  const [copied, setCopied] = useState(false);
  // False on the server, real value on the client, without a hydration mismatch.
  const canShare = useSyncExternalStore(
    noSubscribe,
    () => "share" in navigator,
    () => false,
  );
  const path = `/einladung/${token}`;
  // Only used in event handlers, so window is always available.
  const fullUrl = () => `${window.location.origin}${path}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(fullUrl());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked; the link stays visible.
    }
  }

  async function share() {
    try {
      await navigator.share({ title: "Einladung zu Originals", url: fullUrl() });
    } catch {
      // Cancelled by the user.
    }
  }

  return (
    <div className="flex items-center gap-2">
      <code className="min-w-0 flex-1 break-all text-xs">{path}</code>
      <Button type="button" variant="outline" size="sm" onClick={copy} aria-label="Einladungslink kopieren">
        {copied ? <Check /> : <Copy />}
        {copied ? "Kopiert" : "Kopieren"}
      </Button>
      {canShare && (
        <Button type="button" variant="outline" size="icon" onClick={share} aria-label="Einladungslink teilen">
          <Share2 />
        </Button>
      )}
    </div>
  );
}
