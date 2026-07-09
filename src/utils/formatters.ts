export interface LoadFormatInput {
  value?: number | null;
  unit?: string | null;
  type?: string | null;
}

function hasPositiveLoad(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

function normalize(value: string | null | undefined): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function formatLoad(input: LoadFormatInput): string {
  const value = input.value;
  const unit = normalize(input.unit);
  const type = normalize(input.type);
  const normalizedType = type.toLowerCase();

  if (hasPositiveLoad(value)) {
    const base = unit ? `${value} ${unit}` : `${value}`;

    if (normalizedType === 'per hand') {
      return unit ? `${value} ${unit}/hand` : `${value}/hand`;
    }

    return base;
  }

  if (type && normalizedType !== 'time') {
    return type;
  }

  return '';
}

export function formatRestDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m} min${s > 0 ? ` ${s} sec` : ''}` : `${s} sec`;
}

export function formatRestBetweenSets(sec: number): string {
  return `Rest between sets: ${formatRestDuration(sec)}`;
}

export function formatTransitionBetweenExercises(sec: number): string {
  return sec === 0
    ? 'Move directly between exercises'
    : `Transition between exercises: ${formatRestDuration(sec)}`;
}

export function formatRestBetweenRounds(sec: number): string {
  return `Rest between rounds: ${formatRestDuration(sec)}`;
}

export function formatRestAfterExercise(sec: number, context: 'straight' | 'block'): string {
  return context === 'straight'
    ? `After final set: rest ${formatRestDuration(sec)} before the next exercise`
    : `After final round: rest ${formatRestDuration(sec)} before the next block`;
}
