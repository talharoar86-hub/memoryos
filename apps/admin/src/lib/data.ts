export type Role = 'USER' | 'ADMIN' | 'SUPPORT';
export type Plan = 'FREE' | 'PREMIUM' | 'PREMIUM_PLUS';
export type AccountStatus = 'ACTIVE' | 'INVITED' | 'SUSPENDED';
export type Visibility = 'PRIVATE' | 'SHARED' | 'LINK';

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  plan: Plan;
  status: AccountStatus;
  collections: number;
  memories: number;
  imports: number;
  joinedAt: string;
  lastActive: string;
  country: string;
  timezone: string;
  clerkId: string;
  aiSpend: number;
  storageMb: number;
  tone: string;
  defaultVisibility: Visibility;
  emailDigest: boolean;
  pushEnabled: boolean;
};

export type Collection = {
  id: string;
  title: string;
  ownerId: string;
  ownerName: string;
  members: number;
  memories: number;
  stories: number;
  wrapped: number;
  imports: number;
  visibility: Visibility;
  health: number;
  lastActivity: string;
  category: string;
  anniversary: string;
  cover: string;
  memberInvites: boolean;
  storyContributions: boolean;
  mediaUploads: boolean;
  toneOverride: string;
};

export type MemoryRow = {
  id: string;
  title: string;
  collectionId: string;
  collectionTitle: string;
  author: string;
  source: 'AI' | 'MANUAL';
  visibility: Visibility;
  date: string;
  media: number;
  confidence: number;
  status: 'SAVED' | 'DRAFT' | 'FLAGGED' | 'DELETED';
  excerpt: string;
};

export type ImportStatus =
  | 'QUEUED'
  | 'ANALYZING'
  | 'PARSING'
  | 'CHUNKING'
  | 'MERGING'
  | 'SCORING'
  | 'CANDIDATES_READY'
  | 'COMPLETED'
  | 'PARTIAL'
  | 'FAILED';

export type ImportRow = {
  id: string;
  filename: string;
  userId: string;
  userName: string;
  collectionId: string;
  collectionTitle: string;
  type: 'TXT' | 'ZIP';
  status: ImportStatus;
  stage: string;
  progress: number;
  messages: number;
  candidates: number;
  kept: number;
  duration: number;
  createdAt: string;
  error?: string;
};

export type JobRow = {
  id: string;
  kind: string;
  status: 'QUEUED' | 'PROCESSING' | 'COMPLETED' | 'FAILED';
  attempts: number;
  queuedAt: string;
  duration: number;
  worker: string;
};

export type StoryRow = {
  id: string;
  title: string;
  collectionId: string;
  collectionTitle: string;
  style: string;
  chapters: number;
  status: 'GENERATING' | 'READY' | 'PARTIAL' | 'FAILED';
  publication: 'DRAFT' | 'CURRENT' | 'VERSION' | 'ARCHIVED';
  versions: number;
  updatedAt: string;
  words: number;
};

export type WrappedRow = {
  id: string;
  collectionId: string;
  collectionTitle: string;
  period: string;
  slides: number;
  status: 'READY' | 'GENERATING' | 'FAILED';
  generatedAt: string;
  views: number;
  downloads: number;
};

export type TemplateRow = {
  id: string;
  name: string;
  category: string;
  premium: boolean;
  price: number;
  uses: number;
  status: 'LIVE' | 'DRAFT' | 'RETIRED';
  theme: string;
  art: number;
};

export type ThemeRow = {
  id: string;
  name: string;
  colors: string[];
  uses: number;
  status: 'LIVE' | 'DRAFT';
};

export type CreationRow = {
  id: string;
  user: string;
  template: string;
  status: 'READY' | 'GENERATING' | 'FAILED';
  createdAt: string;
  sizeMb: number;
};

export type ReportRow = {
  id: string;
  targetType: 'COMMENT' | 'MEMORY' | 'MEDIA' | 'PROFILE';
  targetPreview: string;
  reason: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH';
  reporter: string;
  createdAt: string;
  status: 'OPEN' | 'RESOLVED' | 'DISMISSED';
};

export type NotificationRow = {
  id: string;
  type: string;
  channel: 'IN_APP' | 'EMAIL' | 'PUSH';
  recipient: string;
  title: string;
  status: 'DELIVERED' | 'QUEUED' | 'FAILED' | 'READ';
  createdAt: string;
  retryable: boolean;
};

export type SubscriptionRow = {
  id: string;
  user: string;
  plan: Plan;
  status: 'ACTIVE' | 'TRIALING' | 'PAST_DUE' | 'CANCELED';
  provider: 'STRIPE' | 'REVENUECAT';
  renewsAt: string;
  mrr: number;
};

export type InvoiceRow = {
  id: string;
  user: string;
  amount: number;
  status: 'PAID' | 'OPEN' | 'REFUNDED';
  date: string;
};

export type AuditRow = {
  id: string;
  actor: string;
  actorRole: Role;
  action: string;
  target: string;
  ip: string;
  createdAt: string;
  severity: 'INFO' | 'WARN' | 'CRITICAL';
  payload: string;
};

export type FlagRow = {
  id: string;
  name: string;
  description: string;
  enabled: boolean;
  scope: string;
  updatedAt: string;
};

export type Series = {
  labels: string[];
  values: number[];
};

const seeded = (seed: number) => {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
};

function makeSeries(seed: number, points: number, base: number, drift: number, volatility: number): number[] {
  const random = seeded(seed);
  const values: number[] = [];
  let current = base;
  for (let i = 0; i < points; i += 1) {
    current = Math.max(0, current + drift + (random() - 0.5) * volatility);
    values.push(Math.round(current));
  }
  return values;
}

const dayLabels = Array.from({ length: 30 }, (_, index) => {
  const date = new Date(Date.UTC(2026, 10, 18));
  date.setUTCDate(date.getUTCDate() + index);
  return new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(date);
});

export const activitySeries: Series[] = [
  { labels: dayLabels, values: makeSeries(11, 30, 2400, 38, 320) },
  { labels: dayLabels, values: makeSeries(23, 30, 1350, 21, 240) },
  { labels: dayLabels, values: makeSeries(37, 30, 820, 14, 160) },
];

export const signupSeries = makeSeries(53, 30, 42, 1.2, 16);
export const importSeries = makeSeries(67, 30, 88, 0.9, 26);
export const aiCallSeries = makeSeries(79, 30, 620, 6, 120);
export const aiTokenSeries = makeSeries(91, 30, 1_240_000, 18_000, 260_000);

export const monthLabels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const revenueSeries = makeSeries(101, 12, 31_400, 1_450, 2_200);
export const churnSeries = makeSeries(113, 12, 3.6, -0.04, 0.5);

