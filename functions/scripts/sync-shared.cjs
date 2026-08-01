const fs = require('fs');
const path = require('path');

const functionsDir = path.resolve(__dirname, '..');
const repositoryDir = path.resolve(functionsDir, '..');
const sourceDir = path.join(repositoryDir, 'shared');
const destinationDir = path.join(functionsDir, 'src', 'shared');

const files = [
  'protocols.ts',
  'schema4Workout.ts',
  'workoutImportCore.ts',
  'workoutImportValidation.ts'
];

fs.mkdirSync(destinationDir, { recursive: true });

for (const file of files) {
  const source = path.join(sourceDir, file);
  const destination = path.join(destinationDir, file);

  if (!fs.existsSync(source)) {
    throw new Error(`Missing authoritative shared source: ${source}`);
  }

  fs.copyFileSync(source, destination);
  console.log(`Synced ${path.relative(repositoryDir, source)} -> ${path.relative(repositoryDir, destination)}`);
}
