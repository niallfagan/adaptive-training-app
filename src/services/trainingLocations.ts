import {
  collection,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  writeBatch
} from 'firebase/firestore';
import { db } from '../firebase';
import { EQUIPMENT_IDS } from '../data/equipmentCatalog';
import {
  TrainingLocation,
  TrainingLocationLoadCapabilities,
  TrainingSettings
} from '../types';

const TRAINING_SETTINGS_DOCUMENT_ID = 'training';
const LOCATION_NAME_MAX_LENGTH = 80;
const LOCATION_NOTES_MAX_LENGTH = 2048;

const RETIRED_IMPLICIT_EQUIPMENT_IDS = new Set([
  'bodyweight', 'floor', 'floor_space', 'wall', 'carry_space', 'ankle_strap'
]);

export function sanitizeEquipmentIds(equipmentIds: readonly string[]): string[] {
  return [...new Set(equipmentIds.filter((id) => EQUIPMENT_IDS.has(id) && !RETIRED_IMPLICIT_EQUIPMENT_IDS.has(id)))].sort();
}

export interface TrainingLocationInput {
  name: string;
  isActive: boolean;
  equipmentIds: string[];
  loadCapabilities: TrainingLocationLoadCapabilities;
  notes: string;
}

export interface TrainingLocationsSnapshot {
  locations: TrainingLocation[];
  settings: TrainingSettings | null;
}

export function createEmptyLoadCapabilities(): TrainingLocationLoadCapabilities {
  return {
    dumbbells: { minLb: null, maxLb: null, incrementLb: null },
    kettlebells: { weightsKg: [] },
    weightPlates: { maxTotalLoadLb: null }
  };
}

export function normalizeLocationName(name: string): string {
  return name.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-US');
}

function finitePositive(value: number | null): boolean {
  return value !== null && Number.isFinite(value) && value > 0;
}

export function validateTrainingLocationInput(
  input: TrainingLocationInput,
  existingLocations: TrainingLocation[],
  editingLocationId?: string
): string[] {
  const errors: string[] = [];
  const trimmedName = input.name.trim().replace(/\s+/g, ' ');
  const normalizedName = normalizeLocationName(trimmedName);

  if (!trimmedName) errors.push('Location name is required.');
  if (trimmedName.length > LOCATION_NAME_MAX_LENGTH) {
    errors.push(`Location name must be ${LOCATION_NAME_MAX_LENGTH} characters or fewer.`);
  }
  if (
    existingLocations.some(
      (location) =>
        location.locationId !== editingLocationId &&
        location.normalizedName === normalizedName
    )
  ) {
    errors.push('Another training location already uses this name.');
  }

  if (input.notes.length > LOCATION_NOTES_MAX_LENGTH) {
    errors.push(`Notes must be ${LOCATION_NOTES_MAX_LENGTH} characters or fewer.`);
  }

  const sanitizedEquipmentIds = sanitizeEquipmentIds(input.equipmentIds);
  const uniqueIds = new Set(sanitizedEquipmentIds);
  if (uniqueIds.size !== sanitizedEquipmentIds.length) {
    errors.push('Equipment selections contain duplicates.');
  }
  for (const equipmentId of sanitizeEquipmentIds(input.equipmentIds)) {
    if (!EQUIPMENT_IDS.has(equipmentId)) {
      errors.push(`Unknown equipment ID: ${equipmentId}`);
    }
  }

  const hasDumbbells = uniqueIds.has('dumbbells');
  const { minLb, maxLb, incrementLb } = input.loadCapabilities.dumbbells;
  if (hasDumbbells) {
    if (!finitePositive(minLb) || !finitePositive(maxLb) || !finitePositive(incrementLb)) {
      errors.push('Dumbbells require a positive minimum, maximum, and increment.');
    } else if ((minLb as number) > (maxLb as number)) {
      errors.push('Dumbbell minimum cannot exceed the maximum.');
    }
  } else if (minLb !== null || maxLb !== null || incrementLb !== null) {
    errors.push('Clear dumbbell capacity values when dumbbells are not selected.');
  }

  const hasKettlebells = uniqueIds.has('kettlebells');
  const kettlebellWeights = input.loadCapabilities.kettlebells.weightsKg;
  if (hasKettlebells) {
    if (kettlebellWeights.length === 0) {
      errors.push('Select at least one available kettlebell weight.');
    }
    if (
      kettlebellWeights.some((weight) => !Number.isFinite(weight) || weight <= 0) ||
      new Set(kettlebellWeights).size !== kettlebellWeights.length
    ) {
      errors.push('Kettlebell weights must be unique positive numbers.');
    }
  } else if (kettlebellWeights.length > 0) {
    errors.push('Clear kettlebell weights when kettlebells are not selected.');
  }

  const hasWeightPlates = uniqueIds.has('weight_plates');
  const maxTotalLoadLb = input.loadCapabilities.weightPlates.maxTotalLoadLb;
  if (hasWeightPlates) {
    if (!finitePositive(maxTotalLoadLb)) {
      errors.push('Weight plates require a positive maximum total load.');
    }
  } else if (maxTotalLoadLb !== null) {
    errors.push('Clear plate capacity when weight plates are not selected.');
  }

  return errors;
}

