/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from 'react';
import { collection, getDocs } from 'firebase/firestore';
import { db, auth } from '../firebase';
import { Exercise } from '../types';
import { EQUIPMENT_BY_ID } from '../data/equipmentCatalog';
import { Search, Info, Loader2, AlertCircle, RefreshCw, Layers, Dumbbell, Move } from 'lucide-react';

function formatEquipmentRequirements(equipmentIds: string[]): string {
  if (!equipmentIds || equipmentIds.length === 0) {
    return 'No hard equipment requirement';
  }

  return equipmentIds
    .map((equipmentId) => EQUIPMENT_BY_ID.get(equipmentId)?.label ?? equipmentId)
    .join(', ');
}

export default function ExercisesView() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  const loadExercises = async () => {
    setLoading(true);
    setError(null);
    try {
      if (!auth.currentUser) {
        setError('No active authenticated session found. Please sign in.');
        setLoading(false);
        return;
      }

      const colRef = collection(db, 'users', auth.currentUser.uid, 'exercises');
      const snap = await getDocs(colRef);
      const list: Exercise[] = [];
      
      snap.forEach((docSnap) => {
        const data = docSnap.data();
        // Client-side validation of Firestore records to handle malformed records cleanly
        if (!data.exerciseId || !data.exerciseName) {
          console.warn(`Malformed exercise document ignored (ID: ${docSnap.id})`, data);
          return; // skip malformed records
        }
        list.push(data as Exercise);
      });

      // Sort alphabetically by exercise name
      list.sort((a, b) => a.exerciseName.localeCompare(b.exerciseName));
      setExercises(list);
    } catch (err: any) {
      console.error('Failed to load exercises from Firestore: ', err);
      let msg = 'Failed to load exercises from Cloud Firestore.';
      if (err.message && err.message.includes('permission-denied')) {
        msg = 'Permission denied: Access blocked by security rules.';
      } else if (err.message && (err.message.includes('offline') || err.message.includes('network'))) {
        msg = 'Network failure: You appear to be offline or the connection failed.';
      } else if (err.message) {
        try {
          const parsed = JSON.parse(err.message);
          if (parsed.error && parsed.error.includes('permission-denied')) {
            msg = 'Permission denied: Access blocked by security rules.';
          } else {
            msg = parsed.error || msg;
          }
        } catch (_) {
          msg = err.message;
        }
      }
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadExercises();
  }, []);

  const filteredExercises = exercises.filter((ex) =>
    ex.exerciseName.toLowerCase().includes(searchQuery.toLowerCase()) ||
    ex.exerciseId.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-zinc-200 dark:border-zinc-800 pb-4 gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-zinc-900 dark:text-zinc-50">Exercise Library</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Browse and search the canonical Catalog v1.1 exercise library fetched live from Cloud Firestore.
          </p>
        </div>
        <button
          onClick={loadExercises}
          disabled={loading}
          className="flex items-center space-x-1.5 px-3.5 py-2 border border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-850 rounded-xl transition-colors text-sm font-medium self-start sm:self-auto"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh List</span>
        </button>
      </div>

      {/* Main Content Areas */}
      {loading ? (
        <div className="flex flex-col items-center justify-center p-12 text-center bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl min-h-[300px]">
          <Loader2 className="w-8 h-8 text-zinc-500 animate-spin mb-4" />
          <p className="text-sm text-zinc-500 dark:text-zinc-400 font-medium">
            Fetching exercise library from secure cloud data vaults...
          </p>
        </div>
      ) : error ? (
        <div className="flex flex-col items-center justify-center p-8 text-center bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-900/40 rounded-2xl min-h-[300px] space-y-4">
          <AlertCircle className="w-10 h-10 text-red-500" />
          <div>
            <h3 className="text-lg font-semibold text-red-900 dark:text-red-300">Firestore Access Issue</h3>
            <p className="text-sm text-red-700 dark:text-red-400 max-w-md mt-1 font-mono break-all text-xs">
              {error}
            </p>
          </div>
          <button
            onClick={loadExercises}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-sm font-medium transition-colors"
          >
            Retry Fetch
          </button>
        </div>
      ) : exercises.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-12 text-center bg-zinc-50 dark:bg-zinc-900/30 border border-dashed border-zinc-200 dark:border-zinc-800 rounded-2xl min-h-[300px] space-y-4">
          <Info className="w-10 h-10 text-zinc-400" />
          <div>
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">Empty Exercise Library</h3>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 max-w-md mt-1">
              No canonical exercise records were found in Firestore.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Stats Bar and Search */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 rounded-xl shadow-sm flex items-center justify-between col-span-1">
              <div>
                <span className="text-xs text-zinc-500 dark:text-zinc-400 font-semibold uppercase tracking-wider block">Total library count</span>
                <span className="text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-50">{exercises.length}</span>
              </div>
              <span className="bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 px-2.5 py-1 rounded-lg text-xs font-semibold">
                Live Firestore
              </span>
            </div>

            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-4 rounded-xl shadow-sm flex items-center justify-between col-span-1">
              <div>
                <span className="text-xs text-zinc-500 dark:text-zinc-400 font-semibold uppercase tracking-wider block">Filtered count</span>
                <span className="text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-50">{filteredExercises.length}</span>
              </div>
              <span className="bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 px-2.5 py-1 rounded-lg text-xs font-semibold">
                Search matches
              </span>
            </div>

            <div className="relative col-span-1 flex items-center">
              <span className="absolute left-3.5 text-zinc-400 dark:text-zinc-500">
                <Search className="w-4 h-4" />
              </span>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by exercise name or EXID..."
                className="w-full pl-10 pr-4 py-3 border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-50 rounded-xl shadow-sm focus:outline-none focus:ring-1 focus:ring-zinc-900 dark:focus:ring-zinc-100 text-sm"
              />
            </div>
          </div>

          {/* Table Container */}
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-50 dark:bg-zinc-850 border-b border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400 text-xs font-semibold uppercase tracking-wider">
                    <th className="px-5 py-3">ExerciseID</th>
                    <th className="px-5 py-3">Exercise Name</th>
                    <th className="px-5 py-3">Equipment</th>
                    <th className="px-5 py-3">Movement Pattern</th>
                    <th className="px-5 py-3">Category</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200 dark:divide-zinc-800/80 text-sm">
                  {filteredExercises.length > 0 ? (
                    filteredExercises.map((ex) => (
                      <tr 
                        key={ex.exerciseId}
                        className="hover:bg-zinc-50/50 dark:hover:bg-zinc-800/20 transition-colors"
                      >
                        <td className="px-5 py-4 font-mono font-bold text-xs text-zinc-500 dark:text-zinc-400">
                          {ex.exerciseId}
                        </td>
                        <td className="px-5 py-4 font-semibold text-zinc-900 dark:text-zinc-50">
                          {ex.exerciseName}
                        </td>
                        <td className="px-5 py-4">
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-800 dark:bg-blue-950/40 dark:text-blue-300 border border-blue-100 dark:border-blue-900/30">
                            <Dumbbell className="w-3 h-3 mr-1" />
                            {formatEquipmentRequirements(ex.requiredEquipmentIds)}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-100 dark:border-amber-900/30">
                            <Move className="w-3 h-3 mr-1" />
                            {ex.movementPattern || 'N/A'}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-50 text-purple-800 dark:bg-purple-950/40 dark:text-purple-300 border border-purple-100 dark:border-purple-900/30">
                            <Layers className="w-3 h-3 mr-1" />
                            {ex.exerciseCategory || 'N/A'}
                          </span>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={5} className="px-5 py-8 text-center text-zinc-500 dark:text-zinc-400">
                        No exercise library records found matching search query.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
