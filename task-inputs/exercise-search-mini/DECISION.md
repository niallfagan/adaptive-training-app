# Exercise Search Mini Project — Codex Decision Source

**Owner-approved working source:** `Exercise_Search_Mini_Project_v0.2.docx`  
**Runnable visual reference:** `mockup.html` (derived unchanged from `exercise-search-mini-mockup-v0.3.html`)  
**Codex authority:** This Markdown file is the functional product-decision authority for implementation. The HTML is a visual and interaction reference only.

## 1. Approved outcome

Add a tightly scoped Google Images learn-more affordance that lets an athlete quickly open visual examples of an exercise or recognizable warm-up/cool-down movement without storing, curating, licensing, or maintaining exercise images inside Strength AI.

The feature applies only to the **current Workout/Today experience**:

- current primary workout exercise cards; and
- the current top-level, non-checkable warm-up and cool-down text boxes.

It does **not** apply to History or historical workout views.

## 2. Authority and mockup boundary

Use the following authority order for this task:

1. Current owner qualifications in the Codex prompt and this decision source.
2. Current repository authorities and existing application behavior.
3. This `DECISION.md` for approved functional, interaction, accessibility, scope, and acceptance requirements.
4. `mockup.html` only for the demonstrated search-arrow placement, visual restraint, and inline warm-up/cool-down link treatment.

Do not imitate or import the mockup's broader surrounding UI. In particular, do not treat its app header, navigation, labels, page composition, card layout, future-state elements, or other non-search details as a redesign instruction. Preserve the current repository implementation outside the approved search affordance.

## 3. Scope

- Add a learn-more/search affordance beside exercise names in current Workout/Today exercise cards.
- Render lightweight inline Google Images search links for recognizable movement names inside the current warm-up and cool-down text boxes.
- Open a Google Images URL through the device/platform default external-browser behavior.
- Do not embed Google Images results inside the app.
- Do not add exercise-image storage, image uploads, image moderation, licensing workflows, thumbnails, cached image records, or backend writes.
- Do not add this feature to History.
- Do not redesign the surrounding Workout/Today UI.

## 4. Product rules

- The feature is informational only. It must not change workout state, set state, readiness, logging, or coaching context.
- For main exercise cards, canonical identity remains `exerciseId + exerciseName`.
- Main exercise-card search text is derived from the canonical displayed `exerciseName`, not from `exerciseId`, a user alias, or Strength AI GPT free text.
- For warm-up and cool-down text, search text is derived from the visible linked phrase plus the suffix rule in Section 7.
- The affordance must be visually distinct from completion circles.
- Do not put the external-search arrow inside a circle, square, box, button outline, or other container.
- Use only the simple up-right arrow glyph **↗** (`U+2197`). Do not use a square-with-arrow icon, pop-out box icon, circled arrow, or alternate external-link symbol.

## 5. Exercise-card behavior

- Render the exercise name as normal text inside each applicable current compact or expanded Workout/Today exercise card.
- Place the simple up-right arrow **↗** exactly two character spaces to the right of the exercise name/title. As the starting CSS translation, use approximately `0.5em` of left margin and keep the arrow inline with the title baseline.
- The arrow sits near the title text, not at the far right of the card. The far-right area remains reserved for the completion circle or other existing card controls.
- Only the arrow opens Google Images.
- Tapping or clicking elsewhere in the title or card preserves the card's current repository-defined behavior. This project does not introduce accordion behavior or any other new card interaction.
- No confirmation step is required.
- Search must not mark anything complete, record any set, change RPE, or trigger any backend write.

## 6. Warm-up and cool-down behavior

- `warmupPlan` and `cooldownPlan` remain top-level, non-checkable text boxes.
- Do not split warm-up or cool-down movements into exercise rows.
- When plan text contains recognizable movement names, those names may be rendered as lightweight inline search links.
- Inline links should use a subtle underline or a trailing simple up-right arrow **↗** indicator.
- Do not use orange for these links. Orange remains reserved for stronger workout accents such as load emphasis and active states.
- Obvious machine or modality references such as “elliptical” do not need search links unless the source text explicitly treats them as a movement worth looking up.
- When movement parsing is uncertain, prefer fewer links rather than over-linking every phrase.

## 7. Search-query classification

Construct a Google Images query by appending a short clarifying suffix to the displayed exercise or movement phrase. The suffix is intended to return demonstrations rather than unrelated results.

| Context | Suffix | Rule | Example query |
| --- | --- | --- | --- |
| Main exercise card | `exercise` | Always use for canonical workout exercises. | `Kettlebell Swing exercise` |
| Warm-up/cool-down stretch | `stretch` | Use when the phrase is clearly a stretch or the plan text identifies it as a stretch. | `child’s pose stretch`; `couch stretch stretch` |
| Warm-up/cool-down movement drill | `movement` | Use when the phrase is clearly a mobility or movement drill and “movement” is more accurate than “exercise” or “stretch”. | `gentle hip mobility movement` |
| Unclear warm-up/cool-down phrase | `exercise` | Default fallback when the category is uncertain. | `90/90 Breathing exercise` |

