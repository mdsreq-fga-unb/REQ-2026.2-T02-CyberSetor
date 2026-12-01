import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { authorizedRequest } from '@/auth/session';
import type { Attendance, SaveAttendanceInput } from '@/types/chamada';

export function attendanceKey(activityId: string) {
  return ['atividades', activityId, 'chamada'] as const;
}

function attendancePath(activityId: string) {
  return `/activities/${encodeURIComponent(activityId)}/attendance`;
}

export function useAttendance(activityId: string, enabled = true) {
  return useQuery({
    queryKey: attendanceKey(activityId),
    queryFn: () => authorizedRequest<Attendance>(attendancePath(activityId)),
    enabled: Boolean(activityId && enabled),
  });
}

export function useSaveAttendance(activityId: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: SaveAttendanceInput) =>
      authorizedRequest<Attendance>(attendancePath(activityId), { method: 'PUT', body: data }),
    onSuccess: (attendance) => {
      queryClient.setQueryData(attendanceKey(activityId), attendance);
      return queryClient.invalidateQueries({ queryKey: ['projetos'] });
    },
  });
}
