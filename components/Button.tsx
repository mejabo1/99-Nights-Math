import React from 'react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'danger' | 'success' | 'warning' | 'neutral' | 'outline';
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({ 
  children, 
  variant = 'primary', 
  size = 'md', 
  fullWidth = false, 
  className = '', 
  disabled,
  ...props 
}) => {
  const baseStyles = "font-bold rounded-lg transition-all duration-200 active:scale-95 flex items-center justify-center";
  
  const variants = {
    primary: "bg-blue-600 hover:bg-blue-500 text-white shadow-lg shadow-blue-900/50 border-b-4 border-blue-800 active:border-b-0 active:translate-y-1",
    danger: "bg-red-600 hover:bg-red-500 text-white shadow-lg shadow-red-900/50 border-b-4 border-red-800 active:border-b-0 active:translate-y-1",
    success: "bg-green-600 hover:bg-green-500 text-white shadow-lg shadow-green-900/50 border-b-4 border-green-800 active:border-b-0 active:translate-y-1",
    warning: "bg-orange-500 hover:bg-orange-400 text-white shadow-lg shadow-orange-900/50 border-b-4 border-orange-800 active:border-b-0 active:translate-y-1",
    neutral: "bg-gray-600 hover:bg-gray-500 text-white shadow-lg shadow-gray-900/50 border-b-4 border-gray-800 active:border-b-0 active:translate-y-1",
    outline: "bg-transparent border-2 border-gray-500 text-gray-300 hover:bg-gray-800 hover:text-white"
  };

  const sizes = {
    sm: "px-3 py-1 text-sm",
    md: "px-4 py-3 text-base",
    lg: "px-6 py-4 text-xl"
  };

  const widthClass = fullWidth ? "w-full" : "";
  const disabledClass = disabled ? "opacity-50 cursor-not-allowed active:scale-100 active:translate-y-0 active:border-b-4 filter grayscale" : "";

  return (
    <button 
      className={`${baseStyles} ${variants[variant]} ${sizes[size]} ${widthClass} ${disabledClass} ${className}`}
      disabled={disabled}
      {...props}
    >
      {children}
    </button>
  );
};
