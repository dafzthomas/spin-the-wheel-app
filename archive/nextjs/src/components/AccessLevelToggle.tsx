// src/components/AccessLevelToggle.tsx
"use client";

interface AccessLevelToggleProps {
  accessLevel: "view_and_spin" | "editable";
  onChange: (level: "view_and_spin" | "editable") => void;
  disabled: boolean;
}

export default function AccessLevelToggle({
  accessLevel,
  onChange,
  disabled,
}: AccessLevelToggleProps) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-haven-storm">Visitors can:</span>
      <div className="flex rounded-md overflow-hidden border border-haven-cloud">
        <button
          onClick={() => onChange("view_and_spin")}
          disabled={disabled}
          className={`px-2.5 py-1 text-xs transition-colors duration-150 disabled:opacity-40
            ${accessLevel === "view_and_spin"
              ? "bg-haven-blue text-white"
              : "bg-white text-haven-storm hover:bg-haven-fog"
            }`}
          style={{ fontWeight: 650 }}
        >
          Spin only
        </button>
        <button
          onClick={() => onChange("editable")}
          disabled={disabled}
          className={`px-2.5 py-1 text-xs transition-colors duration-150 disabled:opacity-40
            ${accessLevel === "editable"
              ? "bg-haven-blue text-white"
              : "bg-white text-haven-storm hover:bg-haven-fog"
            }`}
          style={{ fontWeight: 650 }}
        >
          Edit
        </button>
      </div>
    </div>
  );
}
