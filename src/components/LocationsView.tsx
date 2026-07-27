import TrainingLocationsSettings from './TrainingLocationsSettings';

export default function LocationsView() {
  return (
    <div className="space-y-6">
      <div className="border-b border-zinc-200 pb-4 dark:border-zinc-800">
        <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">
          Locations
        </h1>
        <p className="mt-1 text-sm text-zinc-500 dark:text-zinc-400">
          Manage where you train and the equipment available at each location.
        </p>
      </div>

      <TrainingLocationsSettings />
    </div>
  );
}
