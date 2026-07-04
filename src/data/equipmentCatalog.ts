export type EquipmentCategory =
  | 'Essentials & Space'
  | 'Barbells & Benches'
  | 'Free Weights'
  | 'Cables & Bodyweight Stations'
  | 'Accessories'
  | 'Cycling & Cardio';

export interface EquipmentDefinition {
  id: string;
  label: string;
  category: EquipmentCategory;
  description?: string;
}

export const EQUIPMENT_CATALOG: readonly EquipmentDefinition[] = [
  { id: 'bodyweight', label: 'Bodyweight', category: 'Essentials & Space' },
  { id: 'floor_space', label: 'Floor space', category: 'Essentials & Space' },
  { id: 'wall', label: 'Wall', category: 'Essentials & Space' },
  { id: 'outdoor_space', label: 'Outdoor training space', category: 'Essentials & Space' },

  { id: 'barbell', label: 'Olympic barbell', category: 'Barbells & Benches' },
  { id: 'weight_plates', label: 'Weight plates', category: 'Barbells & Benches' },
  { id: 'rack', label: 'Squat / power rack', category: 'Barbells & Benches' },
  { id: 'bench_flat', label: 'Flat bench', category: 'Barbells & Benches' },
  { id: 'bench_adjustable', label: 'Adjustable bench', category: 'Barbells & Benches' },
  { id: 'landmine_attachment', label: 'Landmine attachment', category: 'Barbells & Benches' },

  { id: 'dumbbells', label: 'Dumbbells', category: 'Free Weights' },
  { id: 'kettlebells', label: 'Kettlebells', category: 'Free Weights' },

  { id: 'cable_station', label: 'Cable station', category: 'Cables & Bodyweight Stations' },
  { id: 'pullup_bar', label: 'Pull-up bar', category: 'Cables & Bodyweight Stations' },
  { id: 'dip_bars', label: 'Dip bars', category: 'Cables & Bodyweight Stations' },
  { id: 'rings', label: 'Rings', category: 'Cables & Bodyweight Stations' },
  { id: 'resistance_bands', label: 'Resistance bands', category: 'Cables & Bodyweight Stations' },
  { id: 'suspension_strap', label: 'Suspension strap', category: 'Cables & Bodyweight Stations' },

  { id: 'box', label: 'Box', category: 'Accessories' },
  { id: 'step', label: 'Step / platform', category: 'Accessories' },
  { id: 'ab_wheel', label: 'Ab wheel', category: 'Accessories' },
  { id: 'foam_roller', label: 'Foam roller', category: 'Accessories' },

  { id: 'stationary_bike', label: 'Stationary bike', category: 'Cycling & Cardio' },
  { id: 'cycling_trainer', label: 'Cycling trainer', category: 'Cycling & Cardio' },
  { id: 'treadmill', label: 'Treadmill', category: 'Cycling & Cardio' }
] as const;

export const EQUIPMENT_IDS = new Set(EQUIPMENT_CATALOG.map((item) => item.id));

export const EQUIPMENT_BY_ID = new Map(
  EQUIPMENT_CATALOG.map((item) => [item.id, item] as const)
);

export const EQUIPMENT_CATEGORIES: readonly EquipmentCategory[] = [
  'Essentials & Space',
  'Barbells & Benches',
  'Free Weights',
  'Cables & Bodyweight Stations',
  'Accessories',
  'Cycling & Cardio'
] as const;

export const COMMON_KETTLEBELL_WEIGHTS_KG = [4, 6, 8, 10, 12, 16, 20, 24, 28, 32, 36, 40] as const;
