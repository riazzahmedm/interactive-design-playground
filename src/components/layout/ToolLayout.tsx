"use client";

import { ReactNode, useState } from "react";
import { useRouter } from "next/navigation";

interface ToolLayoutProps {
  title: string;
  controls: ReactNode;
  properties?: ReactNode;
  children: ReactNode; // canvas area
  onSendToWorkspace?: () => void;
  /** Shows the button greyed out, for when there is nothing to send yet. */
  sendDisabled?: boolean;
  onExport?: () => void;
  /** Extra buttons shown beside "Send to Workspace". */
  actions?: ReactNode;
  /** Name of the right-hand panel. */
  propertiesTitle?: string;
  /** Which panel is shown first on narrow screens. */
  defaultPanel?: "controls" | "properties";
}

export default function ToolLayout({
  title,
  controls,
  properties,
  children,
  onSendToWorkspace,
  sendDisabled,
  onExport,
  actions,
  propertiesTitle = "Properties",
  defaultPanel = "controls",
}: ToolLayoutProps) {
  // Below the lg breakpoint only one panel fits, so it is chosen with tabs.
  // Both stay mounted so their state survives switching.
  const [panel, setPanel] = useState<"controls" | "properties">(defaultPanel);
  const showProperties = !!properties && panel === "properties";
  const router = useRouter();

  return (
    <div className="flex flex-col lg:flex-row h-full">
      {properties && (
        <div className="order-2 lg:hidden flex shrink-0 bg-surface-raised border-y border-surface-border">
          {(["controls", "properties"] as const).map((p) => (
            <button
              key={p}
              onClick={() => setPanel(p)}
              className={`flex-1 py-2.5 text-xs font-medium capitalize border-b-2 ${
                panel === p ? "text-text-primary border-accent" : "text-text-secondary border-transparent"
              }`}
            >
              {p === "properties" ? propertiesTitle : p}
            </button>
          ))}
        </div>
      )}

      {/* Left: Controls panel */}
      <aside
        className={`lg:order-1 flex lg:flex-none min-h-0 w-full lg:w-72 bg-surface-raised lg:border-r border-surface-border flex-col lg:shrink-0 ${
          showProperties ? "order-4 shrink-0" : "order-3 flex-1"
        }`}
      >
        <div className="hidden lg:block px-4 py-3 border-b border-surface-border">
          <h2 className="text-sm font-semibold">{title}</h2>
        </div>
        <div className={`flex-1 overflow-y-auto p-4 space-y-4 ${showProperties ? "hidden lg:block" : ""}`}>
          {controls}
        </div>
        <div className="p-3 border-t border-surface-border flex gap-2 lg:block lg:space-y-2 empty:hidden">
          {onSendToWorkspace && (
            <button
              disabled={sendDisabled}
              onClick={() => {
                onSendToWorkspace();
                router.push("/workspace");
              }}
              className="w-full py-2 px-3 bg-accent hover:bg-accent-hover text-on-accent text-xs font-medium rounded transition-colors disabled:opacity-40 disabled:pointer-events-none"
            >
              Send to Workspace
            </button>
          )}
          {actions && <div className="flex gap-2 [&>*]:flex-1">{actions}</div>}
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
      <main className="order-1 lg:order-2 h-[45%] lg:h-auto shrink-0 lg:shrink lg:flex-1 min-w-0 min-h-0 bg-surface overflow-hidden relative">
        {children}
      </main>

      {/* Right: Properties panel */}
      {properties && (
        <aside
          className={`order-3 flex-1 lg:flex-none min-h-0 w-full lg:w-64 bg-surface-raised lg:border-l border-surface-border overflow-y-auto lg:shrink-0 ${
            showProperties ? "block" : "hidden lg:block"
          }`}
        >
          <div className="hidden lg:block px-4 py-3 border-b border-surface-border">
            <h3 className="text-xs font-semibold text-text-secondary uppercase tracking-wider">
              {propertiesTitle}
            </h3>
          </div>
          <div className="p-4 space-y-4">{properties}</div>
        </aside>
      )}
    </div>
  );
}
