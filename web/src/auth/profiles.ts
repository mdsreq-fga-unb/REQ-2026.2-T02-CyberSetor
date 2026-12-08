import {
  Building2Icon,
  EyeIcon,
  FileTextIcon,
  HouseIcon,
  ShapesIcon,
  UserRoundSearchIcon,
  UsersIcon,
  type LucideIcon,
} from 'lucide-react';
import { paths } from '@/routes/paths';
import type { Perfil } from './types';

const LABELS: Record<Perfil, string> = {
  PRESIDENCIA_GESTAO: 'Presidência e Gestão de Projetos',
  NUCLEO_PEDAGOGICO: 'Núcleo Pedagógico e Educadores',
  ADMINISTRATIVO_FINANCEIRO: 'Administrativo-Financeiro',
  CONCEDENTE_AUDITORIA: 'Órgão Concedente e Auditoria',
  ADMINISTRACAO_SISTEMA: 'Administração do sistema',
  CAPTACAO: 'Captação',
};

// Perfis de fora da equipe operacional do Instituto: a conta não tem setor (matriz 8.5.1).
export const PROFILES_WITHOUT_SECTOR: readonly Perfil[] = [
  'ADMINISTRACAO_SISTEMA',
  'CONCEDENTE_AUDITORIA',
];

// Leem e baixam os relatórios emitidos, como na API (INSTRUMENT_READERS).
export const REPORT_READERS: readonly Perfil[] = [
  'PRESIDENCIA_GESTAO',
  'NUCLEO_PEDAGOGICO',
  'ADMINISTRATIVO_FINANCEIRO',
];

// Consultam a chamada, os indicadores do projeto e as perguntas da inscrição, como na API.
export const ATTENDANCE_READERS: readonly Perfil[] = REPORT_READERS;

export const SITUATION_EDITORS: readonly Perfil[] = [
  'PRESIDENCIA_GESTAO',
  'ADMINISTRACAO_SISTEMA',
  'CAPTACAO',
];

// Cadastram projeto, como na API (POST /instruments).
export const INSTRUMENT_CREATORS: readonly Perfil[] = ['PRESIDENCIA_GESTAO', 'CAPTACAO'];

// Editam o cadastro do projeto, como na API (PATCH /instruments/:id).
export const INSTRUMENT_EDITORS: readonly Perfil[] = ['PRESIDENCIA_GESTAO'];

// A captação vê a lista, a ficha e a situação dos projetos, sem metas, atividades nem arquivos.
export const INSTRUMENT_CARD_ONLY: readonly Perfil[] = ['CAPTACAO'];

export function hasSector(perfil: string): boolean {
  return !PROFILES_WITHOUT_SECTOR.includes(perfil as Perfil);
}

export interface NavItem {
  href: string;
  label: string;
  icon?: LucideIcon;
  profiles?: Perfil[];
  group?: string;
}

export const REGISTRY_GROUP = 'Cadastros';

export const NAVIGATION: NavItem[] = [
  { href: paths.dashboard.root, label: 'Início', icon: HouseIcon },
  {
    href: paths.dashboard.instruments,
    label: 'Projetos',
    icon: FileTextIcon,
    profiles: ['PRESIDENCIA_GESTAO', 'NUCLEO_PEDAGOGICO', 'ADMINISTRATIVO_FINANCEIRO', 'CAPTACAO'],
  },
  {
    href: paths.dashboard.participants,
    label: 'Participantes',
    icon: UserRoundSearchIcon,
    profiles: ['NUCLEO_PEDAGOGICO'],
  },
  {
    href: paths.dashboard.modalities,
    label: 'Modalidades',
    icon: ShapesIcon,
    group: REGISTRY_GROUP,
    profiles: ['PRESIDENCIA_GESTAO', 'NUCLEO_PEDAGOGICO', 'ADMINISTRATIVO_FINANCEIRO'],
  },
  {
    href: paths.dashboard.sectors,
    label: 'Equipes',
    icon: Building2Icon,
    group: REGISTRY_GROUP,
    profiles: [
      'PRESIDENCIA_GESTAO',
      'NUCLEO_PEDAGOGICO',
      'ADMINISTRATIVO_FINANCEIRO',
      'ADMINISTRACAO_SISTEMA',
    ],
  },
  {
    href: paths.dashboard.visibility,
    label: 'O que cada perfil vê',
    icon: EyeIcon,
    group: REGISTRY_GROUP,
    profiles: ['PRESIDENCIA_GESTAO', 'NUCLEO_PEDAGOGICO', 'ADMINISTRATIVO_FINANCEIRO'],
  },
  {
    href: paths.dashboard.accounts,
    label: 'Contas',
    icon: UsersIcon,
    profiles: ['ADMINISTRACAO_SISTEMA'],
  },
];

export const PROFILES = Object.keys(LABELS) as Perfil[];

export function profileLabel(perfil: Perfil): string {
  return LABELS[perfil];
}

export function navigationFor(perfil: Perfil, items: NavItem[] = NAVIGATION): NavItem[] {
  return items.filter((item) => !item.profiles || item.profiles.includes(perfil));
}

export function isActiveItem(pathname: string, href: string): boolean {
  return pathname === href || (href !== paths.dashboard.root && pathname.startsWith(`${href}/`));
}
