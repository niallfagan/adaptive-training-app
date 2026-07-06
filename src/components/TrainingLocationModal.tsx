import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import {
  COMMON_KETTLEBELL_WEIGHTS_KG,
  LOCATION_EDITOR_EQUIPMENT,
  LOCATION_VIEW_CATEGORIES
} from '../data/equipmentCatalog';
import { TrainingLocation, TrainingLocationLoadCapabilities } from '../types';
import {
  createEmptyLoadCapabilities,
  TrainingLocationInput,
  validateTrainingLocationInput,
  sanitizeEquipmentIds
} from '../services/trainingLocations';

interface TrainingLocationModalProps {
  isOpen: boolean;
  location: TrainingLocation | null;
  existingLocations: TrainingLocation[];
  isSaving: boolean;
  onClose: () => void;
  onSave: (input: TrainingLocationInput) => Promise<void>;
}

function cloneCapabilities(
  capabilities?: TrainingLocationLoadCapabilities
): TrainingLocationLoadCapabilities {
  if (!capabilities) return createEmptyLoadCapabilities();
  return {
    dumbbells: { ...capabilities.dumbbells },
    kettlebells: { weightsKg: [...capabilities.kettlebells.weightsKg] },
    weightPlates: { ...capabilities.weightPlates }
  };
}

