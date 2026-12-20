# Authentication Setup Guide

## Prerequisites

1. Create a Clerk account at [clerk.com](https://clerk.com)
2. Create a new Clerk application
3. Configure your Clerk application for the Next.js App Router

## Clerk Configuration

### 1. Install Dependencies

```bash
pnpm add @clerk/nextjs
```

### 2. Environment Variables

Add to your `.env` file:

```env
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
```

### 3. Next.js Middleware

Create `middleware.ts` in your `src` directory:

```typescript
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

const isProtectedRoute = createRouteMatcher([
  '/dashboard(.*)',
  '/welcome(.*)',
]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    await auth.protect();
  }
  return NextResponse.next();
});

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};
```

### 4. Wrap Root Layout with ClerkProvider

```typescript
import { ClerkProvider } from '@clerk/nextjs';

export default function RootLayout({ children }) {
  return (
    <ClerkProvider>
      <html lang="en">
        <body>{children}</body>
      </html>
    </ClerkProvider>
  );
}
```

### 5. Configure Sign-In/Sign-Up Pages

Use Clerk's pre-built components with custom appearance:

```typescript
import { SignIn } from '@clerk/nextjs';

<SignIn
  routing="path"
  path="/sign-in"
  signUpUrl="/sign-up"
  afterSignInUrl="/welcome"
/>
```

## Social Providers

### Enable Google OAuth

1. Go to Clerk Dashboard → Social Connections
2. Enable Google
3. Configure OAuth credentials
4. Add scopes: `email`, `profile`

### Enable GitHub (Optional)

1. Go to Clerk Dashboard → Social Connections
2. Enable GitHub
3. Configure OAuth credentials

## Production Deployment

1. Use production Clerk keys
2. Configure allowed origins in Clerk dashboard
3. Set up webhooks for user lifecycle events:
   - `user.created`
   - `user.updated`
   - `user.deleted`

## Common Issues

- **Peer dependency warning**: Use `@clerk/nextjs@6` for Next.js 14
- **Middleware not matching**: Ensure route matcher includes all protected paths
- **Session not persisting**: Check cookie configuration in Clerk dashboard