export const users: User[] = [
  {
    id: 'u_01',
    name: 'Ayesha Khan',
    email: 'ayesha@memoryos.app',
    role: 'ADMIN',
    plan: 'PREMIUM_PLUS',
    status: 'ACTIVE',
    collections: 1,
    memories: 148,
    imports: 6,
    joinedAt: '2025-02-11T09:24:00Z',
    lastActive: '2026-12-17T15:52:00Z',
    country: 'Pakistan',
    timezone: 'Asia/Karachi',
    clerkId: 'user_2nKqA1xYz8LmP4vB',
    aiSpend: 14.2,
    storageMb: 1840,
    tone: 'warm',
    defaultVisibility: 'SHARED',
    emailDigest: true,
    pushEnabled: true,
  },
  {
    id: 'u_02',
    name: 'Hamza Raza',
    email: 'hamza.raza@outlook.com',
    role: 'ADMIN',
    plan: 'PREMIUM',
    status: 'ACTIVE',
    collections: 2,
    memories: 96,
    imports: 4,
    joinedAt: '2025-03-02T18:12:00Z',
    lastActive: '2026-12-17T14:08:00Z',
    country: 'Pakistan',
    timezone: 'Asia/Karachi',
    clerkId: 'user_2nLbB3mNq7KvR2cD',
    aiSpend: 9.6,
    storageMb: 1120,
    tone: 'nostalgic',
    defaultVisibility: 'PRIVATE',
    emailDigest: true,
    pushEnabled: false,
  },
  {
    id: 'u_03',
    name: 'Sara Iqbal',
    email: 'sara.iqbal@gmail.com',
    role: 'SUPPORT',
    plan: 'FREE',
    status: 'ACTIVE',
    collections: 1,
    memories: 34,
    imports: 2,
    joinedAt: '2025-06-19T11:45:00Z',
    lastActive: '2026-12-17T12:31:00Z',
    country: 'Pakistan',
    timezone: 'Asia/Karachi',
    clerkId: 'user_2nMcX4pQr9JwS8eF',
    aiSpend: 1.8,
    storageMb: 210,
    tone: 'concise',
    defaultVisibility: 'PRIVATE',
    emailDigest: false,
    pushEnabled: true,
  },
  {
    id: 'u_04',
    name: 'Bilal Ahmed',
    email: 'bilal.ahmed@proton.me',
    role: 'USER',
    plan: 'PREMIUM',
    status: 'ACTIVE',
    collections: 1,
    memories: 212,
    imports: 5,
    joinedAt: '2025-04-08T07:02:00Z',
    lastActive: '2026-12-17T11:17:00Z',
    country: 'UAE',
    timezone: 'Asia/Dubai',
    clerkId: 'user_2nNdY5rPs0KxT9gG',
    aiSpend: 18.4,
    storageMb: 2600,
    tone: 'warm',
    defaultVisibility: 'SHARED',
    emailDigest: true,
    pushEnabled: true,
  },
  {
    id: 'u_05',
    name: 'Zara Sheikh',
    email: 'zara.sheikh@icloud.com',
    role: 'USER',
    plan: 'PREMIUM_PLUS',
    status: 'ACTIVE',
    collections: 3,
    memories: 402,
    imports: 11,
    joinedAt: '2024-12-01T16:40:00Z',
    lastActive: '2026-12-17T15:33:00Z',
    country: 'UK',
    timezone: 'Europe/London',
    clerkId: 'user_2nPeZ6sQt1LyU0hH',
    aiSpend: 41.7,
    storageMb: 5400,
    tone: 'poetic',
    defaultVisibility: 'PRIVATE',
    emailDigest: false,
    pushEnabled: true,
  },
  {
    id: 'u_06',
    name: 'Daniyal Ali',
    email: 'daniyal.ali@gmail.com',
    role: 'USER',
    plan: 'FREE',
    status: 'INVITED',
    collections: 0,
    memories: 0,
    imports: 0,
    joinedAt: '2026-12-14T10:05:00Z',
    lastActive: '2026-12-14T10:05:00Z',
    country: 'Pakistan',
    timezone: 'Asia/Karachi',
    clerkId: 'user_2nQfA7tRu2MzV1iJ',
    aiSpend: 0,
    storageMb: 0,
    tone: 'warm',
    defaultVisibility: 'SHARED',
    emailDigest: true,
    pushEnabled: false,
  },
  {
    id: 'u_07',
    name: 'Mahnoor Fatima',
    email: 'mahnoor.f@gmail.com',
    role: 'USER',
    plan: 'PREMIUM',
    status: 'ACTIVE',
    collections: 1,
    memories: 188,
    imports: 3,
    joinedAt: '2025-08-23T20:15:00Z',
    lastActive: '2026-12-16T22:41:00Z',
    country: 'Pakistan',
    timezone: 'Asia/Karachi',
    clerkId: 'user_2nRgB8uSv3NaW2kK',
    aiSpend: 7.9,
    storageMb: 940,
    tone: 'nostalgic',
    defaultVisibility: 'SHARED',
    emailDigest: true,
    pushEnabled: true,
  },
  {
    id: 'u_08',
    name: 'Usman Tariq',
    email: 'usman.tariq@outlook.com',
    role: 'USER',
    plan: 'FREE',
    status: 'SUSPENDED',
    collections: 1,
    memories: 46,
    imports: 9,
    joinedAt: '2025-11-04T13:28:00Z',
    lastActive: '2026-12-09T09:12:00Z',
    country: 'Pakistan',
    timezone: 'Asia/Karachi',
    clerkId: 'user_2nShC9vTw4ObX3lL',
    aiSpend: 4.3,
    storageMb: 380,
    tone: 'concise',
    defaultVisibility: 'PRIVATE',
    emailDigest: false,
    pushEnabled: false,
  },
  {
    id: 'u_09',
    name: 'Emma Clarke',
    email: 'emma.clarke@gmail.com',
    role: 'USER',
    plan: 'PREMIUM',
    status: 'ACTIVE',
    collections: 1,
    memories: 156,
    imports: 4,
    joinedAt: '2025-07-14T18:55:00Z',
    lastActive: '2026-12-17T08:26:00Z',
    country: 'Canada',
    timezone: 'America/Toronto',
    clerkId: 'user_2nTjD0wUx5PcY4mM',
    aiSpend: 12.1,
    storageMb: 1460,
    tone: 'warm',
    defaultVisibility: 'SHARED',
    emailDigest: true,
    pushEnabled: true,
  },
  {
    id: 'u_10',
    name: 'Leo Martins',
    email: 'leo.martins@proton.me',
    role: 'USER',
    plan: 'FREE',
    status: 'ACTIVE',
    collections: 1,
    memories: 61,
    imports: 1,
    joinedAt: '2026-01-30T06:18:00Z',
    lastActive: '2026-12-15T19:03:00Z',
    country: 'Brazil',
    timezone: 'America/Sao_Paulo',
    clerkId: 'user_2nUkE1xVy6QdZ5nN',
    aiSpend: 2.2,
    storageMb: 320,
    tone: 'concise',
    defaultVisibility: 'PRIVATE',
    emailDigest: true,
    pushEnabled: false,
  },
  {
    id: 'u_11',
    name: 'Priya Nair',
    email: 'priya.nair@icloud.com',
    role: 'USER',
    plan: 'PREMIUM_PLUS',
    status: 'ACTIVE',
    collections: 2,
    memories: 318,
    imports: 8,
    joinedAt: '2025-01-17T12:44:00Z',
    lastActive: '2026-12-17T13:44:00Z',
    country: 'India',
    timezone: 'Asia/Kolkata',
    clerkId: 'user_2nVlF2wWz7ReA6oO',
    aiSpend: 33.5,
    storageMb: 4120,
    tone: 'poetic',
    defaultVisibility: 'SHARED',
    emailDigest: true,
    pushEnabled: true,
  },
  {
    id: 'u_12',
    name: 'Noah Bennett',
    email: 'noah.bennett@gmail.com',
    role: 'USER',
    plan: 'FREE',
    status: 'INVITED',
    collections: 0,
    memories: 0,
    imports: 0,
    joinedAt: '2026-12-16T09:02:00Z',
    lastActive: '2026-12-16T09:02:00Z',
    country: 'USA',
    timezone: 'America/New_York',
    clerkId: 'user_2nWmG3xXa8SfB7pP',
    aiSpend: 0,
    storageMb: 0,
    tone: 'warm',
    defaultVisibility: 'PRIVATE',
    emailDigest: true,
    pushEnabled: false,
  },
  {
    id: 'u_13',
    name: 'Hana Sato',
    email: 'hana.sato@gmail.com',
    role: 'USER',
    plan: 'PREMIUM',
    status: 'ACTIVE',
    collections: 1,
    memories: 127,
    imports: 3,
    joinedAt: '2025-09-09T03:36:00Z',
    lastActive: '2026-12-16T23:58:00Z',
    country: 'Japan',
    timezone: 'Asia/Tokyo',
    clerkId: 'user_2nXnH4yYb9TgC8qQ',
    aiSpend: 8.8,
    storageMb: 1180,
    tone: 'poetic',
    defaultVisibility: 'PRIVATE',
    emailDigest: false,
    pushEnabled: true,
  },
  {
    id: 'u_14',
    name: 'Omar Haddad',
    email: 'omar.haddad@outlook.com',
    role: 'USER',
    plan: 'FREE',
    status: 'ACTIVE',
    collections: 1,
    memories: 88,
    imports: 2,
    joinedAt: '2025-10-21T15:11:00Z',
    lastActive: '2026-12-17T07:19:00Z',
    country: 'Jordan',
    timezone: 'Asia/Amman',
    clerkId: 'user_2nYoJ5zZc0UhD9rR',
    aiSpend: 3.1,
    storageMb: 640,
    tone: 'nostalgic',
    defaultVisibility: 'SHARED',
    emailDigest: true,
    pushEnabled: false,
  },
  {
    id: 'u_15',
    name: 'Sofia Rossi',
    email: 'sofia.rossi@gmail.com',
    role: 'USER',
    plan: 'PREMIUM',
    status: 'ACTIVE',
    collections: 1,
    memories: 174,
    imports: 5,
    joinedAt: '2025-05-27T10:47:00Z',
    lastActive: '2026-12-16T18:22:00Z',
    country: 'Italy',
    timezone: 'Europe/Rome',
    clerkId: 'user_2nZpK6aAd1ViE0sS',
    aiSpend: 11.4,
    storageMb: 1620,
    tone: 'warm',
    defaultVisibility: 'SHARED',
    emailDigest: true,
    pushEnabled: true,
  },
  {
    id: 'u_16',
    name: 'Elias Weber',
    email: 'elias.weber@proton.me',
    role: 'USER',
    plan: 'FREE',
    status: 'ACTIVE',
    collections: 1,
    memories: 39,
    imports: 7,
    joinedAt: '2026-02-06T08:33:00Z',
    lastActive: '2026-12-11T16:05:00Z',
    country: 'Germany',
    timezone: 'Europe/Berlin',
    clerkId: 'user_2nAqL7bBe2WjF1tT',
    aiSpend: 5.7,
    storageMb: 290,
    tone: 'concise',
    defaultVisibility: 'PRIVATE',
    emailDigest: false,
    pushEnabled: false,
  },
  {
    id: 'u_17',
    name: 'Amara Okafor',
    email: 'amara.okafor@icloud.com',
    role: 'USER',
    plan: 'PREMIUM_PLUS',
    status: 'ACTIVE',
    collections: 2,
    memories: 356,
    imports: 6,
    joinedAt: '2024-11-19T17:09:00Z',
    lastActive: '2026-12-17T14:55:00Z',
    country: 'Nigeria',
    timezone: 'Africa/Lagos',
    clerkId: 'user_2nBrM8cCf3XkG2uU',
    aiSpend: 37.2,
    storageMb: 4880,
    tone: 'poetic',
    defaultVisibility: 'SHARED',
    emailDigest: true,
    pushEnabled: true,
  },
  {
    id: 'u_18',
    name: 'Chen Wei',
    email: 'chen.wei@gmail.com',
    role: 'USER',
    plan: 'FREE',
    status: 'ACTIVE',
    collections: 1,
    memories: 72,
    imports: 2,
    joinedAt: '2025-12-13T04:26:00Z',
    lastActive: '2026-12-15T02:41:00Z',
    country: 'Singapore',
    timezone: 'Asia/Singapore',
    clerkId: 'user_2nCsN9dDg4YlH3vV',
    aiSpend: 2.6,
    storageMb: 520,
    tone: 'warm',
    defaultVisibility: 'PRIVATE',
    emailDigest: false,
    pushEnabled: true,
  },
];

