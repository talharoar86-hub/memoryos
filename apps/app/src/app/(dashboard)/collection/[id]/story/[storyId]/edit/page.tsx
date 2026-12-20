'use client';

import { useParams } from 'next/navigation';
import { StoryEditor } from '@/components/story/StoryEditor';

export default function StoryEditorPage() {
  const params = useParams();
  return <StoryEditor collectionId={params.id as string} storyId={params.storyId as string} />;
}
