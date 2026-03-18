'use client';

import { useRef, useState, useEffect, useCallback } from 'react';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

type SegmentPickerProps<T extends string> = {
  options: SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  className?: string;
};

export function SegmentPicker<T extends string>({
  options,
  value,
  onChange,
  className = '',
}: SegmentPickerProps<T>) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [indicatorStyle, setIndicatorStyle] = useState({ width: 0, left: 0 });
  const selectedIndex = options.findIndex((o) => o.value === value);

  const updateIndicator = useCallback(() => {
    const el = containerRef.current;
    if (!el || selectedIndex < 0) return;

    const containerWidth = el.offsetWidth;
    const padding = 4;
    const segmentWidth = (containerWidth - padding * 2) / options.length;
    const left = padding + selectedIndex * segmentWidth;

    setIndicatorStyle({ width: segmentWidth, left });
  }, [options.length, selectedIndex]);

  /* eslint-disable-next-line no-restricted-syntax -- ResizeObserver for indicator; Phase 2: derive during render */
  useEffect(() => {
    updateIndicator();
    const observer = new ResizeObserver(updateIndicator);
    const el = containerRef.current;
    if (el) observer.observe(el);
    return () => observer.disconnect();
  }, [updateIndicator]);

  return (
    <div
      ref={containerRef}
      className={`relative flex rounded-xl border border-border bg-background p-1 ${className}`}>
      {/* Sliding indicator */}
      <div
        className="absolute top-1 bottom-1 rounded-lg bg-primary transition-all duration-200 ease-out"
        style={{
          left: indicatorStyle.left,
          width: indicatorStyle.width,
        }}
      />
      {options.map((opt) => (
        <button
          key={opt.value}
          type="button"
          onClick={() => onChange(opt.value)}
          className={`relative z-10 flex-1 px-3 py-1.5 text-sm font-medium transition ${
            opt.value === value ? 'text-white' : 'text-text-secondary hover:text-white'
          }`}>
          {opt.label}
        </button>
      ))}
    </div>
  );
}