export const collections: Collection[] = [
  {
    id: 'c_01',
    title: 'Ayesha & Hamza',
    ownerId: 'u_01',
    ownerName: 'Ayesha Khan',
    members: 2,
    memories: 244,
    stories: 4,
    wrapped: 2,
    imports: 6,
    visibility: 'PRIVATE',
    health: 96,
    lastActivity: '2026-12-17T15:40:00Z',
    category: 'Couple',
    anniversary: '2021-09-18',
    cover: 'is-1',
    memberInvites: false,
    storyContributions: true,
    mediaUploads: true,
    toneOverride: 'nostalgic',
  },
  {
    id: 'c_02',
    title: 'The Early Days',
    ownerId: 'u_02',
    ownerName: 'Hamza Raza',
    members: 2,
    memories: 96,
    stories: 2,
    wrapped: 1,
    imports: 4,
    visibility: 'PRIVATE',
    health: 88,
    lastActivity: '2026-12-17T13:12:00Z',
    category: 'Couple',
    anniversary: '2019-02-14',
    cover: 'is-2',
    memberInvites: true,
    storyContributions: true,
    mediaUploads: false,
    toneOverride: 'warm',
  },
  {
    id: 'c_03',
    title: 'Zara & Family',
    ownerId: 'u_05',
    ownerName: 'Zara Sheikh',
    members: 5,
    memories: 231,
    stories: 3,
    wrapped: 2,
    imports: 7,
    visibility: 'SHARED',
    health: 94,
    lastActivity: '2026-12-17T15:05:00Z',
    category: 'Family',
    anniversary: '2016-06-02',
    cover: 'is-3',
    memberInvites: true,
    storyContributions: true,
    mediaUploads: true,
    toneOverride: 'warm',
  },
  {
    id: 'c_04',
    title: 'Bilal & Fatima',
    ownerId: 'u_04',
    ownerName: 'Bilal Ahmed',
    members: 2,
    memories: 212,
    stories: 1,
    wrapped: 1,
    imports: 5,
    visibility: 'PRIVATE',
    health: 72,
    lastActivity: '2026-12-16T21:36:00Z',
    category: 'Couple',
    anniversary: '2020-11-30',
    cover: 'is-4',
    memberInvites: false,
    storyContributions: false,
    mediaUploads: true,
    toneOverride: 'warm',
  },
  {
    id: 'c_05',
    title: 'Priya & Arjun',
    ownerId: 'u_11',
    ownerName: 'Priya Nair',
    members: 2,
    memories: 318,
    stories: 5,
    wrapped: 3,
    imports: 8,
    visibility: 'PRIVATE',
    health: 91,
    lastActivity: '2026-12-17T12:48:00Z',
    category: 'Couple',
    anniversary: '2018-12-24',
    cover: 'is-5',
    memberInvites: true,
    storyContributions: true,
    mediaUploads: true,
    toneOverride: 'poetic',
  },
  {
    id: 'c_06',
    title: 'Roommates 2024',
    ownerId: 'u_09',
    ownerName: 'Emma Clarke',
    members: 4,
    memories: 156,
    stories: 1,
    wrapped: 1,
    imports: 4,
    visibility: 'LINK',
    health: 64,
    lastActivity: '2026-12-15T17:20:00Z',
    category: 'Friends',
    anniversary: '2022-08-01',
    cover: 'is-6',
    memberInvites: true,
    storyContributions: false,
    mediaUploads: false,
    toneOverride: 'concise',
  },
  {
    id: 'c_07',
    title: 'Sofia & Marco',
    ownerId: 'u_15',
    ownerName: 'Sofia Rossi',
    members: 2,
    memories: 174,
    stories: 2,
    wrapped: 1,
    imports: 5,
    visibility: 'PRIVATE',
    health: 83,
    lastActivity: '2026-12-16T15:02:00Z',
    category: 'Couple',
    anniversary: '2017-05-12',
    cover: 'is-1',
    memberInvites: false,
    storyContributions: true,
    mediaUploads: true,
    toneOverride: 'warm',
  },
  {
    id: 'c_08',
    title: 'Amara & Tunde',
    ownerId: 'u_17',
    ownerName: 'Amara Okafor',
    members: 2,
    memories: 356,
    stories: 6,
    wrapped: 4,
    imports: 6,
    visibility: 'PRIVATE',
    health: 97,
    lastActivity: '2026-12-17T14:30:00Z',
    category: 'Couple',
    anniversary: '2015-03-21',
    cover: 'is-2',
    memberInvites: true,
    storyContributions: true,
    mediaUploads: true,
    toneOverride: 'poetic',
  },
  {
    id: 'c_09',
    title: 'Hana & Yuki',
    ownerId: 'u_13',
    ownerName: 'Hana Sato',
    members: 2,
    memories: 127,
    stories: 2,
    wrapped: 1,
    imports: 3,
    visibility: 'PRIVATE',
    health: 79,
    lastActivity: '2026-12-16T22:11:00Z',
    category: 'Couple',
    anniversary: '2021-04-04',
    cover: 'is-3',
    memberInvites: false,
    storyContributions: true,
    mediaUploads: true,
    toneOverride: 'poetic',
  },
  {
    id: 'c_10',
    title: 'Mahnoor & Ali',
    ownerId: 'u_07',
    ownerName: 'Mahnoor Fatima',
    members: 2,
    memories: 188,
    stories: 1,
    wrapped: 1,
    imports: 3,
    visibility: 'PRIVATE',
    health: 68,
    lastActivity: '2026-12-14T11:45:00Z',
    category: 'Couple',
    anniversary: '2022-12-31',
    cover: 'is-4',
    memberInvites: false,
    storyContributions: false,
    mediaUploads: false,
    toneOverride: 'warm',
  },
  {
    id: 'c_11',
    title: 'Usman Archive',
    ownerId: 'u_08',
    ownerName: 'Usman Tariq',
    members: 1,
    memories: 46,
    stories: 0,
    wrapped: 0,
    imports: 9,
    visibility: 'PRIVATE',
    health: 34,
    lastActivity: '2026-12-09T09:00:00Z',
    category: 'Archive',
    anniversary: '2023-01-01',
    cover: 'is-5',
    memberInvites: false,
    storyContributions: false,
    mediaUploads: false,
    toneOverride: 'concise',
  },
  {
    id: 'c_12',
    title: 'Leo & Bea',
    ownerId: 'u_10',
    ownerName: 'Leo Martins',
    members: 2,
    memories: 61,
    stories: 0,
    wrapped: 0,
    imports: 1,
    visibility: 'SHARED',
    health: 58,
    lastActivity: '2026-12-15T18:27:00Z',
    category: 'Couple',
    anniversary: '2024-07-19',
    cover: 'is-6',
    memberInvites: true,
    storyContributions: true,
    mediaUploads: true,
    toneOverride: 'concise',
  },
];

