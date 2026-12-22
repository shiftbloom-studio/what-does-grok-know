import type { ParsedConversation } from "@/lib/types/grok-data";
import type { BrainGraph } from "@/lib/types/visualization";
import { formatDate } from "@/lib/utils/date-utils";
import { formatNumber, pluralize, truncate } from "@/lib/utils/format-utils";

export const CARD_WIDTH = 1200;
export const CARD_HEIGHT = 630;
/** The map fills the card right of the text column. */
export const MAP_WIDTH = 800;

const MAP_LEFT = CARD_WIDTH - MAP_WIDTH;
const MARGIN = 56;
const COLUMN = MAP_LEFT - MARGIN;
const BACKGROUND = "#1a1216"; // same as the scene, so the map has no visible edge
const MAX_TOPICS = 4;
const MAX_TITLES = 6;

export interface MapPoint {
  title: string;
  messageCount: number;
  /** Position on the map in card pixels, from the map's top left corner. */
  x: number;
  y: number;
  /** Size of the point on the map, so a title can start beside it. */
  radius: number;
}

/** One still frame of the 3D map, from the camera angle on screen. */
export interface MapCapture {
  image: HTMLCanvasElement;
  points: MapPoint[];
}

export interface CardStats {
  conversations: number;
  messages: number;
  from: string;
  to: string;
  /** Largest topics first. */
  topics: { label: string; color: string }[];
}

export function getCardStats(graph: BrainGraph, conversations: ParsedConversation[]): CardStats {
  let messages = 0;
  let from = Number.POSITIVE_INFINITY;
  let to = Number.NEGATIVE_INFINITY;
  for (const conversation of conversations) {
    messages += conversation.messageCount;
    const time = new Date(conversation.createdAt).getTime();
    from = Math.min(from, time);
    to = Math.max(to, time);
  }
  return {
    conversations: conversations.length,
    messages,
    from: formatDate(new Date(from)),
    to: formatDate(new Date(to)),
    topics: [...graph.clusters]
      .sort((a, b) => b.size - a.size)
      .slice(0, MAX_TOPICS)
      .map(({ label, color }) => ({ label, color })),
  };
}

export interface CardOptions {
  showTopics: boolean;
  /** Dots in front of the topics; only true to the map while it is colored by topic. */
  topicColors: boolean;
  showTitles: boolean;
  /** Address in the corner, without the protocol. */
  address: string;
}

const DISPLAY = '"Clash Display", "General Sans", system-ui, sans-serif';
const SANS = '"General Sans", system-ui, sans-serif';
const MONO = '"JetBrains Mono", ui-monospace, monospace';

/** Sets the largest size at which the text fits the width. */
function fitFont(
  ctx: CanvasRenderingContext2D,
  text: string,
  size: number,
  width: number,
  font: (size: number) => string,
) {
  ctx.font = font(size);
  const measured = ctx.measureText(text).width;
  if (measured > width) ctx.font = font(Math.floor((size * width) / measured));
}

/** Titles beside the longest conversations in view, leaving out any that would overlap. */
function drawTitles(ctx: CanvasRenderingContext2D, points: MapPoint[]) {
  ctx.font = `400 17px ${SANS}`;
  const placed: { left: number; right: number; y: number }[] = [];
  for (const point of [...points].sort((a, b) => b.messageCount - a.messageCount)) {
    if (placed.length === MAX_TITLES) break;
    const text = truncate(point.title, 34);
    const left = MAP_LEFT + point.x + point.radius + 9;
    const right = left + ctx.measureText(text).width;
    const { y } = point;
    if (point.x < 40 || right > CARD_WIDTH - 24 || y < 32 || y > CARD_HEIGHT - 32) continue;
    if (placed.some((p) => Math.abs(p.y - y) < 28 && left < p.right + 12 && right > p.left - 12))
      continue;
    placed.push({ left, right, y });
    // An outline in the background color keeps the text readable on top of points and lines.
    ctx.lineWidth = 5;
    ctx.lineJoin = "round";
    ctx.strokeStyle = BACKGROUND;
    ctx.strokeText(text, left, y + 6);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, left, y + 6);
  }
}

/** Draws the finished card. Plain canvas work: nothing is loaded and nothing leaves the page. */
export function drawShareCard(
  canvas: HTMLCanvasElement,
  capture: MapCapture,
  stats: CardStats,
  options: CardOptions,
) {
  canvas.width = CARD_WIDTH;
  canvas.height = CARD_HEIGHT;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("No 2D canvas");

  ctx.fillStyle = BACKGROUND;
  ctx.fillRect(0, 0, CARD_WIDTH, CARD_HEIGHT);
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(capture.image, MAP_LEFT, 0, MAP_WIDTH, CARD_HEIGHT);
  // Points that reach the text column fade out instead of being cut in half.
  const fade = ctx.createLinearGradient(MAP_LEFT, 0, MAP_LEFT + 70, 0);
  fade.addColorStop(0, BACKGROUND);
  fade.addColorStop(1, `${BACKGROUND}00`);
  ctx.fillStyle = fade;
  ctx.fillRect(MAP_LEFT, 0, 70, CARD_HEIGHT);
  if (options.showTitles) drawTitles(ctx, capture.points);

  const count = formatNumber(stats.conversations);
  ctx.fillStyle = "#ffffff";
  fitFont(ctx, count, 132, COLUMN, (size) => `600 ${size}px ${DISPLAY}`);
  ctx.fillText(count, MARGIN - 4, 158);
  ctx.font = `400 26px ${SANS}`;
  ctx.fillText(`${pluralize(stats.conversations, "conversation")} with Grok`, MARGIN, 204);

  ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
  ctx.font = `400 20px ${SANS}`;
  ctx.fillText(
    `${formatNumber(stats.messages)} ${pluralize(stats.messages, "message")}`,
    MARGIN,
    246,
  );
  const range = stats.from === stats.to ? stats.from : `${stats.from} to ${stats.to}`;
  fitFont(ctx, range, 20, COLUMN, (size) => `400 ${size}px ${SANS}`);
  ctx.fillText(range, MARGIN, 276);

  if (options.showTopics) {
    ctx.font = `400 20px ${SANS}`;
    stats.topics.forEach(({ label, color }, i) => {
      const y = 350 + i * 34;
      if (options.topicColors) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(MARGIN + 6, y - 7, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      const indent = options.topicColors ? 24 : 0;
      let text = label;
      while (text.length > 1 && ctx.measureText(text).width > COLUMN - indent) {
        text = truncate(label, text.length - 1);
      }
      ctx.fillStyle = "#ffffff";
      ctx.fillText(text, MARGIN + indent, y);
    });
  }

  ctx.font = `600 24px ${DISPLAY}`;
  ctx.fillStyle = "#ffffff";
  const name = "what does grok know";
  ctx.fillText(name, MARGIN, 552);
  const nameWidth = ctx.measureText(name).width;
  ctx.fillStyle = "#ff2e52";
  ctx.fillText("?", MARGIN + nameWidth, 552);
  ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
  fitFont(ctx, options.address, 15, COLUMN, (size) => `400 ${size}px ${MONO}`);
  ctx.fillText(options.address, MARGIN, 580);
}
