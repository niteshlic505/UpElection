import React from 'react';

interface NeonLeaderSquareProps {
  src?: string;
  alt: string;
  title?: string;
  fallbackCode?: string;
  accentColor?: string;
  size?: 'sm' | 'md' | 'lg';
  phaseIndex?: number;
  float3d?: boolean;
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'w-10 h-10',
  md: 'w-11 h-11 sm:w-12 sm:h-12',
  lg: 'w-13 h-13',
};

export const NeonLeaderSquare: React.FC<NeonLeaderSquareProps> = ({
  src,
  alt,
  title,
  fallbackCode,
  accentColor = '#1D4ED8',
  size = 'md',
  phaseIndex = 0,
  float3d = false,
}) => {
  const delayStyle = float3d
    ? ({ '--leader-delay': `${(phaseIndex % 6) * 0.45}s` } as React.CSSProperties)
    : undefined;

  return (
    <div
      title={title || alt}
      style={delayStyle}
      className={`up-leader-sq-avatar shrink-0 ${float3d ? 'up-leader-float-3d' : ''} ${SIZE_CLASSES[size]}`}
    >
      <div aria-hidden="true" className="up-blue-trace-track">
        <div className="up-leader-blue-beam" />
        <div className="up-leader-blue-beam-twin" />
      </div>
      <div className="relative z-10 w-full h-full rounded-[10px] overflow-hidden bg-[#071128] ring-1 ring-inset ring-cyan-200/30">
        {src ? (
          <img
            src={src}
            alt={alt}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-top"
          />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center text-[10px] font-display font-bold text-white"
            style={{
              background: `linear-gradient(135deg, ${accentColor}dd, #071128)`,
            }}
          >
            {fallbackCode || alt.slice(0, 3)}
          </div>
        )}
      </div>
    </div>
  );
};