export const memories: MemoryRow[] = [
  {
    id: 'm_01',
    title: 'The night we missed the last train',
    collectionId: 'c_01',
    collectionTitle: 'Ayesha & Hamza',
    author: 'Ayesha Khan',
    source: 'AI',
    visibility: 'SHARED',
    date: '2024-03-14',
    media: 3,
    confidence: 96,
    status: 'SAVED',
    excerpt: 'We ran through the empty station, laughing so hard we could not breathe...',
  },
  {
    id: 'm_02',
    title: 'First apartment, empty living room',
    collectionId: 'c_01',
    collectionTitle: 'Ayesha & Hamza',
    author: 'Hamza Raza',
    source: 'MANUAL',
    visibility: 'SHARED',
    date: '2022-08-01',
    media: 5,
    confidence: 100,
    status: 'SAVED',
    excerpt: 'Two chairs, one fan, and a plan taped to the wall.',
  },
  {
    id: 'm_03',
    title: 'Nani\u2019s biryani recipe, finally written down',
    collectionId: 'c_03',
    collectionTitle: 'Zara & Family',
    author: 'Zara Sheikh',
    source: 'MANUAL',
    visibility: 'SHARED',
    date: '2025-01-19',
    media: 2,
    confidence: 100,
    status: 'SAVED',
    excerpt: 'She measured nothing. That was the whole secret.',
  },
  {
    id: 'm_04',
    title: 'Concert in the rain',
    collectionId: 'c_05',
    collectionTitle: 'Priya & Arjun',
    author: 'Priya Nair',
    source: 'AI',
    visibility: 'PRIVATE',
    date: '2023-11-11',
    media: 4,
    confidence: 92,
    status: 'SAVED',
    excerpt: 'You held the umbrella and still got soaked. I sang every word wrong.',
  },
  {
    id: 'm_05',
    title: 'The \u201Cwe should get a cat\u201D conversation',
    collectionId: 'c_01',
    collectionTitle: 'Ayesha & Hamza',
    author: 'Ayesha Khan',
    source: 'AI',
    visibility: 'SHARED',
    date: '2024-07-22',
    media: 1,
    confidence: 88,
    status: 'SAVED',
    excerpt: 'Forty-one messages about names. We picked none of them.',
  },
  {
    id: 'm_06',
    title: 'Moving day, 14 hours',
    collectionId: 'c_08',
    collectionTitle: 'Amara & Tunde',
    author: 'Amara Okafor',
    source: 'MANUAL',
    visibility: 'SHARED',
    date: '2022-09-03',
    media: 8,
    confidence: 100,
    status: 'SAVED',
    excerpt: 'The lift broke at 6pm. We decided it was a sign to order pizza.',
  },
  {
    id: 'm_07',
    title: 'That argument about nothing',
    collectionId: 'c_04',
    collectionTitle: 'Bilal & Fatima',
    author: 'Bilal Ahmed',
    source: 'AI',
    visibility: 'PRIVATE',
    date: '2024-02-08',
    media: 0,
    confidence: 71,
    status: 'FLAGGED',
    excerpt: 'A disagreement about a restaurant that escalated for no reason.',
  },
  {
    id: 'm_08',
    title: 'Ammi\u2019s birthday speech',
    collectionId: 'c_03',
    collectionTitle: 'Zara & Family',
    author: 'Zara Sheikh',
    source: 'MANUAL',
    visibility: 'SHARED',
    date: '2025-06-02',
    media: 6,
    confidence: 100,
    status: 'SAVED',
    excerpt: 'Three sentences in and everyone was crying. Even the neighbours.',
  },
  {
    id: 'm_09',
    title: 'The day the a/c died',
    collectionId: 'c_06',
    collectionTitle: 'Roommates 2024',
    author: 'Emma Clarke',
    source: 'AI',
    visibility: 'LINK',
    date: '2024-06-27',
    media: 2,
    confidence: 84,
    status: 'SAVED',
    excerpt: 'Four people, one fan, and a group chat that became a survival log.',
  },
  {
    id: 'm_10',
    title: 'Road trip to the coast',
    collectionId: 'c_07',
    collectionTitle: 'Sofia & Marco',
    author: 'Sofia Rossi',
    source: 'MANUAL',
    visibility: 'SHARED',
    date: '2023-08-15',
    media: 12,
    confidence: 100,
    status: 'SAVED',
    excerpt: 'We missed the ferry and found a bakery that changed the whole trip.',
  },
  {
    id: 'm_11',
    title: 'The first message',
    collectionId: 'c_01',
    collectionTitle: 'Ayesha & Hamza',
    author: 'Ayesha Khan',
    source: 'AI',
    visibility: 'PRIVATE',
    date: '2021-09-18',
    media: 1,
    confidence: 99,
    status: 'SAVED',
    excerpt: '\u201CHey, is this the girl from the bookshop?\u201D',
  },
  {
    id: 'm_12',
    title: 'Hana\u2019s first trip to Kyoto',
    collectionId: 'c_09',
    collectionTitle: 'Hana & Yuki',
    author: 'Hana Sato',
    source: 'MANUAL',
    visibility: 'PRIVATE',
    date: '2022-04-04',
    media: 7,
    confidence: 100,
    status: 'SAVED',
    excerpt: 'We got lost twice and found the quietest temple in the city.',
  },
  {
    id: 'm_13',
    title: 'The playlist with no name',
    collectionId: 'c_05',
    collectionTitle: 'Priya & Arjun',
    author: 'Priya Nair',
    source: 'AI',
    visibility: 'SHARED',
    date: '2024-01-09',
    media: 0,
    confidence: 87,
    status: 'SAVED',
    excerpt: 'Thirty-eight songs, one repeated eleven times.',
  },
  {
    id: 'm_14',
    title: 'Mahnoor\u2019s graduation',
    collectionId: 'c_10',
    collectionTitle: 'Mahnoor & Ali',
    author: 'Mahnoor Fatima',
    source: 'MANUAL',
    visibility: 'SHARED',
    date: '2024-05-30',
    media: 9,
    confidence: 100,
    status: 'SAVED',
    excerpt: 'The cap flew into the second row. We still have it.',
  },
  {
    id: 'm_15',
    title: 'The rainy Sunday',
    collectionId: 'c_02',
    collectionTitle: 'The Early Days',
    author: 'Hamza Raza',
    source: 'AI',
    visibility: 'PRIVATE',
    date: '2019-03-10',
    media: 1,
    confidence: 93,
    status: 'SAVED',
    excerpt: 'We stayed in, made tea four times, and talked until 2am.',
  },
  {
    id: 'm_16',
    title: 'Usman\u2019s old camera roll',
    collectionId: 'c_11',
    collectionTitle: 'Usman Archive',
    author: 'Usman Tariq',
    source: 'MANUAL',
    visibility: 'PRIVATE',
    date: '2023-04-18',
    media: 24,
    confidence: 100,
    status: 'FLAGGED',
    excerpt: 'Imported archive of 2023 photos, mounted without captions.',
  },
  {
    id: 'm_17',
    title: 'The proposal, from my side',
    collectionId: 'c_08',
    collectionTitle: 'Amara & Tunde',
    author: 'Amara Okafor',
    source: 'MANUAL',
    visibility: 'PRIVATE',
    date: '2024-12-24',
    media: 4,
    confidence: 100,
    status: 'SAVED',
    excerpt: 'I had the whole speech ready. I forgot all of it.',
  },
  {
    id: 'm_18',
    title: 'First week of the new job',
    collectionId: 'c_12',
    collectionTitle: 'Leo & Bea',
    author: 'Leo Martins',
    source: 'AI',
    visibility: 'SHARED',
    date: '2025-02-07',
    media: 0,
    confidence: 82,
    status: 'DRAFT',
    excerpt: 'Long messages about being tired, and one about the good coffee downstairs.',
  },
  {
    id: 'm_19',
    title: 'Eid at home',
    collectionId: 'c_03',
    collectionTitle: 'Zara & Family',
    author: 'Zara Sheikh',
    source: 'MANUAL',
    visibility: 'SHARED',
    date: '2025-03-30',
    media: 11,
    confidence: 100,
    status: 'SAVED',
    excerpt: 'The table could not fit another plate. We made it fit.',
  },
  {
    id: 'm_20',
    title: 'Our first plant survived',
    collectionId: 'c_01',
    collectionTitle: 'Ayesha & Hamza',
    author: 'Hamza Raza',
    source: 'MANUAL',
    visibility: 'SHARED',
    date: '2023-05-16',
    media: 2,
    confidence: 100,
    status: 'SAVED',
    excerpt: 'Nine months. It was a monstera. We named it after a pizza.',
  },
];

