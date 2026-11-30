import type { Metadata } from 'next';
import { SectorsView } from '@/sections/setores/views/sectors-view';

export const metadata: Metadata = { title: 'Equipes | CyberSetor' };

export default function SectorsPage() {
  return <SectorsView />;
}
