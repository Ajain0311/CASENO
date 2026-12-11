import { Input, Label } from '@/components/ui/primitives';

interface Props {
  value: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}

/** Generic typed editor for engines that have no bespoke form: numbers, booleans, 4-value arrays. */
export function GenericGameConfigForm({ value, onChange }: Props) {
  const set = (k: string, v: unknown) => onChange({ ...value, [k]: v });
  const entries = Object.entries(value).filter(([k]) => k !== 'gameMode');
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      {entries.map(([key, v]) => {
        if (typeof v === 'boolean') {
          return (
            <label key={key} className="flex items-center gap-2 text-xs">
              <input type="checkbox" checked={v} onChange={(e) => set(key, e.target.checked)} />
              <span className="font-mono">{key}</span>
            </label>
          );
        }
        if (typeof v === 'number') {
          return (
            <div key={key} className="space-y-1">
              <Label htmlFor={`gc-${key}`} className="font-mono text-xs">{key}</Label>
              <Input
                id={`gc-${key}`}
                type="number"
                step="any"
                value={v}
                onChange={(e) => set(key, Number(e.target.value))}
              />
            </div>
          );
        }
        if (Array.isArray(v)) {
          return (
            <div key={key} className="space-y-1 sm:col-span-2">
              <Label className="font-mono text-xs">{key}</Label>
              <div className="grid grid-cols-4 gap-2">
                {v.map((item, i) => (
                  <Input
                    key={i}
                    type="number"
                    value={Number(item)}
                    onChange={(e) => {
                      const next = [...v];
                      next[i] = Number(e.target.value);
                      set(key, next);
                    }}
                  />
                ))}
              </div>
            </div>
          );
        }
        return null;
      })}
    </div>
  );
}
