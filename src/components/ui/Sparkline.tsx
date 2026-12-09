import React from 'react';

interface SparklineProps {
  values: number[];
  stroke: string;
  fill: string;
  className?: string;
}

/** Tiny dependency-free trend line drawn as inline SVG. */
export const Sparkline: React.FC<SparklineProps> = ({ values, stroke, fill, className }) => {
  const w = 100;
  const h = 28;
  const max = Math.max(1, ...values);
  const pts: Array<[number, number]> =
    values.length < 2
      ? [
          [0, h - 2],
          [w, h - 2],
        ]
      : values.map((v, i) => [(i / (values.length - 1)) * w, h - 2 - (v / max) * (h - 4)]);

  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = `${line} L${w},${h} L0,${h} Z`;

  return (
    <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d={area} fill={fill} />
      <path
        d={line}
        fill="none"
        stroke={stroke}
        strokeWidth={1.8}
        strokeLinejoin="round"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
};
