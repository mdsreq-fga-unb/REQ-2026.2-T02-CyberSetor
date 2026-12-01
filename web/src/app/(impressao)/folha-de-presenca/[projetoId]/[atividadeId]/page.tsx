import type { Metadata } from 'next';
import { AttendanceSheetView } from '@/sections/atividades/views/attendance-sheet-view';

export const metadata: Metadata = { title: 'Folha de presença | CyberSetor' };

export default async function AttendanceSheetPage({
  params,
}: {
  params: Promise<{ projetoId: string; atividadeId: string }>;
}) {
  const { projetoId, atividadeId } = await params;
  return <AttendanceSheetView projectId={projetoId} activityId={atividadeId} />;
}
