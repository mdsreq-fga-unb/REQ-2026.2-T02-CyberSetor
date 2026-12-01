import type { Metadata } from 'next';
import { ActivityRegistrationView } from '@/sections/atividades/views/activity-registration-view';

export const metadata: Metadata = { title: 'Inscrição da atividade | CyberSetor' };

export default async function ActivityRegistrationPage({
  params,
}: {
  params: Promise<{ id: string; projetoId: string; atividadeId: string }>;
}) {
  const { id, projetoId, atividadeId } = await params;
  return (
    <ActivityRegistrationView instrumentId={id} projectId={projetoId} activityId={atividadeId} />
  );
}
