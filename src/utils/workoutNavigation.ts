import { WorkoutStatus } from '../types';

export function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isActionableWorkoutStatus(status: WorkoutStatus | undefined): boolean {
  return status === WorkoutStatus.Planned || status === WorkoutStatus.InProgress;
}
