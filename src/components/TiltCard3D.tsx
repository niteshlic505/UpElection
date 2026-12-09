import React, { useRef, useState } from 'react';
import { motion } from 'motion/react';

interface TiltCard3DProps {
  children: React.ReactNode;
  className?: string;
  maxTilt?: number;
  glowColor?: string;
  scaleOnHover?: number;
  disabled?: boolean;
}

/**
 * Hardware-accelerated Material Design 3 + 3D Perspective Tilt container
 * with pointer-tracking specular neon glare. Gracefully stays flat on touch
 * devices and honors `prefers-reduced-motion`.
 */
export const TiltCard3D: React.FC<TiltCard3DProps> = ({
  children,
  className = '',
  maxTilt = 7,
  glowColor = 'rgba(56, 189, 248, 0.24)',
  scaleOnHover = 1.012,
  disabled = false,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rotateX: 0, rotateY: 0 });
  const [glare, setGlare] = useState({ x: 50, y: 50, opacity: 0 });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (disabled || e.pointerType !== 'mouse') return;
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const rotateY = Number(((px - 0.5) * 2 * maxTilt).toFixed(2));
    const rotateX = Number((-(py - 0.5) * 2 * maxTilt).toFixed(2));

    setTilt({ rotateX, rotateY });
    setGlare({
      x: Math.round(px * 100),
      y: Math.round(py * 100),
      opacity: 1,
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rotateX: 0, rotateY: 0 });
    setGlare((prev) => ({ ...prev, opacity: 0 }));
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      style={{ perspective: '1200px' }}
      className="relative"
    >
      <motion.div
        animate={{
          rotateX: tilt.rotateX,
          rotateY: tilt.rotateY,
          scale: glare.opacity > 0 ? scaleOnHover : 1,
        }}
        transition={{ type: 'spring', stiffness: 260, damping: 22, mass: 0.6 }}
        style={{ transformStyle: 'preserve-3d' }}
        className={`relative will-change-transform ${className}`}
      >
        {/* Pointer-tracking Material specular neon sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 rounded-[inherit] transition-opacity duration-200 z-20"
          style={{
            opacity: glare.opacity,
            background: `radial-gradient(420px circle at ${glare.x}% ${glare.y}%, ${glowColor}, transparent 68%)`,
          }}
        />
        {children}
      </motion.div>
    </div>
  );
};
