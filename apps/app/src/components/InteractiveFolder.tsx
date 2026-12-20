'use client';

import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';
import { motion } from 'motion/react';

export interface FolderProps {
  color?: string;
  size?: number;
  items?: ReactNode[];
  className?: string;
  label?: string;
  /** Plays the open animation as soon as the folder is shown. */
  openOnMount?: boolean;
}

function darkenColor(hex: string, percent: number): string {
  let color = hex.startsWith('#') ? hex.slice(1) : hex;
  if (color.length === 3) color = color.split('').map((c) => c + c).join('');
  const num = parseInt(color, 16);
  let r = (num >> 16) & 0xff;
  let g = (num >> 8) & 0xff;
  let b = num & 0xff;
  r = Math.max(0, Math.min(255, Math.floor(r * (1 - percent))));
  g = Math.max(0, Math.min(255, Math.floor(g * (1 - percent))));
  b = Math.max(0, Math.min(255, Math.floor(b * (1 - percent))));
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1).toUpperCase()}`;
}

const CLOSED = [
  { x: '-50%', y: '10%', rotate: 0 },
  { x: '-50%', y: '10%', rotate: 0 },
  { x: '-50%', y: '10%', rotate: 0 },
];

const OPEN = [
  { x: '-120%', y: '-75%', rotate: -15 },
  { x: '10%', y: '-75%', rotate: 15 },
  { x: '-50%', y: '-105%', rotate: 5 },
];

export function InteractiveFolder({
  color = '#5227FF',
  size = 1,
  items = [],
  className = '',
  label,
  openOnMount = false,
}: FolderProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [mousePos, setMousePos] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!openOnMount) return;
    const frame = requestAnimationFrame(() => setIsOpen(true));
    return () => cancelAnimationFrame(frame);
  }, [openOnMount]);

  const displayItems: Array<ReactNode | null> = items.slice(0, 3);
  while (displayItems.length < 3) displayItems.push(null);

  const folderBackColor = darkenColor(color, 0.12);
  const paperColors = [darkenColor('#ffffff', 0.1), darkenColor('#ffffff', 0.05), '#ffffff'];

  const handleMouseMove = (event: MouseEvent, index: number) => {
    if (!isOpen) return;
    const rect = event.currentTarget.getBoundingClientRect();
    setMousePos({
      x: (event.clientX - (rect.left + rect.width / 2)) * 0.2,
      y: (event.clientY - (rect.top + rect.height / 2)) * 0.2,
    });
    setHoveredIndex(index);
  };

  const paperTransform = (index: number) => {
    if (!isOpen) return CLOSED[index];
    const base = OPEN[index];
    if (hoveredIndex === index) {
      return {
        x: `calc(${base.x} + ${mousePos.x}px)`,
        y: `calc(${base.y} + ${mousePos.y}px)`,
        rotate: base.rotate,
        scale: 1.08,
      };
    }
    return { ...base, scale: 1 };
  };

  return (
    <div
      className={`ifolder${className ? ` ${className}` : ''}`}
      style={{ transform: `scale(${size})` }}
    >
      <div className="ifolder-hit" onClick={() => setIsOpen((open) => !open)}>
        <div
          className="ifolder-back"
          style={{
            backgroundColor: folderBackColor,
            boxShadow: isOpen ? '0 10px 30px -5px rgba(0,0,0,0.12)' : '0 4px 12px -2px rgba(0,0,0,0.06)',
          }}
        >
          <div className="ifolder-tab" style={{ backgroundColor: folderBackColor }} />
          {displayItems.map((item, index) => (
            <motion.div
              key={index}
              onMouseMove={(event) => handleMouseMove(event, index)}
              onMouseLeave={() => {
                setMousePos({ x: 0, y: 0 });
                setHoveredIndex(null);
              }}
              animate={paperTransform(index)}
              transition={{ type: 'spring', stiffness: 260, damping: 20, mass: 1 }}
              className="ifolder-paper"
              style={{
                zIndex: 20 + index,
                backgroundColor: paperColors[index],
                width: index === 0 ? 86 : index === 1 ? 96 : 108,
                height: index === 0 ? 78 : index === 1 ? 84 : 90,
              }}
            >
              {item ?? (
                <span className="ifolder-paper-lines" aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
              )}
            </motion.div>
          ))}
          <motion.div
            animate={{ skewX: isOpen ? 15 : 0, scaleY: isOpen ? 0.6 : 1, y: isOpen ? 4 : 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            className="ifolder-flap"
            style={{ backgroundColor: color, clipPath: 'polygon(0 0, 50% 0, 50% 100%, 0 100%)' }}
          />
          <motion.div
            animate={{ skewX: isOpen ? -15 : 0, scaleY: isOpen ? 0.6 : 1, y: isOpen ? 4 : 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 25 }}
            className="ifolder-flap"
            style={{ backgroundColor: color, clipPath: 'polygon(50% 0, 100% 0, 100% 100%, 50% 100%)' }}
          >
            {label && !isOpen && <span className="ifolder-label">{label}</span>}
          </motion.div>
        </div>
      </div>
    </div>
  );
}
