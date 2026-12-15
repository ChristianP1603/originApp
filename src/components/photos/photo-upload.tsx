"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { registerPhotoAction } from "@/lib/actions/photos";
import {
  MAX_FULL_EDGE,
  MAX_PHOTOS_PER_UPLOAD,
  MAX_SOURCE_BYTES,
  MAX_THUMB_EDGE,
  PHOTO_BUCKET,
  photoPath,
  scaledSize,
  thumbPath,
} from "@/lib/domain/photos";

/** Decodes the file (respecting the camera orientation) and re-encodes it as a smaller JPEG. */
async function shrink(file: File, maxEdge: number, quality: number): Promise<Blob> {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const { width, height } = scaledSize(bitmap.width, bitmap.height, maxEdge);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("no canvas");
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
  if (!blob) throw new Error("encode failed");
  return blob;
}

export function PhotoUpload({ groupId, eventId }: { groupId: string; eventId: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const list = Array.from(files).slice(0, MAX_PHOTOS_PER_UPLOAD);
    setBusy(true);
    setError(null);
    const supabase = createClient();
    let done = 0;
    let failed = 0;

    for (const file of list) {
      setStatus(`Foto ${done + failed + 1} von ${list.length} wird hochgeladen ...`);
      try {
        if (!file.type.startsWith("image/") || file.size > MAX_SOURCE_BYTES) throw new Error("rejected");
        const [full, thumb] = await Promise.all([
          shrink(file, MAX_FULL_EDGE, 0.82),
          shrink(file, MAX_THUMB_EDGE, 0.75),
        ]);
        const path = photoPath(groupId, eventId, crypto.randomUUID());
        const options = { contentType: "image/jpeg", upsert: false };
        const up1 = await supabase.storage.from(PHOTO_BUCKET).upload(path, full, options);
        if (up1.error) throw up1.error;
        const up2 = await supabase.storage.from(PHOTO_BUCKET).upload(thumbPath(path), thumb, options);
        if (up2.error) throw up2.error;
        const result = await registerPhotoAction({ groupId, eventId, path });
        if (result?.error) throw new Error(result.error);
        done += 1;
      } catch {
        failed += 1;
      }
    }

    setBusy(false);
    setStatus(null);
    if (inputRef.current) inputRef.current.value = "";
    if (failed > 0) {
      setError(
        failed === list.length
          ? "Die Fotos konnten nicht hochgeladen werden. Erlaubt sind Bilder bis 30 MB."
          : `${failed} von ${list.length} Fotos konnten nicht hochgeladen werden.`,
      );
    }
    if (done > 0) router.refresh();
  }

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="sr-only"
        id={`photo-input-${eventId}`}
        onChange={(e) => void onFiles(e.target.files)}
        disabled={busy}
      />
      <Button type="button" className="w-fit" disabled={busy} onClick={() => inputRef.current?.click()}>
        <Camera />
        {busy ? "Wird hochgeladen ..." : "Fotos hinzufügen"}
      </Button>
      {status && <p className="text-xs text-muted-foreground" role="status">{status}</p>}
      {error && (
        <p role="alert" className="text-sm text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
