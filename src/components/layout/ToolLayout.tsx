"use client";

import { ReactNode } from "react";

interface ToolLayoutProps {
  title: string;
  controls: ReactNode;
  properties?: ReactNode;
  children: ReactNode; // canvas area
  onSendToWorkspace?: () => void;
  onExport?: () => void;
}

export default function ToolLayout({
  title,
  controls,
  properties,
  children,
  onSendToWorkspace,
  onExport,
}: ToolLayoutProps) {
  return (
    <div className="flex h-full">
      {/* Left: Controls panel */}
      <aside className="w-72 bg-surface-raised border-r border-surface-border flex flex-col shrink-0">
        <div className="px-4 py-3 border-b border-surface-border">
          <h2 className="text-sm font-semibold">{title}</h2>
        </div>
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {controls}
        </div>
        <div className="p-3 border-t border-surface-border space-y-2">
          {onSendToWorkspace && (
            <button
              onClick={onSendToWorkspace}
              className="w-full py-2 px-3 bg-accent hover:bg-accent-hover text-white text-xs font-medium rounded transition-colors"
            >
              Send to Workspace
            </button>
          )}
          {onExport && (
            <button
              onClick={onExport}
              className="w-full py-2 px-3 bg-surface-overlay hover:bg-surface-border text-text-secondary text-xs font-medium rounded transition-colors border border-surface-border"
            >
              Export
            </button>
          )}
        </div>
      </aside>

      {/* Centre: Canvas */}
      <main className="flex-1 bg-surface overflow-hidden relative">
        {children}
      </main>

      {/* Right: Properties panel */}
      {properties && (
        <aside className="w-64 bg-surface-raised border-l border-surface-border overflow-y-auto shrink-0">
          <div className="px-4 py-3 border-b border-surface-border">
            <h3 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
              Properties
            </h3>
          </div>
          <div className="p-4 space-y-4">{properties}</div>
        </aside>
      )}
    </div>
  );
}
