import type { AccessLevel } from "../../shared/types";

export type AccessLevelToggleProps = {
  value: AccessLevel;
  onChange: (next: AccessLevel) => void;
};

export function AccessLevelToggle({ value, onChange }: AccessLevelToggleProps) {
  return (
    <div className="inline-flex border border-neutral-300 rounded overflow-hidden text-sm">
      <button
        type="button"
        onClick={() => onChange("view_and_spin")}
        className={
          "px-3 py-1.5 " +
          (value === "view_and_spin" ? "bg-[#0076b8] text-white" : "bg-white text-neutral-700")
        }
      >
        Spin only
      </button>
      <button
        type="button"
        onClick={() => onChange("editable")}
        className={
          "px-3 py-1.5 " +
          (value === "editable" ? "bg-[#0076b8] text-white" : "bg-white text-neutral-700")
        }
      >
        Editable
      </button>
    </div>
  );
}
