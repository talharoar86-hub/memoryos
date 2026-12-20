'use client';

import { SignUp } from '@clerk/nextjs';
import { authAppearance } from '@/lib/authAppearance';

export default function SignUpPage() {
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
        <h1 className="auth-heading">Start your story.</h1>
        <p className="auth-subheading">
          Create your MemoryOS account and turn your conversations into something worth keeping.
        </p>
      </div>

      <div className="auth-form-wrapper">
        <SignUp
          appearance={authAppearance}
          routing="path"
          path="/sign-up"
          signInUrl="/sign-in"
          fallbackRedirectUrl="/welcome"
          signInFallbackRedirectUrl="/welcome"
        />
      </div>

      <p className="auth-footer-text">
        By signing up, you agree to our{' '}
        <a href="/terms" className="auth-link">Terms</a> and{' '}
        <a href="/privacy" className="auth-link">Privacy Policy</a>
      </p>
    </div>
  );
}