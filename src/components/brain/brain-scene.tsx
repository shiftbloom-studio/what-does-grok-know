"use client";

import dynamic from "next/dynamic";
import type { RefObject } from "react";
import type { BrainGraph, ColorMode } from "@/lib/types/visualization";
import type { CaptureMap } from "./map-capture";

const BrainCanvas = dynamic(() => import("./brain-canvas"), { ssr: false });

interface BrainSceneProps {
  graph: BrainGraph;
  colorMode: ColorMode;
  onNodeClick: (conversationId: string) => void;
  onNodeHover?: (node: { id: string; title: string; x: number; y: number } | null) => void;
  captureRef: RefObject<CaptureMap | null>;
}

export default function BrainScene({
  graph,
  colorMode,
  onNodeClick,
  onNodeHover,
  captureRef,
}: BrainSceneProps) {
  return (
    <div className="relative w-full h-full min-h-[400px]">
      {graph.nodes.length === 0 ? (
        <div className="flex items-center justify-center h-full">
          <div className="text-center text-brand-muted">
            <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-brand-secondary animate-breathe" />
            <p className="text-sm">Loading neural network...</p>
          </div>
        </div>
      ) : (
        <BrainCanvas
          graph={graph}
          colorMode={colorMode}
          onNodeClick={onNodeClick}
          onNodeHover={onNodeHover}
          captureRef={captureRef}
        />
      )}
    </div>
  );
}
