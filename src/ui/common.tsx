import { useEffect, useState, type ReactNode } from 'react';
import type { Verdict } from '../logic/progress';

export function Icon({ name, className = '' }: { name: string; className?: string }) {
  return <i className={`f7-icons ${className}`}>{name}</i>;
}

export const VERDICT: Record<Verdict, { icon: string; label: string; cls: string }> = {
  progress: { icon: 'arrow_up', label: 'Прогресс', cls: 'text-green-600 dark:text-green-400' },
  stable: { icon: 'equal', label: 'Стабильно', cls: 'text-gray-500 dark:text-gray-400' },
  regress: { icon: 'arrow_down', label: 'Регресс', cls: 'text-red-500 dark:text-red-400' },
  first: { icon: 'flag', label: 'Первый раз', cls: 'text-primary' },
  nodata: { icon: 'minus', label: 'Нет подходов', cls: 'text-gray-400' },
};

export function VerdictBadge({ v, withLabel = false }: { v: Verdict; withLabel?: boolean }) {
  const m = VERDICT[v];
  return (
    <span className={`inline-flex items-center gap-1 font-semibold ${m.cls}`}>
      <Icon name={m.icon} className="!text-[15px]" />
      {withLabel && <span className="text-[15px]">{m.label}</span>}
    </span>
  );
}

/** Метка сета у упражнения */
export function SetTag({ className = '' }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-1 align-middle text-primary text-[13px] font-semibold ${className}`}>
      <Icon name="link" className="!text-[13px]" /> Сет
    </span>
  );
}

export function Muted({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <span className={`text-black/45 dark:text-white/45 ${className}`}>{children}</span>;
}

/** Числовой ввод в стиле iOS: десятичная клавиатура, запятая → точка */
export function NumInput({
  value,
  placeholder,
  onChange,
  dim,
  decimal = true,
  label,
}: {
  value: number | null;
  placeholder?: string;
  onChange: (v: number | null) => void;
  dim?: boolean;
  decimal?: boolean;
  label: string;
}) {
  const show = (v: number | null) => (v == null ? '' : String(v).replace('.', ','));
  const [text, setText] = useState(show(value));
  // синхронизация, если значение поменялось снаружи (предзаполнение, «+ подход»)
  useEffect(() => {
    const parsed = text === '' ? null : Number(text.replace(',', '.'));
    if (parsed !== value) setText(show(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <input
      aria-label={label}
      inputMode={decimal ? 'decimal' : 'numeric'}
      className={`w-full h-9 rounded-lg bg-black/5 dark:bg-white/10 text-center text-[17px] tabular-nums outline-none focus:ring-2 focus:ring-primary/60 ${
        dim ? 'text-black/35 dark:text-white/35' : 'text-black dark:text-white'
      }`}
      value={text}
      placeholder={placeholder}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        let t = e.target.value.replace('.', ',').replace(/[^\d,]/g, '');
        if (!decimal) t = t.replace(/,/g, '');
        const parts = t.split(',');
        if (parts.length > 2) t = parts[0] + ',' + parts.slice(1).join('');
        setText(t);
        if (t === '' || t === ',') return onChange(null);
        const n = Number(t.replace(',', '.'));
        if (!Number.isNaN(n)) onChange(n);
      }}
    />
  );
}
