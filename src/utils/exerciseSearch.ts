export type ExerciseSearchSuffix = 'exercise' | 'movement' | 'stretch';

export interface SearchablePlanSegment {
  text: string;
  suffix?: ExerciseSearchSuffix;
}

interface SearchPhraseDefinition {
  aliases: string[];
  suffix: ExerciseSearchSuffix;
}

const GOOGLE_IMAGES_SEARCH_BASE = 'https://www.google.com/search?tbm=isch&q=';

const MOVEMENTS = ([
  {aliases: ["world's greatest stretch", 'world’s greatest stretch'], suffix: 'stretch'},
  {aliases: ['gentle hip mobility'], suffix: 'movement'},
  {aliases: ['90/90 breathing'], suffix: 'exercise'},
  {aliases: ['band pull-aparts'], suffix: 'exercise'},
  {aliases: ['band external rotations'], suffix: 'exercise'},
  {aliases: ['scapular push-ups'], suffix: 'exercise'},
  {aliases: ['thoracic rotation', 'thoracic rotations'], suffix: 'stretch'},
  {aliases: ['hip flexor stretch'], suffix: 'stretch'},
  {aliases: ['hamstring stretch'], suffix: 'stretch'},
  {aliases: ['shoulder stretch'], suffix: 'stretch'},
  {aliases: ['couch stretch'], suffix: 'stretch'},
  {aliases: ["child's pose", 'child’s pose'], suffix: 'stretch'},
  {aliases: ['ankle mobility'], suffix: 'movement'},
  {aliases: ['hip mobility'], suffix: 'movement'},
  {aliases: ['calf stretch'], suffix: 'stretch'},
  {aliases: ['quad stretch'], suffix: 'stretch'},
  {aliases: ['cat-cow'], suffix: 'movement'},
] satisfies SearchPhraseDefinition[]).sort(
  (a, b) => Math.max(...b.aliases.map(alias => alias.length)) - Math.max(...a.aliases.map(alias => alias.length)),
);

function hasPhraseBoundary(text: string, start: number, length: number): boolean {
  const before = start > 0 ? text[start - 1] : '';
  const after = start + length < text.length ? text[start + length] : '';
  return !/[\p{L}\p{N}]/u.test(before) && !/[\p{L}\p{N}]/u.test(after);
}

export function buildExerciseSearchQuery(phrase: string, suffix: ExerciseSearchSuffix): string {
  const trimmedPhrase = phrase.trim();
  if (suffix === 'stretch' && trimmedPhrase.toLocaleLowerCase().endsWith('stretch')) {
    return trimmedPhrase;
  }
  return `${trimmedPhrase} ${suffix}`;
}

export function buildGoogleImagesUrl(phrase: string, suffix: ExerciseSearchSuffix): string {
  return `${GOOGLE_IMAGES_SEARCH_BASE}${encodeURIComponent(buildExerciseSearchQuery(phrase, suffix))}`;
}

function workoutExerciseDefinitions(exerciseNames: readonly string[]): SearchPhraseDefinition[] {
  const seen = new Set<string>();
  return exerciseNames.flatMap((exerciseName) => {
    const trimmedName = exerciseName.trim();
    const normalizedName = trimmedName.toLocaleLowerCase();
    if (!trimmedName || seen.has(normalizedName)) return [];
    seen.add(normalizedName);
    return [{aliases: [trimmedName], suffix: 'exercise' as const}];
  });
}

export function splitSearchablePlanText(
  plan: string,
  workoutExerciseNames: readonly string[] = [],
): SearchablePlanSegment[] {
  const lowerPlan = plan.toLocaleLowerCase();
  const matches: Array<{start: number; end: number; suffix: ExerciseSearchSuffix}> = [];
  const definitions = [...workoutExerciseDefinitions(workoutExerciseNames), ...MOVEMENTS].sort(
    (a, b) => Math.max(...b.aliases.map(alias => alias.length)) - Math.max(...a.aliases.map(alias => alias.length)),
  );

  for (const definition of definitions) {
    for (const alias of definition.aliases) {
      const lowerAlias = alias.toLocaleLowerCase();
      let searchFrom = 0;
      while (searchFrom < lowerPlan.length) {
        const start = lowerPlan.indexOf(lowerAlias, searchFrom);
        if (start === -1) break;
        const end = start + alias.length;
        const overlaps = matches.some(match => start < match.end && end > match.start);
        if (!overlaps && hasPhraseBoundary(plan, start, alias.length)) {
          matches.push({start, end, suffix: definition.suffix});
        }
        searchFrom = end;
      }
    }
  }

  matches.sort((a, b) => a.start - b.start);
  if (matches.length === 0) return [{text: plan}];

  const segments: SearchablePlanSegment[] = [];
  let cursor = 0;
  for (const match of matches) {
    if (match.start > cursor) segments.push({text: plan.slice(cursor, match.start)});
    segments.push({text: plan.slice(match.start, match.end), suffix: match.suffix});
    cursor = match.end;
  }
  if (cursor < plan.length) segments.push({text: plan.slice(cursor)});
  return segments;
}
