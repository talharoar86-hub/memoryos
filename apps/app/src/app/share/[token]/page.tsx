import { PublicShareScreen } from '@/components/share/PublicShareScreen';

export default function PublicSharePage({ params }: { params: { token: string } }) {
  return <PublicShareScreen token={params.token} />;
}
