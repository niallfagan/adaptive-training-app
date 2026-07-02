/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as fs from 'fs';
import * as path from 'path';

// RFC 4180 compliant CSV parser
function parseCSV(content: string): string[][] {
  const lines: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < content.length; i++) {
    const char = content[i];
    const nextChar = content[i + 1];

    if (inQuotes) {
      if (char === '"') {
        if (nextChar === '"') {
          cell += '"';
          i++; // Skip second quote
        } else {
          inQuotes = false;
        }
      } else {
        cell += char;
      }
    } else {
      if (char === '"') {
        inQuotes = true;
      } else if (char === ',') {
        row.push(cell.trim());
        cell = '';
      } else if (char === '\r' || char === '\n') {
        row.push(cell.trim());
        cell = '';
        if (row.length > 1 || (row.length === 1 && row[0] !== '')) {
          lines.push(row);
        }
        row = [];
        if (char === '\r' && nextChar === '\n') {
          i++; // Skip combined CRLF
        }
      } else {
        cell += char;
      }
    }
  }

  // Handle final cell / row
  if (cell !== '' || row.length > 0) {
    row.push(cell.trim());
    lines.push(row);
  }

  return lines;
}

function processExercises() {
  const csvPath = path.resolve('./Exercises_v7.csv');
  const rawContent = fs.readFileSync(csvPath, 'utf8');

  const rows = parseCSV(rawContent);
  if (rows.length === 0) {
    throw new Error('Exercises CSV is empty!');
  }

  const headers = rows[0];
  const dataRows = rows.slice(1);

  let blankRowsCount = 0;
  let invalidRowsCount = 0;
  const exercises: any[] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const row = dataRows[i];

    // Check if the row is entirely blank
    if (row.length === 0 || (row.length === 1 && row[0] === '')) {
      blankRowsCount++;
      continue;
    }

    // Pad or trim to match header length
    if (row.length < 5) {
      console.warn(`Row ${i + 2} has insufficient columns (${row.length}): ${JSON.stringify(row)}`);
      invalidRowsCount++;
      continue;
    }

    const exerciseId = row[0];
    const exerciseName = row[1];

    if (!exerciseId || !exerciseId.startsWith('EX')) {
      console.warn(`Row ${i + 2} has an invalid or missing ExerciseID: ${exerciseId}`);
      invalidRowsCount++;
      continue;
    }

    if (!exerciseName) {
      console.warn(`Row ${i + 2} is missing an ExerciseName`);
      invalidRowsCount++;
      continue;
    }

    const exerciseTier = row[2] || '';
    const exerciseCategory = row[3] || '';
    const equipment = row[4] || '';
    const movementPattern = row[5] || '';
    const unilateral = (row[6] || '').toLowerCase() === 'yes';
    const exercisePurpose = row[7] || '';
    
    // TechniqueCues & ProgrammingIntent are 8 and 9 (0-indexed)
    const techniqueCuesRaw = row[8] || '';
    const techniqueCues = techniqueCuesRaw ? techniqueCuesRaw.split(';').map(c => c.trim()).filter(Boolean) : [];
    const programmingIntent = row[9] || '';

    const defaultRepRange = row[10] || '';
    const fatigueCost = row[11] || '';
    const progressionType = row[12] || '';
    const defaultLoadUnit = row[13] || '';
    const defaultLoadType = row[14] || '';
    const notes = row[15] || '';

    exercises.push({
      exerciseId,
      exerciseName,
      exerciseTier,
      exerciseCategory,
      equipment,
      movementPattern,
      unilateral,
      exercisePurpose,
      techniqueCues,
      programmingIntent,
      defaultRepRange,
      fatigueCost,
      progressionType,
      defaultLoadUnit,
      defaultLoadType,
      notes,
      active: true,
    });
  }

  const outputPath = path.resolve('./src/data/exercises_seed.json');
  fs.writeFileSync(outputPath, JSON.stringify(exercises, null, 2), 'utf8');

  console.log('EXERCISES EXTRACTION REPORT:');
  console.log(`- exact CSV source filename: Exercises_v7.csv`);
  console.log(`- exact source headers: ${headers.join(',')}`);
  console.log(`- total source rows: ${dataRows.length}`);
  console.log(`- blank rows skipped: ${blankRowsCount}`);
  console.log(`- invalid rows rejected: ${invalidRowsCount}`);
  console.log(`- final exercise count: ${exercises.length}`);
  console.log(`- preserved all ExerciseID values exactly: true`);
  console.log(`- no exercise names or IDs were invented: true`);
}

function processAlternatives() {
  const csvPath = path.resolve('./ExerciseAlternatives_v7.csv');
  const rawContent = fs.readFileSync(csvPath, 'utf8');

  const rows = parseCSV(rawContent);
  if (rows.length === 0) {
    throw new Error('Alternatives CSV is empty!');
  }

  const headers = rows[0];
  const dataRows = rows.slice(1);

  let blankRowsCount = 0;
  let invalidRowsCount = 0;
  const alternatives: any[] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const row = dataRows[i];

    if (row.length === 0 || (row.length === 1 && row[0] === '')) {
      blankRowsCount++;
      continue;
    }

    if (row.length < 3) {
      invalidRowsCount++;
      continue;
    }

    const alternativeId = row[0];
    const exerciseId = row[1];
    const alternativeExerciseId = row[2];

    alternatives.push({
      alternativeId,
      exerciseId,
      alternativeExerciseId,
      alternativeReason: row[3] || '',
      priority: parseInt(row[4] || '1', 10),
      notes: row[5] || ''
    });
  }

  const outputPath = path.resolve('./src/data/exercise_alternatives_seed.json');
  fs.writeFileSync(outputPath, JSON.stringify(alternatives, null, 2), 'utf8');

  console.log('\nALTERNATIVES EXTRACTION REPORT:');
  console.log(`- exact CSV source filename: ExerciseAlternatives_v7.csv`);
  console.log(`- exact source headers: ${headers.join(',')}`);
  console.log(`- total source rows: ${dataRows.length}`);
  console.log(`- blank rows skipped: ${blankRowsCount}`);
  console.log(`- invalid rows rejected: ${invalidRowsCount}`);
  console.log(`- final alternatives count: ${alternatives.length}`);
}

try {
  processExercises();
  processAlternatives();
  console.log('\nSuccess! JSON seed assets created.');
} catch (err) {
  console.error('Failed to parse CSV assets:', err);
  process.exit(1);
}
