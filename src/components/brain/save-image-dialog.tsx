"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { siteConfig } from "@/config/site";
import {
  CARD_HEIGHT,
  CARD_WIDTH,
  type CardStats,
  drawShareCard,
  type MapCapture,
} from "@/lib/visualization/share-card";

interface SaveImageDialogProps {
  capture: MapCapture;
  stats: CardStats;
  topicColors: boolean;
  onClose: () => void;
}

export function SaveImageDialog({ capture, stats, topicColors, onClose }: SaveImageDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [showTopics, setShowTopics] = useState(true);
  const [showTitles, setShowTitles] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  useEffect(() => {
    if (!canvasRef.current) return;
    drawShareCard(canvasRef.current, capture, stats, {
      showTopics,
      topicColors,
      showTitles,
      address: new URL(siteConfig.url).host,
    });
  }, [capture, stats, showTopics, showTitles, topicColors]);

  const save = () => {
    canvasRef.current?.toBlob((blob) => {
      setFailed(!blob);
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "what-does-grok-know.png";
      link.click();
      // Safari reads the file after the click has returned.
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    }, "image/png");
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="save-image-title"
      onCancel={onClose}
      className="m-auto w-[min(46rem,calc(100vw-2rem))] max-h-[calc(100dvh-2rem)] overflow-y-auto bg-white p-6 text-brand-text border border-brand-border rounded-2xl backdrop:bg-brand-deep/60"
    >
      <h2 id="save-image-title" className="text-xl font-medium">
        Save the map as an image
      </h2>
      <p className="mt-1 text-sm text-brand-muted">
        Made in this browser and saved to your downloads. Nothing is uploaded.
      </p>
      <canvas
        ref={canvasRef}
        width={CARD_WIDTH}
        height={CARD_HEIGHT}
        role="img"
        aria-label="Preview of the image"
        className="mt-4 block h-auto w-full"
      />
      <div className="mt-4 flex flex-col gap-2 text-sm">
        <label className="flex items-center gap-2.5">
          <input
            type="checkbox"
            checked={showTopics}
            onChange={(event) => setShowTopics(event.target.checked)}
            className="size-4 accent-brand-root"
          />
          Topic names
        </label>
        <label className="flex items-center gap-2.5">
          <input
            type="checkbox"
            checked={showTitles}
            onChange={(event) => setShowTitles(event.target.checked)}
            className="size-4 accent-brand-root"
          />
          Titles of the longest conversations
        </label>
      </div>
      {failed && (
        <p role="alert" className="mt-3 text-sm text-brand-root">
          The browser could not create the PNG. Close this window and try again.
        </p>
      )}
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="ghost" size="sm" onClick={onClose}>
          Close
        </Button>
        <Button size="sm" onClick={save}>
          Save PNG
        </Button>
      </div>
    </dialog>
  );
}
