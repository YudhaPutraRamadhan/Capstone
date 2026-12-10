import { TAHUN_ANGGARAN_PETUNJUK } from "@/lib/utils";

interface BudgetYearFieldProps {
  id: string;
  value: string;
  onChange: (value: string) => void;
}

export default function BudgetYearField({ id, value, onChange }: BudgetYearFieldProps) {
  return (
    <div>
      <label htmlFor={id} className="dash-label mb-2">
        Tahun Anggaran <span className="text-red-500" aria-hidden="true">*</span>
      </label>
      <input
        id={id}
        name="tahun"
        type="text"
        inputMode="numeric"
        pattern="[0-9]{4}"
        aria-describedby={`${id}-hint`}
        required
        value={value}
        onChange={(event) => {
          const year = event.currentTarget.value;
          if (/^[0-9]{0,4}$/.test(year)) onChange(year);
        }}
        className="dash-field tabular-nums"
      />
      <p id={`${id}-hint`} className="mt-1.5 text-xs text-steel">
        {TAHUN_ANGGARAN_PETUNJUK}
      </p>
    </div>
  );
}
