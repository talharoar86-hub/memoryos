'use client';

import { SignIn } from '@clerk/nextjs';
import { authAppearance } from '@/lib/authAppearance';

export default function SignInPage() {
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
        <h1 className="auth-heading">Welcome back to your story.</h1>
        <p className="auth-subheading">Your memories are waiting for you.</p>
      </div>

      <div className="auth-form-wrapper">
        <SignIn
          appearance={authAppearance}
          routing="path"
          path="/sign-in"
          signUpUrl="/sign-up"
          fallbackRedirectUrl="/welcome"
          signUpFallbackRedirectUrl="/welcome"
        />
      </div>

      <p className="auth-footer-text">
        By signing in, you agree to our{' '}
        <a href="/terms" className="auth-link">Terms</a> and{' '}
        <a href="/privacy" className="auth-link">Privacy Policy</a>
      </p>
    </div>
  );
}