function numericValue(value: string): number | null {
  if (value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export default function TrainingLocationModal({
  isOpen,
  location,
  existingLocations,
  isSaving,
  onClose,
  onSave
}: TrainingLocationModalProps) {
  const [name, setName] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [equipmentIds, setEquipmentIds] = useState<string[]>([]);
  const [loadCapabilities, setLoadCapabilities] = useState<TrainingLocationLoadCapabilities>(
    createEmptyLoadCapabilities()
  );
  const [notes, setNotes] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName(location?.name ?? '');
    setIsActive(location?.isActive ?? true);
    setEquipmentIds(sanitizeEquipmentIds(location?.equipmentIds ?? []));
    setLoadCapabilities(cloneCapabilities(location?.loadCapabilities));
    setNotes(location?.notes ?? '');
    setSubmitError(null);
  }, [isOpen, location]);

  const input = useMemo<TrainingLocationInput>(() => ({
    name,
    isActive,
    equipmentIds,
    loadCapabilities,
    notes
  }), [name, isActive, equipmentIds, loadCapabilities, notes]);

  const validationErrors = validateTrainingLocationInput(
    input,
    existingLocations,
    location?.locationId
  );

  const toggleEquipment = (equipmentId: string) => {
    setEquipmentIds((current) => {
      const next = current.includes(equipmentId)
        ? current.filter((id) => id !== equipmentId)
        : [...current, equipmentId];

      if (equipmentId === 'dumbbells' && current.includes(equipmentId)) {
        setLoadCapabilities((caps) => ({
          ...caps,
          dumbbells: { minLb: null, maxLb: null, incrementLb: null }
        }));
      }
      if (equipmentId === 'kettlebells' && current.includes(equipmentId)) {
        setLoadCapabilities((caps) => ({
          ...caps,
          kettlebells: { weightsKg: [] }
        }));
      }
      if (equipmentId === 'weight_plates' && current.includes(equipmentId)) {
        setLoadCapabilities((caps) => ({
          ...caps,
          weightPlates: { maxTotalLoadLb: null }
        }));
      }

      return next;
    });
  };

  const toggleKettlebellWeight = (weight: number) => {
    setLoadCapabilities((caps) => {
      const current = caps.kettlebells.weightsKg;
      const weightsKg = current.includes(weight)
        ? current.filter((item) => item !== weight)
        : [...current, weight].sort((a, b) => a - b);
      return { ...caps, kettlebells: { weightsKg } };
    });
  };

  const handleSubmit = async () => {
    setSubmitError(null);
    if (validationErrors.length > 0) {
      setSubmitError(validationErrors[0]);
      return;
    }

    try {
      await onSave(input);
    } catch (error: any) {
      setSubmitError(error?.message || 'Unable to save this training location.');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-3xl max-h-[92vh] overflow-y-auto rounded-2xl border border-zinc-200 bg-white shadow-2xl dark:border-zinc-800 dark:bg-zinc-900">
        <div className="sticky top-0 z-10 flex items-start justify-between border-b border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <div>
            <h2 className="text-xl font-bold text-zinc-950 dark:text-zinc-50">
              {location ? 'Edit Training Location' : 'Add Training Location'}
            </h2>
            <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
              Select only equipment that is reliably available at this location.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="rounded-lg p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label="Close"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-6 p-5">
          <div className="grid gap-4 md:grid-cols-[1fr_auto]">
            <label className="space-y-1.5">
              <span className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">Location name</span>
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                maxLength={80}
                placeholder="Home"
                className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-950 outline-none focus:border-violet-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
              />
            </label>

            <label className="flex items-center gap-2 self-end rounded-xl border border-zinc-200 px-4 py-2.5 dark:border-zinc-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(event) => setIsActive(event.target.checked)}
                className="h-4 w-4"
              />
              <span className="text-sm font-medium text-zinc-800 dark:text-zinc-200">Active</span>
            </label>
          </div>

          <div className="space-y-5">
            {LOCATION_VIEW_CATEGORIES.map((category) => {
              const items = LOCATION_EDITOR_EQUIPMENT.filter((item) => item.locationViewCategory === category);
              if (items.length === 0) return null;
              return (
              <section key={category} className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  {category}
                </h3>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((item) => (
                    <label
                      key={item.id}
                      className="flex items-center gap-2 rounded-xl border border-zinc-200 px-3 py-2.5 text-sm text-zinc-800 dark:border-zinc-700 dark:text-zinc-200"
                    >
                      <input
                        type="checkbox"
                        checked={equipmentIds.includes(item.id)}
                        onChange={() => toggleEquipment(item.id)}
                        className="h-4 w-4"
                      />
                      <span>{item.label}</span>
                    </label>
                  ))}
                </div>
              </section>
              );
            })}
          </div>

          {equipmentIds.includes('dumbbells') && (
            <section className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-950/50">
              <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">Dumbbell capacity</h3>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {[
                  ['Minimum (lb)', 'minLb'],
                  ['Maximum (lb)', 'maxLb'],
                  ['Increment (lb)', 'incrementLb']
                ].map(([label, key]) => (
                  <label key={key} className="space-y-1.5">
                    <span className="text-xs font-medium text-zinc-600 dark:text-zinc-400">{label}</span>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={loadCapabilities.dumbbells[key as keyof typeof loadCapabilities.dumbbells] ?? ''}
                      onChange={(event) => setLoadCapabilities((caps) => ({
                        ...caps,
                        dumbbells: {
                          ...caps.dumbbells,
                          [key]: numericValue(event.target.value)
                        }
                      }))}
                      className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                    />
                  </label>
                ))}
              </div>
            </section>
          )}

          {equipmentIds.includes('kettlebells') && (
            <section className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-950/50">
              <h3 className="font-semibold text-zinc-900 dark:text-zinc-100">Available kettlebell pairs</h3>
              <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">Select each available pair by weight.</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {COMMON_KETTLEBELL_WEIGHTS_KG.map((weight) => {
                  const selected = loadCapabilities.kettlebells.weightsKg.includes(weight);
                  return (
                    <button
                      key={weight}
                      type="button"
                      onClick={() => toggleKettlebellWeight(weight)}
                      className={`rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                        selected
                          ? 'border-violet-500 bg-violet-100 text-violet-800 dark:bg-violet-950/60 dark:text-violet-200'
                          : 'border-zinc-300 bg-white text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
                      }`}
                    >
                      {weight} kg
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {equipmentIds.includes('weight_plates') && (
            <section className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-700 dark:bg-zinc-950/50">
              <label className="block max-w-xs space-y-1.5">
                <span className="font-semibold text-zinc-900 dark:text-zinc-100">Maximum usable total barbell load</span>
                <span className="block text-xs text-zinc-500 dark:text-zinc-400">Include the bar in the total.</span>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    step="5"
                    value={loadCapabilities.weightPlates.maxTotalLoadLb ?? ''}
                    onChange={(event) => setLoadCapabilities((caps) => ({
                      ...caps,
                      weightPlates: { maxTotalLoadLb: numericValue(event.target.value) }
                    }))}
                    className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-900"
                  />
                  <span className="text-sm text-zinc-600 dark:text-zinc-400">lb</span>
                </div>
              </label>
            </section>
          )}

          <label className="block space-y-1.5">
            <span className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">Notes</span>
            <textarea
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              maxLength={2048}
              rows={3}
              placeholder="Optional location details"
              className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2.5 text-sm text-zinc-950 outline-none focus:border-violet-500 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-50"
            />
          </label>

          {(submitError || validationErrors.length > 0) && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
              {submitError ?? validationErrors[0]}
            </div>
          )}
        </div>

        <div className="sticky bottom-0 flex justify-end gap-3 border-t border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="rounded-xl border border-zinc-300 px-4 py-2 text-sm font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            disabled={isSaving || validationErrors.length > 0}
            className="rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {isSaving ? 'Saving…' : 'Save Location'}
          </button>
        </div>
      </div>
    </div>
  );
}
