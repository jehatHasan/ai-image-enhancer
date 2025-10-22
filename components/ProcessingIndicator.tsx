import React from 'react';

interface ProcessingIndicatorProps {
  onCancel: () => void;
}

const ProcessingIndicator: React.FC<ProcessingIndicatorProps> = ({ onCancel }) => {
  return (
    <div className="absolute inset-0 bg-white/70 dark:bg-gray-900/80 flex flex-col items-center justify-center gap-4 p-4 z-10 rounded-lg">
      <div className="w-full max-w-xs bg-gray-300 dark:bg-gray-700 rounded-full h-2.5 overflow-hidden">
        <div 
            className="bg-cyan-400 h-2.5 rounded-full" 
            style={{ 
                width: '50%',
                animation: 'indeterminate-progress 1.5s infinite linear'
            }}>
        </div>
      </div>
      <p className="text-lg text-gray-800 dark:text-gray-300">جاري المعالجة...</p>
      <button
        onClick={onCancel}
        className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-6 rounded-lg shadow-md transition-all duration-300"
      >
        إلغاء
      </button>
      <style>{`
        @keyframes indeterminate-progress {
            0% { transform: translateX(-100%); }
            100% { transform: translateX(200%); }
        }
      `}</style>
    </div>
  );
};

export default ProcessingIndicator;