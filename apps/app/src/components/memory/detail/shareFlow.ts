import type { ShareVisibility } from './sessionState';

export function apiShareVisibility(value: ShareVisibility): 'private' | 'members' | 'link' {
  switch (value) {
    case 'only_me':
      return 'private';
    case 'collection':
      return 'members';
    case 'link':
      return 'link';
    default: {
      const unreachable: never = value;
      return unreachable;
    }
  }
}

export type PublicSharePageState = 'available' | 'expired' | 'revoked' | 'unavailable';

export function publicSharePageState(code: string | undefined): Exclude<PublicSharePageState, 'available'> {
  switch (code) {
    case 'SHARE_EXPIRED':
      return 'expired';
    case 'SHARE_REVOKED':
      return 'revoked';
    default:
      return 'unavailable';
  }
}

export function publicShareHeading(state: PublicSharePageState): string {
  switch (state) {
    case 'available':
      return 'Share available';
    case 'expired':
      return 'Share expired';
    case 'revoked':
      return 'Share revoked';
    case 'unavailable':
      return 'Share unavailable';
    default: {
      const unreachable: never = state;
      return unreachable;
    }
  }
}

export function isPublicShareHero(hero: string | null, token: string): boolean {
  return hero === `/api/shares/${token}/hero`;
}