export const imports: ImportRow[] = [
  {
    id: 'i_01',
    filename: 'chat_with_hamza_2024.txt',
    userId: 'u_01',
    userName: 'Ayesha Khan',
    collectionId: 'c_01',
    collectionTitle: 'Ayesha & Hamza',
    type: 'TXT',
    status: 'CANDIDATES_READY',
    stage: 'Scoring candidates',
    progress: 92,
    messages: 14820,
    candidates: 46,
    kept: 0,
    duration: 214,
    createdAt: '2026-12-17T15:01:00Z',
  },
  {
    id: 'i_02',
    filename: 'WhatsApp Chat with Arjun.zip',
    userId: 'u_11',
    userName: 'Priya Nair',
    collectionId: 'c_05',
    collectionTitle: 'Priya & Arjun',
    type: 'ZIP',
    status: 'ANALYZING',
    stage: 'Merging chunks',
    progress: 67,
    messages: 26310,
    candidates: 0,
    kept: 0,
    duration: 388,
    createdAt: '2026-12-17T14:36:00Z',
  },
  {
    id: 'i_03',
    filename: 'family_group_2023.txt',
    userId: 'u_05',
    userName: 'Zara Sheikh',
    collectionId: 'c_03',
    collectionTitle: 'Zara & Family',
    type: 'TXT',
    status: 'COMPLETED',
    stage: 'Completed',
    progress: 100,
    messages: 4211,
    candidates: 28,
    kept: 19,
    duration: 96,
    createdAt: '2026-12-17T12:12:00Z',
  },
  {
    id: 'i_04',
    filename: 'chat_export_final.zip',
    userId: 'u_04',
    userName: 'Bilal Ahmed',
    collectionId: 'c_04',
    collectionTitle: 'Bilal & Fatima',
    type: 'ZIP',
    status: 'FAILED',
    stage: 'Chunking',
    progress: 41,
    messages: 9120,
    candidates: 0,
    kept: 0,
    duration: 44,
    createdAt: '2026-12-17T11:29:00Z',
    error: 'ZIP expansion exceeded 512 MB uncompressed limit',
  },
  {
    id: 'i_05',
    filename: 'with_tunde.txt',
    userId: 'u_17',
    userName: 'Amara Okafor',
    collectionId: 'c_08',
    collectionTitle: 'Amara & Tunde',
    type: 'TXT',
    status: 'COMPLETED',
    stage: 'Completed',
    progress: 100,
    messages: 31200,
    candidates: 54,
    kept: 38,
    duration: 462,
    createdAt: '2026-12-17T09:48:00Z',
  },
  {
    id: 'i_06',
    filename: 'emma_chat.txt',
    userId: 'u_09',
    userName: 'Emma Clarke',
    collectionId: 'c_06',
    collectionTitle: 'Roommates 2024',
    type: 'TXT',
    status: 'COMPLETED',
    stage: 'Completed',
    progress: 100,
    messages: 6402,
    candidates: 22,
    kept: 11,
    duration: 121,
    createdAt: '2026-12-16T22:17:00Z',
  },
  {
    id: 'i_07',
    filename: 'sato_archive.zip',
    userId: 'u_13',
    userName: 'Hana Sato',
    collectionId: 'c_09',
    collectionTitle: 'Hana & Yuki',
    type: 'ZIP',
    status: 'PARTIAL',
    stage: 'Merging chunks',
    progress: 88,
    messages: 18740,
    candidates: 31,
    kept: 8,
    duration: 356,
    createdAt: '2026-12-16T19:04:00Z',
    error: '3 of 22 chunks rejected by schema validation',
  },
  {
    id: 'i_08',
    filename: 'usman_backup.txt',
    userId: 'u_08',
    userName: 'Usman Tariq',
    collectionId: 'c_11',
    collectionTitle: 'Usman Archive',
    type: 'TXT',
    status: 'FAILED',
    stage: 'Parsing',
    progress: 12,
    messages: 0,
    candidates: 0,
    kept: 0,
    duration: 8,
    createdAt: '2026-12-16T16:30:00Z',
    error: 'Unrecognized export format: no timestamp match on first 50 lines',
  },
  {
    id: 'i_09',
    filename: 'sofia_marco_2022.zip',
    userId: 'u_15',
    userName: 'Sofia Rossi',
    collectionId: 'c_07',
    collectionTitle: 'Sofia & Marco',
    type: 'ZIP',
    status: 'COMPLETED',
    stage: 'Completed',
    progress: 100,
    messages: 15480,
    candidates: 39,
    kept: 27,
    duration: 287,
    createdAt: '2026-12-16T14:55:00Z',
  },
  {
    id: 'i_10',
    filename: 'daniyal_new.txt',
    userId: 'u_06',
    userName: 'Daniyal Ali',
    collectionId: 'c_02',
    collectionTitle: 'The Early Days',
    type: 'TXT',
    status: 'QUEUED',
    stage: 'Queued',
    progress: 0,
    messages: 0,
    candidates: 0,
    kept: 0,
    duration: 0,
    createdAt: '2026-12-17T15:44:00Z',
  },
  {
    id: 'i_11',
    filename: 'leo_bea.txt',
    userId: 'u_10',
    userName: 'Leo Martins',
    collectionId: 'c_12',
    collectionTitle: 'Leo & Bea',
    type: 'TXT',
    status: 'FAILED',
    stage: 'Scoring candidates',
    progress: 76,
    messages: 3810,
    candidates: 12,
    kept: 0,
    duration: 71,
    createdAt: '2026-12-15T18:02:00Z',
    error: 'Gemini returned 503 after 3 retries',
  },
  {
    id: 'i_12',
    filename: 'mahnoor_ali.zip',
    userId: 'u_07',
    userName: 'Mahnoor Fatima',
    collectionId: 'c_10',
    collectionTitle: 'Mahnoor & Ali',
    type: 'ZIP',
    status: 'COMPLETED',
    stage: 'Completed',
    progress: 100,
    messages: 9820,
    candidates: 25,
    kept: 14,
    duration: 173,
    createdAt: '2026-12-14T11:41:00Z',
  },
  {
    id: 'i_13',
    filename: 'roommates_2025.txt',
    userId: 'u_09',
    userName: 'Emma Clarke',
    collectionId: 'c_06',
    collectionTitle: 'Roommates 2024',
    type: 'TXT',
    status: 'CANDIDATES_READY',
    stage: 'Awaiting review',
    progress: 100,
    messages: 5120,
    candidates: 19,
    kept: 0,
    duration: 102,
    createdAt: '2026-12-17T08:12:00Z',
  },
  {
    id: 'i_14',
    filename: 'first_year.zip',
    userId: 'u_02',
    userName: 'Hamza Raza',
    collectionId: 'c_02',
    collectionTitle: 'The Early Days',
    type: 'ZIP',
    status: 'COMPLETED',
    stage: 'Completed',
    progress: 100,
    messages: 22400,
    candidates: 41,
    kept: 33,
    duration: 398,
    createdAt: '2026-12-13T20:14:00Z',
  },
];

export const importStages = [
  { label: 'Queued', value: 1 },
  { label: 'Parsing', value: 14 },
  { label: 'Chunking', value: 12 },
  { label: 'AI scoring', value: 9 },
  { label: 'Candidates ready', value: 3 },
  { label: 'Completed', value: 411 },
];

export const jobs: JobRow[] = [
  { id: 'j_9f2a', kind: 'import.process', status: 'PROCESSING', attempts: 1, queuedAt: '2026-12-17T15:01:00Z', duration: 214, worker: 'api-01' },
  { id: 'j_7c1e', kind: 'import.process', status: 'PROCESSING', attempts: 1, queuedAt: '2026-12-17T14:36:00Z', duration: 388, worker: 'api-01' },
  { id: 'j_3b8d', kind: 'story.generate', status: 'QUEUED', attempts: 0, queuedAt: '2026-12-17T15:39:00Z', duration: 0, worker: '-' },
  { id: 'j_5a4f', kind: 'wrapped.generate', status: 'QUEUED', attempts: 0, queuedAt: '2026-12-17T15:41:00Z', duration: 0, worker: '-' },
  { id: 'j_2d6c', kind: 'import.process', status: 'FAILED', attempts: 3, queuedAt: '2026-12-15T18:02:00Z', duration: 71, worker: 'api-01' },
  { id: 'j_8e0b', kind: 'studio.render', status: 'COMPLETED', attempts: 1, queuedAt: '2026-12-17T13:20:00Z', duration: 46, worker: 'api-01' },
];

export const stories: StoryRow[] = [
  { id: 's_01', title: 'The Long Way Home', collectionId: 'c_01', collectionTitle: 'Ayesha & Hamza', style: 'cinematic', chapters: 6, status: 'READY', publication: 'CURRENT', versions: 3, updatedAt: '2026-12-17T10:42:00Z', words: 2410 },
  { id: 's_02', title: 'A House Full of Voices', collectionId: 'c_03', collectionTitle: 'Zara & Family', style: 'warm', chapters: 8, status: 'READY', publication: 'CURRENT', versions: 2, updatedAt: '2026-12-16T18:11:00Z', words: 3180 },
  { id: 's_03', title: 'Rain, Trains, and You', collectionId: 'c_05', collectionTitle: 'Priya & Arjun', style: 'poetic', chapters: 5, status: 'GENERATING', publication: 'DRAFT', versions: 1, updatedAt: '2026-12-17T15:38:00Z', words: 0 },
  { id: 's_04', title: 'The Years We Kept', collectionId: 'c_08', collectionTitle: 'Amara & Tunde', style: 'cinematic', chapters: 7, status: 'READY', publication: 'CURRENT', versions: 4, updatedAt: '2026-12-17T09:20:00Z', words: 2860 },
  { id: 's_05', title: 'Ordinary Sundays', collectionId: 'c_02', collectionTitle: 'The Early Days', style: 'minimal', chapters: 4, status: 'PARTIAL', publication: 'DRAFT', versions: 2, updatedAt: '2026-12-15T21:08:00Z', words: 1140 },
  { id: 's_06', title: 'Between Two Cities', collectionId: 'c_07', collectionTitle: 'Sofia & Marco', style: 'warm', chapters: 5, status: 'READY', publication: 'VERSION', versions: 2, updatedAt: '2026-12-14T16:40:00Z', words: 1980 },
  { id: 's_07', title: 'Where the Light Falls', collectionId: 'c_09', collectionTitle: 'Hana & Yuki', style: 'poetic', chapters: 4, status: 'READY', publication: 'CURRENT', versions: 1, updatedAt: '2026-12-13T12:15:00Z', words: 1520 },
  { id: 's_08', title: 'The Flat Above the Bakery', collectionId: 'c_06', collectionTitle: 'Roommates 2024', style: 'minimal', chapters: 3, status: 'FAILED', publication: 'DRAFT', versions: 1, updatedAt: '2026-12-12T09:02:00Z', words: 0 },
  { id: 's_09', title: 'Every Version of Us', collectionId: 'c_01', collectionTitle: 'Ayesha & Hamza', style: 'cinematic', chapters: 6, status: 'READY', publication: 'ARCHIVED', versions: 5, updatedAt: '2026-11-28T19:30:00Z', words: 2380 },
  { id: 's_10', title: 'First Snow', collectionId: 'c_12', collectionTitle: 'Leo & Bea', style: 'warm', chapters: 3, status: 'READY', publication: 'CURRENT', versions: 1, updatedAt: '2026-12-10T08:55:00Z', words: 860 },
];

