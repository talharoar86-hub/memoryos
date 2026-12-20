import { NextRequest, NextResponse } from 'next/server';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/$/, '');

function storageKeyFromSegments(segments: string[]): string {
  return segments
    .map((segment) => {
      try {
        return decodeURIComponent(segment);
      } catch {
        return segment;
      }
    })
    .join('/');
}

function contentTypeForKey(key: string): string {
  const ext = key.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    default:
      return 'image/jpeg';
  }
}

export const dynamic = 'force-dynamic';

export async function GET(
  request: NextRequest,
  { params }: { params: { key: string[] } }
) {
  const key = storageKeyFromSegments(params.key || []);
  if (!key || key.includes('..')) {
    return new NextResponse(null, { status: 400 });
  }

  const width = request.nextUrl.searchParams.get('w');
  const targetUrl = new URL(`${API_URL}/api/collection-cover/${encodeURIComponent(key)}`);
  if (width) targetUrl.searchParams.set('w', width);
  const target = targetUrl.toString();
  try {
    const res = await fetch(target, { cache: 'no-store' });
    if (!res.ok) {
      return new NextResponse(null, { status: res.status === 404 ? 404 : res.status });
    }
    const buf = await res.arrayBuffer();
    const contentType = res.headers.get('content-type') || contentTypeForKey(key);
    return new NextResponse(buf, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch {
    return new NextResponse(null, { status: 502 });
  }
}
