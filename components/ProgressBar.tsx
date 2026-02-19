import React from 'react';

interface ProgressBarProps {
  value: number; // 0 to 100 (or max)
  max?: number;
  colorClass: string; // Tailwind bg color class, e.g., 'bg-red-500'
  label?: string;
  showValue?: boolean;
  animatePulse?: boolean;
  reverse?: boolean; // if true, fills from right? No, usually standard.
}

export const ProgressBar: React.FC<ProgressBarProps> = ({ 
  value, 
  max = 100, 
  colorClass, 
  label, 
  showValue = false,
  animatePulse = false
}) => {
  const percentage = Math.min(100, Math.max(0, (value / max) * 100));
  
  return (
    <div className="w-full mb-2">
      <div className="flex justify-between text-xs font-bold uppercase tracking-wider mb-1 text-gray-400">
        <span>{label}</span>
        {showValue && <span>{Math.round(value)}/{max}</span>}
      </div>
      <div className="h-4 w-full bg-gray-700 rounded-full overflow-hidden border border-gray-600 shadow-inner">
        <div 
          className={`h-full ${colorClass} transition-all duration-500 ease-out ${animatePulse && percentage < 20 ? 'animate-pulse' : ''}`}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
};
