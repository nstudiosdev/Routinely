// Routine status chip — draft/active/superseded dot + version.

export interface StatusChipProps {
  status: string | null;
  version: number | null;
}

const DOT: Record<string, string> = {
  draft: "var(--primary)",
  active: "#22c55e",
  superseded: "var(--muted-fg)",
  none: "var(--muted-fg)",
};

export function chipColor(status: string | null): string {
  if (!status) return "var(--muted-fg)";
  return DOT[status] ?? "var(--primary)";
}

export default function StatusChip({ status, version }: StatusChipProps): React.ReactElement {
  const label = status === "active" ? "Active routine" : status === "draft" ? "Proposed routine" : status === "superseded" ? "Superseded" : "No routine yet";
  return (
    <span
      className="doc-chip"
      aria-live="polite"
      style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
    >
      <span
        aria-hidden
        style={{
          width: 8,
          height: 8,
          borderRadius: "50%",
          background: chipColor(status),
          flex: "none",
        }}
      />
      {label}
      {version !== null ? <span style={{ opacity: 0.75 }}>v{version}</span> : null}
    </span>
  );
}
