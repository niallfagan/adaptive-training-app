import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, MapPin, Pencil, Plus, RefreshCw } from 'lucide-react';
import { auth } from '../firebase';
import { EQUIPMENT_BY_ID } from '../data/equipmentCatalog';
import { TrainingLocation } from '../types';
import {
  createTrainingLocation,
  getTrainingLocationsSnapshot,
  setDefaultTrainingLocation,
  TrainingLocationInput,
  TrainingLocationsSnapshot,
  updateTrainingLocation
} from '../services/trainingLocations';
import TrainingLocationModal from './TrainingLocationModal';

function equipmentSummary(location: TrainingLocation): string {
  const labels = location.equipmentIds
    .map((id) => EQUIPMENT_BY_ID.get(id)?.label ?? id)
    .sort((a, b) => a.localeCompare(b));

  if (labels.length === 0) return 'No equipment selected';
  if (labels.length <= 4) return labels.join(', ');
  return `${labels.slice(0, 4).join(', ')} +${labels.length - 4} more`;
}

export default function TrainingLocationsSettings() {
  const [snapshot, setSnapshot] = useState<TrainingLocationsSnapshot>({
    locations: [],
    settings: null
  });
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState<TrainingLocation | null>(null);

  const uid = auth.currentUser?.uid;

  const load = useCallback(async () => {
    if (!uid) {
      setError('Sign in again to manage training locations.');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      setSnapshot(await getTrainingLocationsSnapshot(uid));
    } catch (loadError: any) {
      setError(loadError?.message || 'Unable to load training locations.');
    } finally {
      setIsLoading(false);
    }
  }, [uid]);

  useEffect(() => {
    void load();
  }, [load]);

  const defaultLocationId = snapshot.settings?.defaultTrainingLocationId ?? null;
  const activeCount = useMemo(
    () => snapshot.locations.filter((location) => location.isActive).length,
    [snapshot.locations]
  );

  const openAdd = () => {
    setEditingLocation(null);
    setError(null);
    setSuccess(null);
    setIsModalOpen(true);
  };

  const openEdit = (location: TrainingLocation) => {
    setEditingLocation(location);
    setError(null);
    setSuccess(null);
    setIsModalOpen(true);
  };

  const handleSave = async (input: TrainingLocationInput) => {
    if (!uid) throw new Error('Sign in again to save a training location.');
    setIsSaving(true);
    setError(null);
    setSuccess(null);
    try {
      if (editingLocation) {
        await updateTrainingLocation(uid, editingLocation.locationId, input, snapshot);
        setSuccess(`${input.name.trim()} updated.`);
      } else {
        await createTrainingLocation(uid, input, snapshot);
        setSuccess(`${input.name.trim()} created.`);
      }
      setIsModalOpen(false);
      setEditingLocation(null);
      await load();
    } finally {
      setIsSaving(false);
    }
  };

  const handleSetDefault = async (location: TrainingLocation) => {
    if (!uid || isSaving) return;
    setIsSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await setDefaultTrainingLocation(uid, location.locationId, snapshot);
      setSuccess(`${location.name} is now the default location.`);
      await load();
    } catch (saveError: any) {
      setError(saveError?.message || 'Unable to change the default location.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleToggleActive = async (location: TrainingLocation) => {
    if (!uid || isSaving) return;
    setIsSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await updateTrainingLocation(
        uid,
        location.locationId,
        {
          name: location.name,
          isActive: !location.isActive,
          equipmentIds: location.equipmentIds,
          loadCapabilities: location.loadCapabilities,
          notes: location.notes
        },
        snapshot
      );
      setSuccess(`${location.name} ${location.isActive ? 'deactivated' : 'activated'}.`);
      await load();
    } catch (saveError: any) {
      setError(saveError?.message || 'Unable to change location status.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <MapPin className="h-5 w-5 text-violet-500" />
            <h3 className="text-sm font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              Training Locations
            </h3>
          </div>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            Define where you train and the equipment reliably available there.
          </p>
          {!isLoading && snapshot.locations.length > 0 && (
            <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-500">
              {activeCount} active of {snapshot.locations.length} total
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-sm font-semibold text-white hover:bg-violet-700"
        >
          <Plus className="h-4 w-4" />
          Add Location
        </button>
      </div>

      {error && (
        <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </div>
      )}
      {success && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-300">
          {success}
        </div>
      )}

      {isLoading ? (
        <div className="mt-5 flex items-center gap-2 text-sm text-zinc-500 dark:text-zinc-400">
          <RefreshCw className="h-4 w-4 animate-spin" />
          Loading training locations…
        </div>
      ) : snapshot.locations.length === 0 ? (
        <div className="mt-5 rounded-xl border border-dashed border-zinc-300 px-4 py-6 text-center dark:border-zinc-700">
          <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">No training locations yet</p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            Create the first active location and it will become the default automatically.
          </p>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          {snapshot.locations.map((location) => {
            const isDefault = defaultLocationId === location.locationId;
            return (
              <div
                key={location.locationId}
                className="rounded-xl border border-zinc-200 p-4 dark:border-zinc-800"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="font-semibold text-zinc-950 dark:text-zinc-50">{location.name}</h4>
                      {isDefault && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-700 dark:bg-violet-950/50 dark:text-violet-300">
                          <Check className="h-3 w-3" /> Default
                        </span>
                      )}
                      {!location.isActive && (
                        <span className="rounded-full bg-zinc-200 px-2 py-0.5 text-xs font-semibold text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">
                          Inactive
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-400">
                      {equipmentSummary(location)}
                    </p>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {location.isActive && !isDefault && (
                      <button
                        type="button"
                        disabled={isSaving}
                        onClick={() => void handleSetDefault(location)}
                        className="rounded-lg border border-violet-300 px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-50 disabled:opacity-50 dark:border-violet-800 dark:text-violet-300 dark:hover:bg-violet-950/40"
                      >
                        Make Default
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => openEdit(location)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      <Pencil className="h-3.5 w-3.5" /> Edit
                    </button>
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => void handleToggleActive(location)}
                      className="rounded-lg border border-zinc-300 px-3 py-1.5 text-xs font-semibold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                    >
                      {location.isActive ? 'Deactivate' : 'Activate'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <TrainingLocationModal
        isOpen={isModalOpen}
        location={editingLocation}
        existingLocations={snapshot.locations}
        isSaving={isSaving}
        onClose={() => {
          if (!isSaving) {
            setIsModalOpen(false);
            setEditingLocation(null);
          }
        }}
        onSave={handleSave}
      />
    </div>
  );
}
