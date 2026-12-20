import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server';
import { NextResponse } from 'next/server';

const isProtectedRoute = createRouteMatcher([
  '/',
  '/welcome(.*)',
  '/dashboard(.*)',
  '/home(.*)',
  '/memories(.*)',
  '/stories(.*)',
  '/wrapped(.*)',
  '/studio(.*)',
  '/settings(.*)',
  '/profile(.*)',
  '/collection(.*)',
  '/notifications(.*)',
  '/onboarding(.*)',
]);

export default clerkMiddleware(async (auth, req) => {
  if (isProtectedRoute(req)) {
    const signInUrl = new URL('/sign-in', req.url);
    await auth.protect({ unauthenticatedUrl: signInUrl.toString() });
  }

  return NextResponse.next();
});

export const config = {
  matcher: [
    '/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)',
    '/(api|trpc)(.*)',
  ],
};