export const wrapped: WrappedRow[] = [
  { id: 'w_01', collectionId: 'c_01', collectionTitle: 'Ayesha & Hamza', period: '2026', slides: 12, status: 'READY', generatedAt: '2026-12-16T20:10:00Z', views: 24, downloads: 6 },
  { id: 'w_02', collectionId: 'c_08', collectionTitle: 'Amara & Tunde', period: '2026', slides: 12, status: 'READY', generatedAt: '2026-12-16T12:44:00Z', views: 41, downloads: 12 },
  { id: 'w_03', collectionId: 'c_05', collectionTitle: 'Priya & Arjun', period: '2026', slides: 12, status: 'GENERATING', generatedAt: '2026-12-17T15:20:00Z', views: 0, downloads: 0 },
  { id: 'w_04', collectionId: 'c_03', collectionTitle: 'Zara & Family', period: '2026', slides: 12, status: 'READY', generatedAt: '2026-12-14T18:01:00Z', views: 18, downloads: 4 },
  { id: 'w_05', collectionId: 'c_07', collectionTitle: 'Sofia & Marco', period: '2026', slides: 12, status: 'READY', generatedAt: '2026-12-11T09:35:00Z', views: 11, downloads: 2 },
  { id: 'w_06', collectionId: 'c_09', collectionTitle: 'Hana & Yuki', period: '2026', slides: 12, status: 'FAILED', generatedAt: '2026-12-10T21:12:00Z', views: 0, downloads: 0 },
  { id: 'w_07', collectionId: 'c_02', collectionTitle: 'The Early Days', period: '2025', slides: 12, status: 'READY', generatedAt: '2026-01-04T11:20:00Z', views: 32, downloads: 9 },
  { id: 'w_08', collectionId: 'c_06', collectionTitle: 'Roommates 2024', period: '2025', slides: 10, status: 'READY', generatedAt: '2026-01-02T15:45:00Z', views: 7, downloads: 1 },
];

export const templates: TemplateRow[] = [
  { id: 't_01', name: 'Polaroid Wall', category: 'Poster', premium: false, price: 0, uses: 4210, status: 'LIVE', theme: 'Vintage', art: 1 },
  { id: 't_02', name: 'Cinematic Reel', category: 'Video', premium: true, price: 9, uses: 1880, status: 'LIVE', theme: 'Cinematic', art: 2 },
  { id: 't_03', name: 'Love Letters', category: 'Book', premium: true, price: 19, uses: 960, status: 'LIVE', theme: 'Romantic', art: 3 },
  { id: 't_04', name: 'Soft Grid', category: 'Wallpaper', premium: false, price: 0, uses: 7640, status: 'LIVE', theme: 'Minimal', art: 4 },
  { id: 't_05', name: 'Scrapbook 98', category: 'Book', premium: true, price: 15, uses: 1120, status: 'LIVE', theme: 'Scrapbook', art: 5 },
  { id: 't_06', name: 'Field Notes', category: 'Card', premium: false, price: 0, uses: 2380, status: 'LIVE', theme: 'Travel', art: 6 },
  { id: 't_07', name: 'Gold Foil Anniversary', category: 'Card', premium: true, price: 7, uses: 540, status: 'DRAFT', theme: 'Romantic', art: 3 },
  { id: 't_08', name: 'Night Train', category: 'Video', premium: true, price: 12, uses: 310, status: 'DRAFT', theme: 'Cinematic', art: 2 },
  { id: 't_09', name: 'Linen & Ink', category: 'Poster', premium: false, price: 0, uses: 1970, status: 'RETIRED', theme: 'Minimal', art: 4 },
];

export const themes: ThemeRow[] = [
  { id: 'th_01', name: 'Romantic', colors: ['#fbe9ee', '#f3c9d6', '#b96f8d', '#3b1f38'], uses: 6210, status: 'LIVE' },
  { id: 'th_02', name: 'Cinematic', colors: ['#1d1720', '#4a2746', '#e89aae', '#fff9f7'], uses: 3440, status: 'LIVE' },
  { id: 'th_03', name: 'Minimal', colors: ['#faf9f7', '#e7e4de', '#8a857a', '#1d1720'], uses: 5120, status: 'LIVE' },
  { id: 'th_04', name: 'Vintage', colors: ['#f4efdc', '#e6dcc0', '#b08d57', '#3d3832'], uses: 2780, status: 'LIVE' },
  { id: 'th_05', name: 'Scrapbook', colors: ['#fff5f2', '#f5d8d0', '#c9b7d8', '#524c42'], uses: 1980, status: 'LIVE' },
  { id: 'th_06', name: 'Travel', colors: ['#e6ecf2', '#cfdbe7', '#5b6d84', '#22303f'], uses: 1460, status: 'DRAFT' },
];

export const creations: CreationRow[] = [
  { id: 'cr_01', user: 'Zara Sheikh', template: 'Love Letters', status: 'READY', createdAt: '2026-12-17T13:22:00Z', sizeMb: 18.4 },
  { id: 'cr_02', user: 'Amara Okafor', template: 'Cinematic Reel', status: 'GENERATING', createdAt: '2026-12-17T15:31:00Z', sizeMb: 0 },
  { id: 'cr_03', user: 'Priya Nair', template: 'Polaroid Wall', status: 'READY', createdAt: '2026-12-17T11:08:00Z', sizeMb: 6.2 },
  { id: 'cr_04', user: 'Sofia Rossi', template: 'Soft Grid', status: 'READY', createdAt: '2026-12-16T20:45:00Z', sizeMb: 2.8 },
  { id: 'cr_05', user: 'Hana Sato', template: 'Scrapbook 98', status: 'FAILED', createdAt: '2026-12-16T18:12:00Z', sizeMb: 0 },
  { id: 'cr_06', user: 'Emma Clarke', template: 'Field Notes', status: 'READY', createdAt: '2026-12-16T15:30:00Z', sizeMb: 1.9 },
  { id: 'cr_07', user: 'Ayesha Khan', template: 'Polaroid Wall', status: 'READY', createdAt: '2026-12-15T22:02:00Z', sizeMb: 7.4 },
  { id: 'cr_08', user: 'Leo Martins', template: 'Soft Grid', status: 'READY', createdAt: '2026-12-15T10:16:00Z', sizeMb: 2.1 },
];

export const reports: ReportRow[] = [
  { id: 'r_01', targetType: 'COMMENT', targetPreview: 'You always do this, and honestly I am done pretending it is fine...', reason: 'Harassment', severity: 'HIGH', reporter: 'Sara Iqbal', createdAt: '2026-12-17T14:02:00Z', status: 'OPEN' },
  { id: 'r_02', targetType: 'MEDIA', targetPreview: 'IMG_2841.jpg uploaded to Usman Archive', reason: 'Explicit content', severity: 'HIGH', reporter: 'Automated scan', createdAt: '2026-12-17T09:12:00Z', status: 'OPEN' },
  { id: 'r_03', targetType: 'MEMORY', targetPreview: 'That argument about nothing', reason: 'Private content shared', severity: 'MEDIUM', reporter: 'Fatima Ahmed', createdAt: '2026-12-16T21:48:00Z', status: 'OPEN' },
  { id: 'r_04', targetType: 'PROFILE', targetPreview: 'Daniyal Ali - profile name and bio', reason: 'Impersonation', severity: 'MEDIUM', reporter: 'Hamza Raza', createdAt: '2026-12-16T17:25:00Z', status: 'OPEN' },
  { id: 'r_05', targetType: 'COMMENT', targetPreview: 'Spam link repeated across 14 conversation threads', reason: 'Spam', severity: 'LOW', reporter: 'Automated scan', createdAt: '2026-12-16T11:06:00Z', status: 'OPEN' },
  { id: 'r_06', targetType: 'MEMORY', targetPreview: 'First week of the new job', reason: 'Sensitive personal data', severity: 'MEDIUM', reporter: 'Bea Martins', createdAt: '2026-12-15T19:37:00Z', status: 'OPEN' },
  { id: 'r_07', targetType: 'MEDIA', targetPreview: 'voice_note_0034.m4a in Bilal & Fatima', reason: 'Copyright', severity: 'LOW', reporter: 'Automated scan', createdAt: '2026-12-15T13:14:00Z', status: 'OPEN' },
  { id: 'r_08', targetType: 'PROFILE', targetPreview: 'usman.tariq@outlook.com - avatar', reason: 'Off-platform solicitation', severity: 'LOW', reporter: 'Sara Iqbal', createdAt: '2026-12-14T10:20:00Z', status: 'RESOLVED' },
];

