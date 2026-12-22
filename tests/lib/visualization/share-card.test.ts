import { describe, expect, it, vi } from "vitest";
import { drawShareCard } from "@/lib/visualization/share-card";

/** Every text the card draws, recorded from a stand-in for the 2D context. */
function drawnTexts(options: { showTopics: boolean; showTitles: boolean }): string[] {
  const texts: string[] = [];
  const ctx = new Proxy({} as Record<string, unknown>, {
    get: (target, key: string) => {
      if (key === "measureText") return (text: string) => ({ width: text.length * 8 });
      if (key === "createLinearGradient") return () => ({ addColorStop: vi.fn() });
      if (key === "fillText") return (text: string) => texts.push(text);
      return target[key] ?? vi.fn();
    },
  });
  const canvas = { getContext: () => ctx } as unknown as HTMLCanvasElement;
  drawShareCard(
    canvas,
    {
      image: canvas,
      points: [{ title: "My private question", messageCount: 9, x: 200, y: 200, radius: 5 }],
    },
    {
      conversations: 1204,
      messages: 8310,
      from: "Jan 1, 2026",
      to: "Mar 1, 2026",
      topics: [{ label: "garden, soil", color: "#ff2e52" }],
    },
    { ...options, topicColors: true, address: "example.com" },
  );
  return texts;
}

describe("drawShareCard", () => {
  it("puts conversation titles and topic names on the card only when they are switched on", () => {
    const plain = drawnTexts({ showTopics: false, showTitles: false });
    expect(plain).toContain("1,204");
    expect(plain).not.toContain("My private question");
    expect(plain).not.toContain("garden, soil");

    const full = drawnTexts({ showTopics: true, showTitles: true });
    expect(full).toContain("My private question");
    expect(full).toContain("garden, soil");
  });
});
