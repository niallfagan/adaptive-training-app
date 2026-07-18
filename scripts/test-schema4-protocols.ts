import { validateWorkoutImportPayloadCore, type CanonicalExercise } from '../shared/workoutImportValidation';

const catalogue: CanonicalExercise[] = [
  { exerciseId: 'EX0001', exerciseName: 'Barbell Bench Press' },
  { exerciseId: 'EX0002', exerciseName: 'Cable Row' },
  { exerciseId: 'EX0147', exerciseName: '90/90 Hold' }
];

const unit = { unitId: 'u1', order: 1, exerciseRef: 'EX0147', prescription: 'Hold position' };
const baseExercise = {
  exerciseId: 'EX0147', exerciseName: '90/90 Hold', exerciseOrderInBlock: 1, targetSets: 1,
  targetReps: '45 sec', targetDurationSec: 45, targetLoadValue: null, targetLoadUnit: null,
  targetLoadType: null, targetRPE: 5, recommendedRestSec: 30, coachingCues: 'Breathe and maintain position.'
};
const base = (protocol: any, blockType = 'Straight', exercises: any[] = [{ ...baseExercise }]) => ({
  importRequestId: `schema4_${protocol?.type ?? 'ordinary'}_${Math.random().toString(36).slice(2)}`,
  workoutName: 'Schema 4 Protocol Test', workoutDate: '2026-07-18', workoutType: 'Strength',
  coachSummary: 'Test', warmupPlan: 'Warm up', cooldownPlan: 'Cool down', source: 'Custom GPT',
  blocks: [{ blockType, blockOrder: 1, blockLabel: 'A', protocol, exercises }]
});

const validProtocols = [
  { type: 'RepeatingInterval', intervalCount: 8, intervalDurationSec: 60, units: [unit] },
  { type: 'WorkRecovery', rounds: 8, workDurationSec: 20, recoveryDurationSec: 10, units: [unit], segments: [{ segmentId: 's1', order: 1, segmentType: 'Work', durationSec: 20, unitRefs: ['u1'] }] },
  { type: 'AMRAP', durationSec: 600, units: [unit] },
  { type: 'ForTime', target: 'Complete all work', timeCapSec: 900, units: [unit] },
  { type: 'FixedRounds', rounds: 5, units: [unit] },
  { type: 'Ladder', rounds: 5, progression: '1-2-3-4-5 reps', units: [unit] },
  { type: 'Chipper', units: [unit] }
];

for (const protocol of validProtocols) {
  const result = validateWorkoutImportPayloadCore(base(protocol), catalogue);
  if (!result.valid) throw new Error(`${protocol.type} should validate: ${JSON.stringify(result.errors)}`);
}

const cluster = validateWorkoutImportPayloadCore(base(null, 'Straight', [{ ...baseExercise, setMethod: { type: 'Cluster', clusters: 3, repsPerCluster: 2, intraClusterRestSec: 20 } }]), catalogue);
if (!cluster.valid) throw new Error(`Cluster should validate: ${JSON.stringify(cluster.errors)}`);

const restPause = validateWorkoutImportPayloadCore(base(null, 'Straight', [{ ...baseExercise, setMethod: { type: 'RestPause', activationReps: '10', miniSets: 3, restPauseRestSec: 20 } }]), catalogue);
if (!restPause.valid) throw new Error(`RestPause should validate: ${JSON.stringify(restPause.errors)}`);

const complex = validateWorkoutImportPayloadCore(base({ type: 'FixedRounds', rounds: 3, units: [unit] }, 'Complex'), catalogue);
if (!complex.valid) throw new Error(`Complex FixedRounds should validate: ${JSON.stringify(complex.errors)}`);

const supersetBad = validateWorkoutImportPayloadCore(base(null, 'Superset', [{ ...baseExercise }]), catalogue);
if (supersetBad.valid) throw new Error('Superset with one exercise should fail.');

const removedCue = validateWorkoutImportPayloadCore(base(null, 'Straight', [{ ...baseExercise, displayedTechniqueCue: 'old' }]), catalogue);
if (removedCue.valid) throw new Error('Removed coaching fields should be rejected.');

const userNotes = validateWorkoutImportPayloadCore(base(null, 'Straight', [{ ...baseExercise, exerciseNotes: 'GPT should not write this' }]), catalogue);
if (userNotes.valid) throw new Error('GPT-supplied exerciseNotes should be rejected.');

const nestedClock = validateWorkoutImportPayloadCore(base({ type: 'AMRAP', durationSec: 300, units: [unit] }, 'Straight', [{ ...baseExercise, protocol: { type: 'ForTime', target: 'finish', units: [unit] } }]), catalogue);
if (nestedClock.valid) throw new Error('Nested clock-owning protocols should be rejected.');

console.log('ALL SCHEMA 4 PROTOCOL VALIDATION TESTS PASSED.');