export const notifications: NotificationRow[] = [
  { id: 'n_01', type: 'MEMORY_SHARED', channel: 'IN_APP', recipient: 'Hamza Raza', title: 'Ayesha shared a new memory', status: 'READ', createdAt: '2026-12-17T15:44:00Z', retryable: false },
  { id: 'n_02', type: 'PROCESSING_COMPLETE', channel: 'IN_APP', recipient: 'Zara Sheikh', title: 'Chat import complete', status: 'DELIVERED', createdAt: '2026-12-17T12:14:00Z', retryable: false },
  { id: 'n_03', type: 'STORY_GENERATED', channel: 'EMAIL', recipient: 'Amara Okafor', title: 'Your story is ready', status: 'DELIVERED', createdAt: '2026-12-17T09:22:00Z', retryable: false },
  { id: 'n_04', type: 'PARTNER_INVITE', channel: 'EMAIL', recipient: 'Daniyal Ali', title: 'You have been invited', status: 'FAILED', createdAt: '2026-12-16T18:40:00Z', retryable: true },
  { id: 'n_05', type: 'WRAPPED_READY', channel: 'PUSH', recipient: 'Priya Nair', title: 'Your Wrapped is ready', status: 'QUEUED', createdAt: '2026-12-17T15:26:00Z', retryable: false },
  { id: 'n_06', type: 'ANNIVERSARY_REMINDER', channel: 'EMAIL', recipient: 'Sofia Rossi', title: 'Anniversary in 3 days', status: 'DELIVERED', createdAt: '2026-12-17T07:00:00Z', retryable: false },
  { id: 'n_07', type: 'MEMORY_SHARED', channel: 'PUSH', recipient: 'Hana Sato', title: 'Yuki added a memory', status: 'FAILED', createdAt: '2026-12-16T22:02:00Z', retryable: true },
  { id: 'n_08', type: 'PROCESSING_COMPLETE', channel: 'EMAIL', recipient: 'Bilal Ahmed', title: 'Import failed', status: 'DELIVERED', createdAt: '2026-12-17T11:30:00Z', retryable: false },
  { id: 'n_09', type: 'PARTNER_INVITE', channel: 'IN_APP', recipient: 'Noah Bennett', title: 'Invite waiting', status: 'READ', createdAt: '2026-12-16T09:04:00Z', retryable: false },
  { id: 'n_10', type: 'STORY_GENERATED', channel: 'EMAIL', recipient: 'Priya Nair', title: 'Story draft needs review', status: 'DELIVERED', createdAt: '2026-12-15T19:48:00Z', retryable: false },
  { id: 'n_11', type: 'WRAPPED_READY', channel: 'EMAIL', recipient: 'Emma Clarke', title: 'Your Wrapped 2025 is ready', status: 'DELIVERED', createdAt: '2026-12-14T10:12:00Z', retryable: false },
  { id: 'n_12', type: 'ANNIVERSARY_REMINDER', channel: 'PUSH', recipient: 'Chen Wei', title: 'Anniversary tomorrow', status: 'FAILED', createdAt: '2026-12-13T07:00:00Z', retryable: true },
];

export const plans = [
  { id: 'FREE', name: 'Free', price: 0, subscribers: 9112, mrr: 0, churn: 4.8, memories: '50', stories: '2', studio: false, wrapped: false },
  { id: 'PREMIUM', name: 'Premium', price: 9, subscribers: 3081, mrr: 27_729, churn: 2.1, memories: '500', stories: '20', studio: true, wrapped: true },
  { id: 'PREMIUM_PLUS', name: 'Premium+', price: 19, subscribers: 654, mrr: 12_426, churn: 1.2, memories: 'Unlimited', stories: 'Unlimited', studio: true, wrapped: true },
];

export const subscriptions: SubscriptionRow[] = [
  { id: 'sub_01', user: 'Zara Sheikh', plan: 'PREMIUM_PLUS', status: 'ACTIVE', provider: 'STRIPE', renewsAt: '2027-01-01', mrr: 19 },
  { id: 'sub_02', user: 'Priya Nair', plan: 'PREMIUM_PLUS', status: 'ACTIVE', provider: 'REVENUECAT', renewsAt: '2026-12-28', mrr: 19 },
  { id: 'sub_03', user: 'Amara Okafor', plan: 'PREMIUM_PLUS', status: 'ACTIVE', provider: 'REVENUECAT', renewsAt: '2027-01-14', mrr: 19 },
  { id: 'sub_04', user: 'Bilal Ahmed', plan: 'PREMIUM', status: 'PAST_DUE', provider: 'STRIPE', renewsAt: '2026-12-15', mrr: 9 },
  { id: 'sub_05', user: 'Hana Sato', plan: 'PREMIUM', status: 'TRIALING', provider: 'REVENUECAT', renewsAt: '2026-12-24', mrr: 9 },
  { id: 'sub_06', user: 'Sofia Rossi', plan: 'PREMIUM', status: 'ACTIVE', provider: 'STRIPE', renewsAt: '2027-01-07', mrr: 9 },
  { id: 'sub_07', user: 'Mahnoor Fatima', plan: 'PREMIUM', status: 'CANCELED', provider: 'STRIPE', renewsAt: '2026-12-31', mrr: 9 },
  { id: 'sub_08', user: 'Hamza Raza', plan: 'PREMIUM', status: 'ACTIVE', provider: 'STRIPE', renewsAt: '2027-02-02', mrr: 9 },
  { id: 'sub_09', user: 'Omar Haddad', plan: 'FREE', status: 'ACTIVE', provider: 'STRIPE', renewsAt: '2027-01-01', mrr: 0 },
  { id: 'sub_10', user: 'Usman Tariq', plan: 'FREE', status: 'CANCELED', provider: 'STRIPE', renewsAt: '2026-12-01', mrr: 0 },
];

export const invoices: InvoiceRow[] = [
  { id: 'in_9001', user: 'Zara Sheikh', amount: 19, status: 'PAID', date: '2026-12-01' },
  { id: 'in_9002', user: 'Priya Nair', amount: 19, status: 'PAID', date: '2026-11-28' },
  { id: 'in_9003', user: 'Bilal Ahmed', amount: 9, status: 'OPEN', date: '2026-12-15' },
  { id: 'in_9004', user: 'Sofia Rossi', amount: 9, status: 'PAID', date: '2026-12-07' },
  { id: 'in_9005', user: 'Amara Okafor', amount: 19, status: 'PAID', date: '2026-12-14' },
  { id: 'in_9006', user: 'Mahnoor Fatima', amount: 9, status: 'REFUNDED', date: '2026-11-30' },
  { id: 'in_9007', user: 'Hamza Raza', amount: 9, status: 'PAID', date: '2026-12-02' },
  { id: 'in_9008', user: 'Hana Sato', amount: 9, status: 'OPEN', date: '2026-12-16' },
];

