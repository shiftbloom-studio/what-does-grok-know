"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { BrainControls } from "@/components/brain/brain-controls";
import { BrainLegend } from "@/components/brain/brain-legend";
import BrainScene from "@/components/brain/brain-scene";
import type { CaptureMap } from "@/components/brain/map-capture";
import { NodeTooltip } from "@/components/brain/node-tooltip";
import { SaveImageDialog } from "@/components/brain/save-image-dialog";
import { Progress } from "@/components/ui/progress";
import { useAnalysisContext } from "@/lib/context/analysis-provider";
import { getAllConversations } from "@/lib/storage/db-queries";
import type { ParsedConversation } from "@/lib/types/grok-data";
import type { BrainGraph, ColorMode } from "@/lib/types/visualization";
import { buildBrainGraph } from "@/lib/visualization/cluster-builder";
import { getCardStats, type MapCapture } from "@/lib/visualization/share-card";

interface HoveredNode {
  id: string;
  title: string;
  x: number;
  y: number;
}

export default function BrainPage() {
  const router = useRouter();
  const { analysis, isAnalyzing, progress } = useAnalysisContext();
  const [conversations, setConversations] = useState<ParsedConversation[]>([]);
  const [colorMode, setColorMode] = useState<ColorMode>("topic");
  const [hoveredNode, setHoveredNode] = useState<HoveredNode | null>(null);
  const captureRef = useRef<CaptureMap | null>(null);
  const [capture, setCapture] = useState<MapCapture | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getAllConversations()
      .then((convs) => {
        setConversations(convs);
      })
      .catch((err) => {
        console.error("Failed to load conversations:", err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, []);

  const graph: BrainGraph = useMemo(() => {
    if (!analysis || conversations.length === 0) {
      return { nodes: [], edges: [], clusters: [] };
    }
    return buildBrainGraph(conversations, analysis.topics, analysis.sentiment);
  }, [conversations, analysis]);

  const dateRange = useMemo(() => {
    if (conversations.length === 0) return undefined;
    const dates = conversations.map((c) => new Date(c.createdAt));
    const sorted = dates.sort((a, b) => a.getTime() - b.getTime());
    return {
      start: sorted[0].toLocaleDateString(),
      end: sorted[sorted.length - 1].toLocaleDateString(),
    };
  }, [conversations]);

  const cardStats = useMemo(() => getCardStats(graph, conversations), [graph, conversations]);

  const nodeMap = useMemo(() => {
    const map = new Map<string, (typeof graph.nodes)[number]>();
    for (const node of graph.nodes) {
      map.set(node.id, node);
    }
    return map;
  }, [graph.nodes]);

  const handleNodeClick = useCallback(
    (conversationId: string) => {
      router.push(`/conversation?id=${encodeURIComponent(conversationId)}`);
    },
    [router],
  );

  const handleNodeHover = useCallback(
    (data: { id: string; title: string; x: number; y: number } | null) => {
      setHoveredNode(data);
    },
    [],
  );

  if (loading) {
    return (
      <div className="h-[calc(100vh-5rem)] flex items-center justify-center">
        <div className="text-center">
          <div className="w-20 h-20 mx-auto mb-4 rounded-full bg-brand-secondary animate-breathe" />
          <p className="text-brand-muted text-sm">Loading conversations...</p>
        </div>
      </div>
    );
  }

  if (conversations.length === 0) {
    return (
      <div className="h-[calc(100vh-5rem)] flex items-center justify-center">
        <div className="text-center max-w-md">
          <p className="text-brand-text font-medium mb-2">No data yet</p>
          <p className="text-brand-muted text-sm">
            Upload your Grok export to visualize your conversations as a neural network.
          </p>
        </div>
      </div>
    );
  }

  if (isAnalyzing) {
    return (
      <div className="h-[calc(100vh-5rem)] flex items-center justify-center">
        <div className="text-center w-full max-w-sm space-y-4">
          <div className="w-20 h-20 mx-auto rounded-full bg-brand-secondary animate-breathe" />
          <div>
            <p className="text-brand-text font-medium">Building neural network...</p>
            <p className="text-sm text-brand-muted mt-1">{progress.message}</p>
          </div>
          <Progress value={progress.percent} />
          <p className="text-xs text-brand-muted">{progress.percent}%</p>
        </div>
      </div>
    );
  }

  const hovered = hoveredNode ? nodeMap.get(hoveredNode.id) : null;

  return (
    <div className="relative h-[calc(100vh-5rem)] overflow-hidden">
      <BrainScene
        graph={graph}
        colorMode={colorMode}
        onNodeClick={handleNodeClick}
        onNodeHover={handleNodeHover}
        captureRef={captureRef}
      />

      <BrainControls
        colorMode={colorMode}
        onColorModeChange={setColorMode}
        onSaveImage={() => setCapture(captureRef.current?.() ?? null)}
      />

      {capture && (
        <SaveImageDialog
          capture={capture}
          stats={cardStats}
          topicColors={colorMode === "topic"}
          onClose={() => setCapture(null)}
        />
      )}

      <BrainLegend colorMode={colorMode} clusters={graph.clusters} dateRange={dateRange} />

      {hoveredNode && hovered && (
        <NodeTooltip
          title={hovered.title}
          messageCount={hovered.messageCount}
          date={new Date(hovered.date).toLocaleDateString()}
          sentiment={hovered.sentiment}
          x={hoveredNode.x}
          y={hoveredNode.y}
        />
      )}

      <div className="absolute top-4 left-4 z-10">
        <h1 className="font-display text-lg font-medium text-white">Your brain</h1>
        <p className="font-mono text-[11px] tracking-[0.08em] text-white/50">
          {graph.nodes.length} conversations / {graph.edges.length} connections
        </p>
      </div>
    </div>
  );
}
