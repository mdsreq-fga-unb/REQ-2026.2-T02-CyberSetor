import type { Metadata } from 'next';
import { ActivityAttendanceView } from '@/sections/atividades/views/activity-attendance-view';

export const metadata: Metadata = { title: 'Chamada da atividade | CyberSetor' };

export default async function ActivityAttendancePage({
  params,
}: {
  params: Promise<{ id: string; projetoId: string; atividadeId: string }>;
}) {
  const { id, projetoId, atividadeId } = await params;
  return (
    <ActivityAttendanceView instrumentId={id} projectId={projetoId} activityId={atividadeId} />
  );
}
