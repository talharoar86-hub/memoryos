'use client';

import { TaskResetPassword } from '@clerk/nextjs';

export default function ForgotPasswordPage() {
  return (
    <div className="auth-page">
      <div className="auth-header">
        <div className="auth-logo">
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
            <circle cx="24" cy="24" r="22" stroke="#3B1F38" strokeWidth="2" fill="none"/>
            <circle cx="24" cy="24" r="16" stroke="#E89AAE" strokeWidth="1.5" fill="none" opacity="0.6"/>
            <circle cx="24" cy="24" r="8" fill="#3B1F38"/>
          </svg>
        </div>
        <h1 className="auth-heading">Reset your password</h1>
        <p className="auth-subheading">
          Enter the code sent to your email and set a new password.
        </p>
      </div>

      <div className="auth-form-wrapper">
        <TaskResetPassword
          appearance={{
            variables: {
              colorPrimary: '#E89AAE',
              colorPrimaryForeground: '#FFFFFF',
              colorBackground: '#FFFFFF',
              colorInputBackground: '#FFFFFF',
              colorInputText: '#171318',
              colorText: '#171318',
              colorTextSecondary: '#6B655A',
              colorDanger: '#E89AAE',
              borderRadius: '12px',
              fontFamily: '"Segoe UI", sans-serif',
            },
            elements: {
              rootBox: 'mx-auto w-full',
              card: 'shadow-2xl border border-gray-100 rounded-3xl',
              headerTitle: 'text-2xl font-semibold text-center',
              headerSubtitle: 'text-center text-gray-500',
              formButtonPrimary: 'bg-[#E89AAE] hover:bg-[#3B1F38] text-white rounded-xl',
              footerActionLink: 'text-[#E89AAE] hover:text-[#3B1F38]',
            },
          }}
          redirectUrlComplete="/home"
        />
      </div>
    </div>
  );
}