Duplicate wording such as `couch stretch stretch` is acceptable, but it may be cleaned up conservatively: when the phrase already ends in `stretch`, do not append a second `stretch`; the query may be `couch stretch`.

For breathing drills, default to `exercise` unless the implementation has a clear structured label indicating that `movement` is the preferred category.

## 8. Search URL contract

Point directly to Google Images, not a normal Google web search:

```text
https://www.google.com/search?tbm=isch&q=<url-encoded-query>
```

URL-encode the complete query after adding the suffix.

Examples:

- `Kettlebell Swing exercise` → `https://www.google.com/search?tbm=isch&q=Kettlebell%20Swing%20exercise`
- `90/90 Breathing exercise` → `https://www.google.com/search?tbm=isch&q=90%2F90%20Breathing%20exercise`
- `gentle hip mobility movement` → `https://www.google.com/search?tbm=isch&q=gentle%20hip%20mobility%20movement`
- `child’s pose stretch` → `https://www.google.com/search?tbm=isch&q=child%E2%80%99s%20pose%20stretch`

Use the device/platform default external-browser behavior. Do not specify Chrome, Safari, or another browser. When implemented as a web anchor, use safe external-navigation conventions such as `target="_blank"` with `rel="noopener noreferrer"`. When the PWA uses a platform navigation helper instead, it must still open the same Google Images URL externally and safely.

## 9. Accessibility

- The exercise-card arrow target must have a screen-reader label such as `Search Google Images for Kettlebell Swing exercise`.
- Inline warm-up/cool-down links must be keyboard accessible.
- The visible arrow may be small, but its tappable target must have practical touch padding.
- The arrow or link must not rely on color alone to convey its function.
- The arrow must have sufficient normal-state contrast and remain visible on a phone screen.

## 10. Visual direction

- Keep the feature visually small and calm. It is a learn-more affordance, not a primary workout control.
- Do not use a circular, boxed, or square container around the arrow; contained shapes could be confused with completion or action controls.
- Use the same simple up-right arrow **↗** treatment for exercise-card arrows and warm-up/cool-down inline links, with context-appropriate sizing.
- Avoid orange for warm-up/cool-down text links; use a dark gray or blue-gray underline or subtle external-link glyph.
- Preserve the current exercise-card hierarchy. The mockup illustrates the intended restraint but does not replace the current repository UI.

## 11. Data and backend boundaries

- No new backend write is required for search actions.
- No Firestore schema change is required when current exercise cards already expose `exerciseName` and `exerciseId` to the frontend.
- No catalog change is required for main exercise-card search.
- Warm-up/cool-down inline links may use simple frontend movement-name detection, explicit markup already available from plan text, or another repository-appropriate conservative implementation.
- A conservative frontend allowlist or simple markup-derived approach is acceptable when it avoids over-linking.
- Do not introduce a new optional structured warm-up/cool-down movement-label data contract merely to complete this mini project. Such a structure belongs to a separately approved later phase if needed.

## 12. Acceptance criteria

The work is accepted when repository-informed validation demonstrates all of the following in the current Workout/Today experience:

- Applicable main exercise cards show a simple, non-contained up-right arrow **↗** exactly two character spaces to the right of the exercise title.
- Clicking or tapping the arrow opens Google Images using the canonical displayed `exerciseName + "exercise"` query.
- Clicking or tapping other parts of the card or title preserves current UI behavior and does not trigger search.
- Warm-up and cool-down boxes can show lightweight inline search links for recognizable movements.
- Warm-up/cool-down links use the suffix rule: `stretch`, `movement`, or `exercise` fallback.
- Search opens through the platform/default external-browser behavior and does not specify a browser brand.
- The feature does not create, upload, cache, or display exercise images inside Strength AI.
- The feature does not write workout data or alter completion or logging state.
- The visual treatment does not conflict with completion circles or other workout controls.
- The feature is absent from History and historical workout views.
- No unrelated mockup UI or broader future-state redesign appears in the implementation diff.
- Relevant automated checks pass, and the final implementation is directly inspected in the production-isolated local browser environment at an appropriate phone-sized viewport after the final correction.

## 13. Reference disposition

- `DECISION.md`: **Migration or decision source.** Codex must implement and reconcile its requirements into the current application and any necessary current repository documentation. Do not copy this temporary source wholesale into the implementation branch unless an existing durable authority genuinely requires an adapted requirement update.
- `mockup.html`: **Reference only.** Codex should open, operate, and/or render it to understand the approved feature-specific visual and interaction intent. Do not copy it into the implementation branch.

Neither temporary input is an intended durable repository artifact.