export async function getTrainingLocationsSnapshot(
  uid: string
): Promise<TrainingLocationsSnapshot> {
  const locationsRef = collection(db, 'users', uid, 'trainingLocations');
  const settingsRef = doc(db, 'users', uid, 'settings', TRAINING_SETTINGS_DOCUMENT_ID);

  const [locationsSnap, settingsSnap] = await Promise.all([
    getDocs(locationsRef),
    getDoc(settingsRef)
  ]);

  const locations = locationsSnap.docs
    .map((locationDoc) => {
      const location = locationDoc.data() as TrainingLocation;
      return { ...location, equipmentIds: sanitizeEquipmentIds(location.equipmentIds ?? []) };
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  const settings = settingsSnap.exists()
    ? (settingsSnap.data() as TrainingSettings)
    : null;

  return { locations, settings };
}

function settingsPayload(defaultTrainingLocationId: string | null) {
  return {
    defaultTrainingLocationId,
    schemaVersion: '1.2',
    updatedAt: serverTimestamp()
  };
}

function locationPayload(locationId: string, input: TrainingLocationInput) {
  const name = input.name.trim().replace(/\s+/g, ' ');
  return {
    locationId,
    name,
    normalizedName: normalizeLocationName(name),
    isActive: input.isActive,
    equipmentIds: sanitizeEquipmentIds(input.equipmentIds),
    loadCapabilities: {
      dumbbells: { ...input.loadCapabilities.dumbbells },
      kettlebells: {
        weightsKg: [...input.loadCapabilities.kettlebells.weightsKg].sort((a, b) => a - b)
      },
      weightPlates: { ...input.loadCapabilities.weightPlates }
    },
    notes: input.notes.trim(),
    schemaVersion: '1.2'
  };
}

export async function createTrainingLocation(
  uid: string,
  input: TrainingLocationInput,
  snapshot: TrainingLocationsSnapshot
): Promise<string> {
  const errors = validateTrainingLocationInput(input, snapshot.locations);
  if (errors.length > 0) throw new Error(errors.join(' '));

  const locationRef = doc(collection(db, 'users', uid, 'trainingLocations'));
  const settingsRef = doc(db, 'users', uid, 'settings', TRAINING_SETTINGS_DOCUMENT_ID);
  const activeLocations = snapshot.locations.filter((location) => location.isActive);
  const shouldBecomeDefault = input.isActive && (
    activeLocations.length === 0 ||
    !snapshot.settings?.defaultTrainingLocationId
  );

  const batch = writeBatch(db);
  batch.set(locationRef, {
    ...locationPayload(locationRef.id, input),
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });

  if (shouldBecomeDefault || !snapshot.settings) {
    batch.set(
      settingsRef,
      settingsPayload(shouldBecomeDefault ? locationRef.id : null)
    );
  }

  await batch.commit();
  return locationRef.id;
}

export async function updateTrainingLocation(
  uid: string,
  locationId: string,
  input: TrainingLocationInput,
  snapshot: TrainingLocationsSnapshot
): Promise<void> {
  const existing = snapshot.locations.find((location) => location.locationId === locationId);
  if (!existing) throw new Error('Training location no longer exists.');

  const errors = validateTrainingLocationInput(input, snapshot.locations, locationId);
  if (errors.length > 0) throw new Error(errors.join(' '));

  const settingsRef = doc(db, 'users', uid, 'settings', TRAINING_SETTINGS_DOCUMENT_ID);
  const locationRef = doc(db, 'users', uid, 'trainingLocations', locationId);
  const currentDefaultId = snapshot.settings?.defaultTrainingLocationId ?? null;

  let nextDefaultId = currentDefaultId;
  if (!input.isActive && currentDefaultId === locationId) {
    const nextActive = snapshot.locations
      .filter((location) => location.locationId !== locationId && location.isActive)
      .sort((a, b) => a.name.localeCompare(b.name))[0];
    nextDefaultId = nextActive?.locationId ?? null;
  } else if (input.isActive && currentDefaultId === null) {
    nextDefaultId = locationId;
  }

  const batch = writeBatch(db);
  batch.update(locationRef, {
    ...locationPayload(locationId, input),
    createdAt: existing.createdAt,
    updatedAt: serverTimestamp()
  });

  if (nextDefaultId !== currentDefaultId || !snapshot.settings) {
    batch.set(settingsRef, settingsPayload(nextDefaultId));
  }

  await batch.commit();
}

export async function setDefaultTrainingLocation(
  uid: string,
  locationId: string,
  snapshot: TrainingLocationsSnapshot
): Promise<void> {
  const location = snapshot.locations.find((item) => item.locationId === locationId);
  if (!location) throw new Error('Training location no longer exists.');
  if (!location.isActive) throw new Error('An inactive location cannot be the default.');

  const settingsRef = doc(db, 'users', uid, 'settings', TRAINING_SETTINGS_DOCUMENT_ID);
  const batch = writeBatch(db);
  batch.set(settingsRef, settingsPayload(locationId));
  await batch.commit();
}
