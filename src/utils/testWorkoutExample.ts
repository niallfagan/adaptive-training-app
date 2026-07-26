export function createTestWorkoutExamplePayload(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const workoutDate = `${year}-${month}-${day}`;

  return JSON.stringify({
    importRequestId: `test_loader_${workoutDate.replaceAll('-', '')}_${now.getTime()}`,
    workoutName: 'TEST — EMOM Execution',
    workoutDate,
    workoutType: 'Strength',
    coachSummary: 'Test the workout execution flow and remove this workout immediately afterward.',
    warmupPlan: 'Complete a brief progressive warm-up.',
    cooldownPlan: 'Finish with easy breathing and mobility.',
    readinessId: null,
    source: 'Imported',
    blocks: [{
      blockType: 'Straight', blockOrder: 1, blockLabel: 'A',
      exercises: [{
        exerciseId: 'EX0001', exerciseName: 'Barbell Back Squat', exerciseOrderInBlock: 1,
        targetSets: 3, targetReps: '5', targetDurationSec: 0,
        targetLoadValue: 45, targetLoadUnit: 'lb', targetLoadType: 'Total Load',
        targetRPE: 6, recommendedRestSec: 90,
        displayedTechniqueCue: 'Brace before each rep.',
        sessionCoaching: 'Keep every repetition controlled.'
      }]
    }]
  }, null, 2);
}
