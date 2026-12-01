export const paths = {
  auth: {
    signIn: '/entrar',
    changePassword: '/trocar-senha',
  },
  dashboard: {
    root: '/',
    accounts: '/contas',
    instruments: '/instrumentos',
    instrument: (id: string) => `/instrumentos/${encodeURIComponent(id)}`,
    project: (instrumentId: string, projectId: string) =>
      `/instrumentos/${encodeURIComponent(instrumentId)}/projetos/${encodeURIComponent(projectId)}`,
    activityRegistration: (instrumentId: string, projectId: string, activityId: string) =>
      `/instrumentos/${encodeURIComponent(instrumentId)}/projetos/${encodeURIComponent(projectId)}/atividades/${encodeURIComponent(activityId)}/inscricao`,
    activityAttendance: (instrumentId: string, projectId: string, activityId: string) =>
      `/instrumentos/${encodeURIComponent(instrumentId)}/projetos/${encodeURIComponent(projectId)}/atividades/${encodeURIComponent(activityId)}/chamada`,
    visibility: '/o-que-cada-perfil-ve',
    modalities: '/modalidades',
    participants: '/participantes',
    sectors: '/setores',
    attendanceSheet: (projectId: string, activityId: string) =>
      `/folha-de-presenca/${encodeURIComponent(projectId)}/${encodeURIComponent(activityId)}`,
  },
} as const;
