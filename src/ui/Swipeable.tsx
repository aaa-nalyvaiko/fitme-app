import { useRef, useState, type ReactNode } from 'react';

/**
 * Свайп справа налево по строке списка открывает красную кнопку (как в iOS).
 * Полный свайп — сразу действие. Вертикальный скролл не блокируется (touch-action: pan-y).
 */
export default function Swipeable({
  children, actionLabel = 'Удалить', onAction, tone = 'red', as: Tag = 'li', className = '',
}: {
  children: ReactNode;
  actionLabel?: string;
  onAction: () => void;
  tone?: 'red' | 'orange';
  as?: 'li' | 'div';
  className?: string;
}) {
  const W = 92; // ширина открытой кнопки
  const [x, setX] = useState(0);
  const [drag, setDrag] = useState(false);
  const start = useRef<{ x: number; y: number; base: number; dir: 'h' | 'v' | null } | null>(null);
  const width = useRef(0);
  const moved = useRef(false);

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    start.current = { x: e.clientX, y: e.clientY, base: x, dir: null };
    width.current = e.currentTarget.offsetWidth;
    moved.current = false;
  };
  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s) return;
    const dx = e.clientX - s.x;
    const dy = e.clientY - s.y;
    if (!s.dir) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      s.dir = Math.abs(dx) > Math.abs(dy) ? 'h' : 'v';
      if (s.dir === 'h') {
        e.currentTarget.setPointerCapture(e.pointerId);
        setDrag(true);
      }
    }
    if (s.dir !== 'h') return;
    moved.current = true;
    setX(Math.min(0, Math.max(-width.current, s.base + dx)));
  };
  const onUp = () => {
    const s = start.current;
    start.current = null;
    setDrag(false);
    if (!s || s.dir !== 'h') return;
    if (-x > width.current * 0.6) {
      setX(0);
      onAction();
    } else setX(-x > W / 2 ? -W : 0);
  };

  const bg = tone === 'red' ? 'bg-red-500' : 'bg-orange-500';
  return (
    <Tag className={`relative overflow-hidden list-none ${className}`}>
      <button
        aria-label={actionLabel}
        tabIndex={x === 0 ? -1 : 0}
        onClick={() => {
          setX(0);
          onAction();
        }}
        className={`absolute inset-y-0 right-0 flex items-center justify-end pr-5 text-white text-[15px] font-semibold ${bg}`}
        style={{ width: Math.max(W, -x), visibility: x === 0 && !drag ? 'hidden' : 'visible' }}
      >
        {actionLabel}
      </button>
      <div
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onClickCapture={(e) => {
          // тап по открытой строке закрывает её, а не открывает элемент
          if (moved.current || x !== 0) {
            e.stopPropagation();
            e.preventDefault();
            if (!moved.current) setX(0);
          }
          moved.current = false;
        }}
        className="relative bg-white dark:bg-[#1c1c1e] touch-pan-y"
        style={{ transform: `translateX(${x}px)`, transition: drag ? 'none' : 'transform 0.25s ease' }}
      >
        {children}
      </div>
    </Tag>
  );
}
