import type { Metadata } from 'next';
import { InstrumentsView } from '@/sections/instrumentos/views/instruments-view';

export const metadata: Metadata = { title: 'Projetos | CyberSetor' };

export default function InstrumentsPage() {
  return <InstrumentsView />;
}
