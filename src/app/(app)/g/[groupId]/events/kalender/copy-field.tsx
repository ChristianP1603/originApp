"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function CopyField({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked; the field stays selectable.
    }
  }

  return (
    <div className="flex gap-2">
      <Input readOnly value={value} aria-label="Kalenderlink" onFocus={(e) => e.currentTarget.select()} />
      <Button type="button" variant="outline" size="icon" onClick={copy} aria-label="Link kopieren">
        {copied ? <Check /> : <Copy />}
      </Button>
    </div>
  );
}
