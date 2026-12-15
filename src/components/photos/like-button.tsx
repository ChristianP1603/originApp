"use client";

import { useOptimistic, useTransition } from "react";
import { Heart } from "lucide-react";
import { cn } from "@/lib/utils";
import { toggleLikeAction } from "@/lib/actions/photos";

export function LikeButton({
  groupId,
  photoId,
  liked,
  count,
}: {
  groupId: string;
  photoId: string;
  liked: boolean;
  count: number;
}) {
  const [state, setState] = useOptimistic(
    { liked, count },
    (_s, next: { liked: boolean; count: number }) => next,
  );
  const [, startTransition] = useTransition();

  function toggle() {
    const nextLiked = !state.liked;
    const formData = new FormData();
    formData.set("groupId", groupId);
    formData.set("photoId", photoId);
    formData.set("liked", String(nextLiked));
    startTransition(async () => {
      setState({ liked: nextLiked, count: Math.max(0, state.count + (nextLiked ? 1 : -1)) });
      await toggleLikeAction(formData);
    });
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={state.liked}
      aria-label={state.liked ? "Gefällt mir zurücknehmen" : "Gefällt mir"}
      className="flex min-h-9 items-center gap-1 rounded-md px-2 text-sm text-muted-foreground hover:bg-accent"
    >
      <Heart className={cn("size-4", state.liked && "fill-destructive text-destructive")} />
      <span className="tabular-nums">{state.count}</span>
    </button>
  );
}
