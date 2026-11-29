import React from 'react';

interface LogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  textClassName?: string;
}

export const Logo: React.FC<LogoProps> = ({
  className = '',
  size = 'md',
  showText = false,
  textClassName = 'text-slate-900',
}) => {
  const iconSizeClass = {
    sm: 'w-6 h-6',
    md: 'w-8 h-8',
    lg: 'w-10 h-10',
    xl: 'w-12 h-12',
  }[size];

  const textSizeClass = {
    sm: 'text-sm font-bold',
    md: 'text-base font-bold',
    lg: 'text-xl font-extrabold',
    xl: 'text-2xl font-extrabold',
  }[size];

  return (
    <div className={`inline-flex items-center gap-2.5 ${className}`}>
      {/* Proprietary InfraScan Structural Scanning Emblem */}
      <svg
        viewBox="0 0 36 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={`${iconSizeClass} shrink-0`}
      >
        {/* Dark Slate Base Badge */}
        <rect width="36" height="36" rx="9" fill="#0f172a" />
        
        {/* Structural Civil Arch Beam */}
        <path
          d="M8 25V22C8 16.4772 12.4772 12 18 12C23.5228 12 28 16.4772 28 22V25"
          stroke="#2563eb"
          strokeWidth="2.75"
          strokeLinecap="round"
        />

        {/* Vertical Pylon / Column */}
        <path
          d="M18 9V26"
          stroke="#ffffff"
          strokeWidth="2.5"
          strokeLinecap="round"
        />

        {/* Optical Laser Scanning Focal Lens */}
        <circle cx="18" cy="18" r="3.2" fill="#38bdf8" />
        
        {/* Horizontal Laser Scanning Line */}
        <line
          x1="11"
          y1="18"
          x2="25"
          y2="18"
          stroke="#93c5fd"
          strokeWidth="1.5"
          strokeDasharray="2 2"
          strokeLinecap="round"
        />

        {/* Foundation Pin Joints */}
        <circle cx="8" cy="25" r="1.5" fill="#38bdf8" />
        <circle cx="28" cy="25" r="1.5" fill="#38bdf8" />
      </svg>

      {showText && (
        <span className={`tracking-tight font-sans ${textSizeClass} ${textClassName}`}>
          Infra<span className="text-blue-600">Scan</span>
        </span>
      )}
    </div>
  );
};
