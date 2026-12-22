// Элементы в духе iOS 26 kit, которых нет (или они ведут себя не так) в Konsta.
import type { ReactNode } from 'react';
import { Icon } from './common';

/** Круглая кнопка в навбаре: ✓ (подтвердить, синяя) или × (отмена/закрыть, стекло) */
export function NavIconButton({
  kind, label, onClick, disabled,
}: {
  kind: 'check' | 'close' | 'plus' | 'edit' | 'list';
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  const icon = { check: 'checkmark_alt', close: 'xmark', plus: 'plus', edit: 'pencil', list: 'list_bullet' }[kind];
  const filled = kind === 'check';
  return (
    <button
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onClick}
      className={`pointer-events-auto w-11 h-11 rounded-full flex items-center justify-center transition-opacity active:opacity-60 disabled:opacity-35 ${
        filled
          ? 'bg-primary text-white shadow-[0_2px_8px_rgba(0,122,255,0.35)]'
          : 'bg-white/80 dark:bg-white/15 text-black dark:text-white shadow-[0_1px_4px_rgba(0,0,0,0.12)] backdrop-blur-md'
      }`}
    >
      <Icon name={icon} className="!text-[19px] font-semibold" />
    </button>
  );
}

/** Звезда избранного. Живёт внутри строк списка, поэтому тап не открывает строку */
export function FavButton({ on, name, onToggle, className = '-m-2' }: { on?: boolean; name: string; onToggle: () => void; className?: string }) {
  return (
    <button
      aria-label={`${on ? 'Убрать из избранного' : 'В избранное'}: ${name}`}
      aria-pressed={!!on}
      onClick={(e) => {
        e.stopPropagation();
        e.preventDefault();
        onToggle();
      }}
      className={`w-10 h-11 shrink-0 flex items-center justify-center active:opacity-50 ${on ? 'text-amber-500' : 'text-black/25 dark:text-white/30'} ${className}`}
    >
      <Icon name={on ? 'star_fill' : 'star'} className="!text-[21px]" />
    </button>
  );
}

/** Фильтр «Избранные» — переключаемая плашка */
export function FavFilter({ on, count, onChange }: { on: boolean; count: number; onChange: (v: boolean) => void }) {
  return (
    <button
      aria-pressed={on}
      onClick={() => onChange(!on)}
      className={`h-9 px-3.5 rounded-full inline-flex items-center gap-1.5 text-[15px] font-semibold active:opacity-60 ${
        on ? 'bg-amber-500 text-black' : 'bg-white dark:bg-white/15 text-black dark:text-white'
      }`}
    >
      <Icon name={on ? 'star_fill' : 'star'} className={`!text-[16px] ${on ? '' : 'text-amber-500'}`} />
      Избранные <span className="tabular-nums opacity-60">{count}</span>
    </button>
  );
}

/** Заголовок секции с действием справа на одной линии */
export function SectionHeader({ title, action }: { title: string; action?: { label: string; onClick: () => void } }) {
  return (
    <div className="section-header flex items-center justify-between px-4 mt-6 mb-2 min-h-7">
      <h2 className="text-[20px] font-bold leading-tight">{title}</h2>
      {action && (
        <button onClick={action.onClick} className="text-primary text-[17px] flex items-center gap-1 active:opacity-60">
          <Icon name="plus" className="!text-[16px]" />
          {action.label}
        </button>
      )}
    </div>
  );
}

/** Степпер iOS: «− | +» в сером капсульном контроле */
export function IOSStepper({
  value, min = 0, onChange, label,
}: {
  value: number;
  min?: number;
  onChange: (v: number) => void;
  label: string;
}) {
  return (
    <div className="inline-flex items-center h-8 rounded-lg bg-black/[0.06] dark:bg-white/[0.14] overflow-hidden" role="group" aria-label={label}>
      <button
        aria-label={`${label}: меньше`}
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
        className="w-12 h-full flex items-center justify-center text-black dark:text-white disabled:opacity-30 active:bg-black/10"
      >
        <Icon name="minus" className="!text-[16px]" />
      </button>
      <span className="w-px h-4 bg-black/15 dark:bg-white/20" />
      <button
        aria-label={`${label}: больше`}
        onClick={() => onChange(value + 1)}
        className="w-12 h-full flex items-center justify-center text-black dark:text-white active:bg-black/10"
      >
        <Icon name="plus" className="!text-[16px]" />
      </button>
    </div>
  );
}

/** Строка в стиле настроек iOS: подпись слева, контрол справа */
export function Row({ label, sub, children, last }: { label: ReactNode; sub?: ReactNode; children?: ReactNode; last?: boolean }) {
  return (
    <div className={`flex items-center gap-3 min-h-11 py-2 pr-4 ml-4 ${last ? '' : 'border-b border-black/10 dark:border-white/10'}`}>
      <div className="flex-1 min-w-0">
        <div className="text-[17px]">{label}</div>
        {sub && <div className="text-[13px] text-black/45 dark:text-white/45">{sub}</div>}
      </div>
      {children}
    </div>
  );
}

/** Переключатель iOS */
export function IOSSwitch({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative w-[51px] h-[31px] rounded-full transition-colors ${checked ? 'bg-green-500' : 'bg-black/10 dark:bg-white/20'}`}
    >
      <span
        className={`absolute top-[2px] left-[2px] w-[27px] h-[27px] rounded-full bg-white shadow-[0_3px_8px_rgba(0,0,0,0.15)] transition-transform ${
          checked ? 'translate-x-[20px]' : ''
        }`}
      />
    </button>
  );
}

/** Таббар iOS 26: плавающая стеклянная капсула, активная вкладка подсвечена */
export function TabBar<T extends string>({
  tabs, active, onChange,
}: {
  tabs: { id: T; label: string; icon: string; iconActive: string }[];
  active: T;
  onChange: (t: T) => void;
}) {
  return (
    <nav
      className="fixed left-0 right-0 bottom-0 z-40 px-5 pt-2 pb-[max(10px,env(safe-area-inset-bottom))] pointer-events-none"
      aria-label="Разделы"
    >
      <div className="pointer-events-auto mx-auto max-w-[420px] h-[62px] rounded-full p-1 flex bg-white/75 dark:bg-[#1c1c1e]/80 backdrop-blur-xl backdrop-saturate-150 border border-black/[0.06] dark:border-white/10 shadow-[0_8px_30px_rgba(0,0,0,0.12)]">
        {tabs.map((t) => {
          const on = t.id === active;
          return (
            <button
              key={t.id}
              aria-current={on ? 'page' : undefined}
              onClick={() => onChange(t.id)}
              className={`flex-1 rounded-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                on ? 'bg-black/[0.06] dark:bg-white/[0.12] text-primary' : 'text-black dark:text-white'
              }`}
            >
              <Icon name={on ? t.iconActive : t.icon} className="!text-[22px]" />
              <span className="text-[10px] font-semibold">{t.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
