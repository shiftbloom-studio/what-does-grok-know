"use client";

import { useCallback, useRef, useState } from "react";
import { MAX_EXPORT_SIZE, readZipExport, ZipExportError } from "@/lib/upload/read-zip-export";
import { cn } from "@/lib/utils/format-utils";

interface UploadZoneProps {
  onFileLoaded: (text: string) => void;
  className?: string;
}

export function UploadZone({ onFileLoaded, className }: UploadZoneProps) {
  const [dragging, setDragging] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [unpacking, setUnpacking] = useState(false);
  const unpackingRef = useRef(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const processFile = useCallback(
    async (file: File) => {
      if (unpackingRef.current) return;
      setError(null);

      const name = file.name.toLowerCase();

      if (name.endsWith(".zip")) {
        unpackingRef.current = true;
        setUnpacking(true);
        try {
          onFileLoaded(await readZipExport(file));
        } catch (err) {
          setError(
            err instanceof ZipExportError ? err.message : "Failed to read file. Please try again.",
          );
        } finally {
          unpackingRef.current = false;
          setUnpacking(false);
        }
        return;
      }

      if (!name.endsWith(".json")) {
        setError("Please upload the .zip from xAI or the .json file inside it.");
        return;
      }

      if (file.size > MAX_EXPORT_SIZE) {
        setError("File exceeds 200 MB limit.");
        return;
      }

      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          onFileLoaded(reader.result);
        }
      };
      reader.onerror = () => {
        setError("Failed to read file. Please try again.");
      };
      reader.readAsText(file);
    },
    [onFileLoaded],
  );

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDragging(false);

      const file = e.dataTransfer.files[0];
      if (file) processFile(file);
    },
    [processFile],
  );

  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      // Lets the same file name be picked again after an error.
      e.target.value = "";
      if (file) processFile(file);
    },
    [processFile],
  );

  return (
    <div
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => inputRef.current?.click()}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") inputRef.current?.click();
      }}
      role="button"
      aria-busy={unpacking}
      tabIndex={0}
      className={cn(
        "relative flex flex-col items-center justify-center gap-4 p-12 rounded-2xl border-2 border-dashed cursor-pointer transition-colors duration-200",
        dragging
          ? "border-brand-primary bg-brand-secondary"
          : "border-brand-border bg-brand-panel hover:border-brand-primary",
        className,
      )}
    >
      <div className="w-14 h-14 rounded-full bg-white border border-brand-border flex items-center justify-center">
        <svg
          className="w-8 h-8 text-brand-root"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={1.5}
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M9.75 3.104c-.251.023-.501.05-.75.082m6.75-.082c.251.023.501.05.75.082M3.104 9.75c.023-.251.05-.501.082-.75m-.082 6.75c.023.251.05.501.082.75m17.834-6.75c-.023-.251-.05-.501-.082-.75m.082 6.75c-.023.251-.05.501-.082.75M9.75 20.896c.251.023.501.05.75.082m5.25-.082c.251.023.501.05.75.082"
          />
        </svg>
      </div>

      <div className="text-center">
        <p className="text-lg font-medium text-brand-text">Drop your Grok export here</p>
        <p className="text-sm text-brand-muted mt-1">
          {unpacking
            ? "Looking for your conversations in the ZIP..."
            : "The ZIP from xAI as it is, or the .json file from it, up to 200 MB. Or click to pick it."}
        </p>
      </div>

      {error && (
        <p role="alert" className="text-center text-sm text-brand-root font-medium">
          {error}
        </p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept=".zip,.json"
        onChange={handleChange}
        className="hidden"
      />
    </div>
  );
}
