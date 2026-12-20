import React from 'react';

export interface CardProps {
  title: string;
  children: React.ReactNode;
  accentColor?: string;
}

export const Card: React.FC<CardProps> = ({ title, children, accentColor = '#3B1F38' }) => {
  return (
    <div 
      style={{
        border: '1px solid #E4E2DD',
        borderRadius: '16px',
        padding: '24px',
        backgroundColor: '#FFFFFF',
        boxShadow: '0 4px 20px rgba(23, 19, 24, 0.05)',
        borderLeft: `6px solid ${accentColor}`,
        transition: 'transform 0.2s ease, box-shadow 0.2s ease',
      }}
    >
      <h3 style={{ margin: '0 0 12px 0', fontFamily: '"Segoe UI", sans-serif', color: '#171318' }}>
        {title}
      </h3>
      <div style={{ fontFamily: '"Segoe UI", sans-serif', fontSize: '15px', color: '#6B655A', lineHeight: '1.6' }}>
        {children}
      </div>
    </div>
  );
};

export const LoadingSpinner: React.FC = () => {
  return (
    <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', padding: '40px' }}>
      <div 
        style={{
          width: '40px',
          height: '40px',
          border: '4px solid #F0EFEC',
          borderTop: '4px solid #3B1F38',
          borderRadius: '50%',
          animation: 'spin 1s linear infinite',
        }}
      />
      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
};
