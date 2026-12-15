"use client";

import { useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PollForm } from "./poll-form";
import { PostForm } from "./post-form";

type Kind = "poll" | "post";

export function NewMenu({ groupId }: { groupId: string }) {
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState<Kind>("poll");

  return (
    <>
      <Button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open}>
        {open ? <X /> : <Plus />}
        {open ? "Schließen" : "Neu erstellen"}
      </Button>
      {open && (
        <Card className="basis-full">
          <CardHeader className="gap-3">
            <CardTitle>Neu erstellen</CardTitle>
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={kind === "poll" ? "default" : "outline"}
                onClick={() => setKind("poll")}
              >
                Umfrage
              </Button>
              <Button
                type="button"
                size="sm"
                variant={kind === "post" ? "default" : "outline"}
                onClick={() => setKind("post")}
              >
                Beitrag
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            {kind === "poll" ? (
              <PollForm groupId={groupId} onDone={() => setOpen(false)} />
            ) : (
              <PostForm groupId={groupId} onDone={() => setOpen(false)} />
            )}
          </CardContent>
        </Card>
      )}
    </>
  );
}
