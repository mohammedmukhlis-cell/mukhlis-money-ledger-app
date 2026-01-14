import React from 'react';

interface GlassCardProps extends React.HTMLAttributes<HTMLDivElement> {
    variant?: 'default' | 'primary' | 'danger' | 'warning';
}

export const GlassCard: React.FC<GlassCardProps> = ({ children, className = '', variant = 'default', ...props }) => {
    const variants = {
        default: 'bg-white/60 dark:bg-gray-800/60 border-white/40 dark:border-white/5',
        primary: 'bg-blue-600/80 border-blue-400/30 text-white',
        danger: 'bg-red-600/80 border-red-400/30 text-white',
        warning: 'bg-amber-500/80 border-amber-400/30 text-white',
    };

    return (
        <div 
            className={`backdrop-blur-xl border shadow-lg rounded-3xl p-6 relative overflow-hidden transition-all ${variants[variant]} ${className}`}
            {...props}
        >
            {variant !== 'default' && (
                <div className="absolute -right-10 -top-10 w-40 h-40 bg-white opacity-10 rounded-full blur-3xl pointer-events-none"></div>
            )}
            {children}
        </div>
    );
};