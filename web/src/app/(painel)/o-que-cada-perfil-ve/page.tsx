import type { Metadata } from 'next';
import { VisibilityView } from '@/sections/visibilidade/views/visibility-view';

export const metadata: Metadata = { title: 'O que cada perfil vê | CyberSetor' };

export default function VisibilityPage() {
  return <VisibilityView />;
}
