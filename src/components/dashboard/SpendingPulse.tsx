import React, { useEffect, useState } from 'react';

interface SpendingPulseProps {
  velocity: 'low' | 'normal' | 'high'; // low = good, high = warning
}

export const SpendingPulse: React.FC<SpendingPulseProps> = ({ velocity }) => {
  const [color, setColor] = useState('bg-emerald-400');

  useEffect(() => {
    switch (velocity) {
        case 'low': setColor('bg-emerald-400'); break;
        case 'normal': setColor('bg-blue-400'); break;
        case 'high': setColor('bg-rose-500'); break;
    }
  }, [velocity]);

  return (
    <div className="absolute top-0 right-0 -z-10 w-full h-full overflow-hidden pointer-events-none opacity-40">
       <div className={`absolute top-[-10%] right-[-10%] w-[300px] h-[300px] rounded-full blur-[100px] transition-colors duration-1000 ${color} opacity-20 animate-pulse`} />
       <div className={`absolute top-[20%] left-[-10%] w-[200px] h-[200px] rounded-full blur-[80px] transition-colors duration-1000 ${color} opacity-10 animate-float`} />
    </div>
  );
};