export const auditEvents: AuditRow[] = [
  { id: 'a_01', actor: 'Ayesha Khan', actorRole: 'ADMIN', action: 'user.suspend', target: 'Usman Tariq', ip: '103.22.14.8', createdAt: '2026-12-17T16:02:00Z', severity: 'WARN', payload: '{"reason":"repeated_import_abuse","duration":"7d"}' },
  { id: 'a_02', actor: 'System', actorRole: 'SUPPORT', action: 'job.recover', target: 'j_7c1e', ip: 'internal', createdAt: '2026-12-17T15:52:00Z', severity: 'INFO', payload: '{"resumed":2,"failed":0}' },
  { id: 'a_03', actor: 'Sara Iqbal', actorRole: 'SUPPORT', action: 'report.resolve', target: 'r_08', ip: '39.45.88.2', createdAt: '2026-12-17T15:28:00Z', severity: 'INFO', payload: '{"outcome":"warned_user"}' },
  { id: 'a_04', actor: 'Hamza Raza', actorRole: 'ADMIN', action: 'template.publish', target: 'Gold Foil Anniversary', ip: '103.22.14.9', createdAt: '2026-12-17T14:44:00Z', severity: 'INFO', payload: '{"from":"DRAFT","to":"LIVE"}' },
  { id: 'a_05', actor: 'System', actorRole: 'SUPPORT', action: 'import.fail', target: 'i_04', ip: 'internal', createdAt: '2026-12-17T11:29:00Z', severity: 'WARN', payload: '{"code":"ZIP_LIMIT_EXCEEDED"}' },
  { id: 'a_06', actor: 'Ayesha Khan', actorRole: 'ADMIN', action: 'flag.disable', target: 'openai_provider', ip: '103.22.14.8', createdAt: '2026-12-17T10:15:00Z', severity: 'WARN', payload: '{"reason":"provider_not_implemented"}' },
  { id: 'a_07', actor: 'Sara Iqbal', actorRole: 'SUPPORT', action: 'user.reset_password', target: 'Chen Wei', ip: '39.45.88.2', createdAt: '2026-12-16T18:12:00Z', severity: 'INFO', payload: '{"channel":"email"}' },
  { id: 'a_08', actor: 'System', actorRole: 'SUPPORT', action: 'notification.fail', target: 'n_04', ip: 'internal', createdAt: '2026-12-16T18:40:00Z', severity: 'WARN', payload: '{"channel":"EMAIL","reason":"sender_not_configured"}' },
  { id: 'a_09', actor: 'Ayesha Khan', actorRole: 'ADMIN', action: 'collection.inspect', target: 'Usman Archive', ip: '103.22.14.8', createdAt: '2026-12-16T16:22:00Z', severity: 'INFO', payload: '{"reason":"abuse_report"}' },
  { id: 'a_10', actor: 'Hamza Raza', actorRole: 'ADMIN', action: 'user.role_change', target: 'Sara Iqbal', ip: '103.22.14.9', createdAt: '2026-12-16T12:04:00Z', severity: 'CRITICAL', payload: '{"from":"USER","to":"SUPPORT"}' },
  { id: 'a_11', actor: 'System', actorRole: 'SUPPORT', action: 'ai.provider_error', target: 'gemini', ip: 'internal', createdAt: '2026-12-15T18:02:00Z', severity: 'WARN', payload: '{"status":503,"retries":3}' },
  { id: 'a_12', actor: 'Ayesha Khan', actorRole: 'ADMIN', action: 'settings.update', target: 'feature_flags', ip: '103.22.14.8', createdAt: '2026-12-15T11:40:00Z', severity: 'INFO', payload: '{"semantic_search":true}' },
  { id: 'a_13', actor: 'Sara Iqbal', actorRole: 'SUPPORT', action: 'invite.revoke', target: 'inv_8c21', ip: '39.45.88.2', createdAt: '2026-12-14T15:26:00Z', severity: 'INFO', payload: '{"reason":"requested"}' },
  { id: 'a_14', actor: 'System', actorRole: 'SUPPORT', action: 'storage.quota_warn', target: 'Zara Sheikh', ip: 'internal', createdAt: '2026-12-14T09:02:00Z', severity: 'WARN', payload: '{"usedMb":5400,"limitMb":10240}' },
  { id: 'a_15', actor: 'Hamza Raza', actorRole: 'ADMIN', action: 'story.moderate', target: 's_08', ip: '103.22.14.9', createdAt: '2026-12-12T09:30:00Z', severity: 'INFO', payload: '{"action":"archive"}' },
  { id: 'a_16', actor: 'Ayesha Khan', actorRole: 'ADMIN', action: 'billing.plan_update', target: 'PREMIUM_PLUS', ip: '103.22.14.8', createdAt: '2026-12-11T17:12:00Z', severity: 'CRITICAL', payload: '{"price":19,"previous":17}' },
];

export const flags: FlagRow[] = [
  { id: 'f_01', name: 'semantic_search', description: 'Enable the pgvector-backed semantic search endpoint.', enabled: false, scope: 'All users', updatedAt: '2026-12-15T11:40:00Z' },
  { id: 'f_02', name: 'email_notifications', description: 'Send real email through Resend. Currently a console mock.', enabled: false, scope: 'All users', updatedAt: '2026-12-15T11:40:00Z' },
  { id: 'f_03', name: 'push_notifications', description: 'Expo push delivery for mobile devices.', enabled: false, scope: 'Beta cohort', updatedAt: '2026-12-14T09:10:00Z' },
  { id: 'f_04', name: 'openai_provider', description: 'Route AI generation through OpenAI instead of Gemini.', enabled: false, scope: 'Internal', updatedAt: '2026-12-17T10:15:00Z' },
  { id: 'f_05', name: 'member_invites', description: 'Allow collection members to invite others when settings permit.', enabled: true, scope: 'All users', updatedAt: '2026-12-01T08:00:00Z' },
  { id: 'f_06', name: 'wrapped_v2', description: 'New 12-slide Wrapped renderer with animation presets.', enabled: true, scope: 'Premium', updatedAt: '2026-12-10T14:22:00Z' },
  { id: 'f_07', name: 'studio_video_export', description: 'Server-side MP4 render pipeline for cinematic reels.', enabled: false, scope: 'Premium+', updatedAt: '2026-12-08T16:45:00Z' },
  { id: 'f_08', name: 'account_data_export', description: 'Full-account ZIP export from the storage settings page.', enabled: false, scope: 'All users', updatedAt: '2026-12-05T12:30:00Z' },
];

export const roleMatrix = [
  { capability: 'View users and collections', OWNER: true, ADMIN: true, SUPPORT: true, USER: false },
  { capability: 'Suspend or reinstate users', OWNER: true, ADMIN: true, SUPPORT: false, USER: false },
  { capability: 'Read private memories', OWNER: true, ADMIN: true, SUPPORT: false, USER: false },
  { capability: 'Resolve moderation reports', OWNER: true, ADMIN: true, SUPPORT: true, USER: false },
  { capability: 'Publish Studio templates', OWNER: true, ADMIN: true, SUPPORT: false, USER: false },
  { capability: 'Modify billing plans', OWNER: true, ADMIN: false, SUPPORT: false, USER: false },
  { capability: 'View audit log', OWNER: true, ADMIN: true, SUPPORT: false, USER: false },
  { capability: 'Toggle feature flags', OWNER: true, ADMIN: true, SUPPORT: false, USER: false },
];

export const providers = [
  { id: 'p_01', name: 'Google Gemini', model: 'gemini-3.5-flash', status: 'ACTIVE', key: '•••• 4f21', p95: 3.8, errorRate: 0.7, tokens: 18_240_000, cost: 142.8, note: 'Default provider for import, story, Wrapped.' },
  { id: 'p_02', name: 'OpenAI', model: 'gpt-4o-mini', status: 'NOT_IMPLEMENTED', key: 'not set', p95: 0, errorRate: 0, tokens: 0, cost: 0, note: 'Every generate method throws NOT_IMPLEMENTED.' },
  { id: 'p_03', name: 'Anthropic', model: 'claude-3-5-haiku', status: 'NOT_IMPLEMENTED', key: 'not set', p95: 0, errorRate: 0, tokens: 0, cost: 0, note: 'Every generate method throws NOT_IMPLEMENTED.' },
];

export const promptVersions = [
  { id: 'pv_01', family: 'memory', version: 'memory-v1', model: 'gemini-3.5-flash', calls: 12_840, passRate: 98.2, avgTokens: 1420, updatedAt: '2026-11-02T10:00:00Z' },
  { id: 'pv_02', family: 'analysis', version: 'analysis-v1', model: 'gemini-3.5-flash', calls: 8_210, passRate: 97.4, avgTokens: 990, updatedAt: '2026-11-02T10:00:00Z' },
  { id: 'pv_03', family: 'story', version: 'story-v1', model: 'gemini-3.5-flash', calls: 3_410, passRate: 94.1, avgTokens: 2860, updatedAt: '2026-12-01T14:30:00Z' },
  { id: 'pv_04', family: 'wrapped', version: 'wrapped-v1', model: 'gemini-3.5-flash', calls: 1_920, passRate: 96.8, avgTokens: 1740, updatedAt: '2026-12-08T09:15:00Z' },
];

export const candidateBuckets = [
  { label: '0.9 – 1.0', count: 1240 },
  { label: '0.8 – 0.9', count: 2180 },
  { label: '0.7 – 0.8', count: 1620 },
  { label: '0.6 – 0.7', count: 860 },
  { label: '0.5 – 0.6', count: 410 },
  { label: '< 0.5', count: 190 },
];

export const engagement = {
  memoriesPerCollection: 168,
  aiShare: 64,
  manualShare: 36,
  avgReviewTimeMin: 4.2,
  keepRate: 61.8,
  shareRate: 22.4,
};

export function getUser(id: string): User | undefined {
  return users.find((user) => user.id === id);
}

export function getCollection(id: string): Collection | undefined {
  return collections.find((collection) => collection.id === id);
}

export function getImport(id: string): ImportRow | undefined {
  return imports.find((row) => row.id === id);
}
