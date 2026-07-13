# Runtime and GPT consumption

**Status: Current ‚Äî Rgø7‚⁄$z{-ÆÈ‹j◊ùh: 32
          description: 'Optional short human-readable block label. Maximum 32 characters.
            Examples: ''Anchor Press'', ''Shoulder Superset'', ''Carry + Hang''.'
        restBetweenExercisesSec:
          type:
          - integer
          - 'null'
          minimum: 0
          description: Transition between exercises inside a Superset or Circuit.
            Must be null or zero for Straight blocks; do not copy from recommendedRestSec
            by default.
        restBetweenRoundsSec:
          type:
          - integer
          - 'null'
          minimum: 0
          description: Rest after one complete Superset or Circuit round. Must be
            null or zero for Straight blocks; do not copy from recommendedRestSec
            by default.
        exercises:
          type: array
          minItems: 1
          items:
            $ref: '#/components/schemas/WorkoutExercisePayload'
          description: Complete ordered exercises in this block; exerciseOrderInBlock
            must start at 1 and be sequential.
      additionalProperties: false
    WorkoutExercisePayload:
      type: object
      required:
      - exerciseId
      - exerciseName
      - exerciseOrderInBlock
      - targetSets
      - targetReps
      - targetDurationSec
      - targetLoadValue
      - targetLoadUnit
      - targetLoadType
      - targetRPE
      properties:
        exerciseId:
          type: string
          minLength: 1
          description: Exact active canonical exerciseId returned by the live bounded
            exercise library. Never invent or serialize an alias.
        exerciseName:
          type: string
          minLength: 1
          description: Exact active canonical exerciseName paired with exerciseId
            in the same live library record.
        exerciseOrderInBlock:
          type: integer
          minimum: 1
          description: Sequential within the block starting at 1
        targetSets:
          type: integer
          minimum: 1
          description: Required number of prescribed work sets or grouped rounds for
            this exercise; must be coherent with the block structure.
        targetReps:
          oneOf:
          - type: string
            minLength: 1
          - type: number
          description: Required human-readable prescription. Timed, distance, unilateral,
            or breath-based work must remain understandable to the athlete; timed
            work also requires targetDurationSec.
        targetDurationSec:
          type: integer
          minimum: 0
          description: Required machine-readable duration. Use 0 for non-timed work
            and the prescribed seconds for timed work.
        targetLoadValue:
          oneOf:
          - type: number
            minimum: 0
          - type: 'null'
          description: Required load value field. Use a numeric best estimate for
            externally loaded work. Use null only when external load genuinely does
            not apply.
        targetLoadUnit:
          oneOf:
          - type: string
            minLength: 1
          - type: 'null'
          description: Required load-unit field. Use a non-empty accurate unit when
            targetLoadValue is numeric; otherwise null.
        targetLoadType:
          oneOf:
          - type: string
            minLength: 1
          - type: 'null'
          description: Required load-semantics field. Use a non-empty accurate type
            when targetLoadValue is numeric; otherwise null. For paired dumbbell/kettlebell
            work prescribed per hand, use Per Hand and store the per-hand value, never
            inferred paired total.
        targetRPE:
          type: number
          minimum: 1
          maximum: 10
          description: Required target effort from 1 through 10. Must reflect the
            intended working-set effort for this exercise.
        recommendedRestSec:
          type:
          - integer
          - 'null'
          minimum: 0
          description: Rest between sets of a standalone exercise. Null/omit when
            not applicable, especially inside Superset/Circuit blocks unless separately
            intended.
        restAfterExerciseSec:
          type:
          - integer
          - 'null'
          minimum: 0
          description: 'Transition after the final set or completed block before the
            next exercise/block. In Superset or Circuit blocks, positive rest is allowed
            only on the final exercise in the block. Leave null/omitted when no distinct
            post-exercise/block transition is intended; do not suppress solely because
            the number equals another rest field.

            '
        displayedTechniqueCue:
          type:
          - string
          - 'null'
          description: Optional short evergreen technique cue suitable for display
            during the exercise; not the session-specific rationale.
        sessionCoaching:
          type:
          - string
          - 'null'
          description: Optional session-specific coaching for how to execute this
            exercise today. Does not replace workout-level warmupPlan, cooldownPlan,
            or coachSummary.
      additionalProperties: false
    WorkoutRevisionRequest:
      type: object
      required:
      - revisionRequestId
      - expectedPlanVersion
      - workout
      properties:
        revisionRequestId:
          type: string
          minLength: 1
          maxLength: 128
          pattern: ^[a-zA-Z0-9_-]+$
          description: Unique revision idempotency key. Reuse only for an identical
            retry; if any replacement-workout field changes, generate a new key.
        expectedPlanVersion:
          type: integer
          minimum: 1
          description: Exact current planVersion from refreshed live context. A stale
            value must be handled as PLAN_VERSION_CONFLICT, not guessed around.
        workout:
          $ref: '#/components/schemas/WorkoutImportPayload'
          description: Complete replacement workout payload. Revision replaces the
            entire Planned workout plan; omitted prior content is removed.
      additionalProperties: false
    WorkoutCreateSuccessResponse:
      type: object
      required:
      - success
      - status
      - schemaVersion
      - importRequestId
      - workoutId
      - payloadHash
      - workoutStatus
      - operations
      - createdAt
      properties:
        success:
          type: boolean
          const: true
        status:
          type: string
          enum:
          - created
          - already_created
        schemaVersion:
          type: string
          const: '1.0'
        importRequestId:
          type: string
        workoutId:
          type: string
        payloadHash:
          type: string
        workoutStatus:
          type: string
          const: Planned
        operations:
          $ref: '#/components/schemas/WorkoutCreateOperations'
        createdAt:
          type: string
          format: date-time
      additionalProperties: false
    WorkoutCreateOperations:
      type: object
      required:
      - workoutsCreated
      - exercisesCreated
      - setsCreated
      - receiptsCreated
      - total
      properties:
        workoutsCreated:
          type: integer
          minimum: 0
        exercisesCreated:
          type: integer
          minimum: 0
        setsCreated:
          type: integer
          minimum: 0
        receiptsCreated:
          type: integer
          minimum: 0
        total:
          type: integer
          minimum: 0
      additionalProperties: false
    WorkoutRevisionSuccessResponse:
      type: object
      required:
      - success
      - status
      - schemaVersion
      - revisionRequestId
      - workoutId
      - payloadHash
      - workoutStatus
      - previousPlanVersion
      - planVersion
      - operations
      - revisedAt
      properties:
        success:
          type: boolean
          const: true
        status:
          type: string
          enum:
          - revised
          - already_revised
        schemaVersion:
          type: string
          const: '1.0'
        revisionRequestId:
          type: string
        workoutId:
          type: string
        payloadHash:
          type: string
        workoutStatus:
          type: string
          const: Planned
        previousPlanVersion:
          type: integer
          minimum: 1
        planVersion:
          type: integer
          minimum: 1
        operations:
          $ref: '#/components/schemas/WorkoutRevisionOperations'
        revisedAt:
          type: string
          format: date-time
      additionalProperties: false
    WorkoutRevisionOperations:
      type: object
      required:
      - exercisesDeleted
      - setsDeleted
      - exercisesCreated
      - setsCreated
      - revisionReceiptsCreated
      - total
      properties:
        exercisesDeleted:
          type: integer
          minimum: 0
        setsDeleted:
          type: integer
          minimum: 0
        exercisesCreated:
          type: integer
          minimum: 0
        setsCreated:
          type: integer
          minimum: 0
        revisionReceiptsCreated:
          type: integer
          minimum: 0
        total:
          type: integer
          minimum: 0
      additionalProperties: false
    ApiErrorResponse:
      type: object
      required:
      - success
      - error
      properties:
        success:
          type: boolean
          const: false
        error:
          $ref: '#/components/schemas/ApiError'
      additionalProperties: false
    ApiError:
      type: object
      required:
      - code
      - message
      properties:
        code:
          type: string
          enum:
          - INVALID_REQUEST
          - INVALID_JSON
          - VALIDATION_ERROR
          - UNAUTHENTICATED
          - UNAUTHORIZED
          - METHOD_NOT_ALLOWED
          - WRITE_NOT_IMPLEMENTED
          - IDEMPOTENCY_CONFLICT
          - DUPLICATE_RISK
          - UNKNOWN_EXERCISE
          - CANONICAL_EXERCISE_MISMATCH
          - LOCATION_REQUIRED
          - LOCATION_INVALID
          - WORKOUT_NOT_FOUND
          - WORKOUT_NOT_PLANNED
          - PLAN_VERSION_CONFLICT
          - INTERNAL_ERROR
        message:
          type: string
        details:
          type: array
          items:
            $ref: '#/components/schemas/ApiErrorDetail'
      additionalProperties: false
    ApiErrorDetail:
      type: object
      required:
      - message
      properties:
        path:
          type: string
        message:
          type: string
        value: {}
        candidates:
          type: array
          items:
            type: string
      additionalProperties: false
    ExerciseLibraryStatusResponse:
      type: object
      required:
      - schemaVersion
      - generatedAt
      - metadata
      - validation
      - sampleExercises
      - dataState
      - trainingLocations
      properties:
        schemaVersion:
          type: string
          const: '1.2'
        generatedAt:
          type: string
          format: date-time
        metadata:
          type: object
          required:
          - catalogVersion
          - totalExercises
          - totalAlternatives
          - activeOnly
          properties:
            catalogVersion:
              oneOf:
              - type: string
                const: '1.2'
              - type: 'null'
            totalExercises:
              type: integer
              minimum: 0
            totalAlternatives:
              type: integer
              minimum: 0
            activeOnly:
              type: boolean
          additionalProperties: false
        validation:
          type: object
          required:
          - requiredEquipmentIdsStructured
          - legacyFieldsPresent
          properties:
            requiredEquipmentIdsStructured:
              type: boolean
            legacyFieldsPresent:
              type: boolean
          additionalProperties: false
        sampleExercises:
          type: array
          maxItems: 5
          items:
            type: object
            required:
            - exerciseId
            - exerciseName
            properties:
              exerciseId:
                type: string
              exerciseName:
                type: string
            additionalProperties: false
        dataState:
          type: object
          required:
          - workouts
          - readiness
          - workoutImports
          properties:
            workouts:
              type: integer
              minimum: 0
            readiness:
              type: integer
              minimum: 0
            workoutImports:
              type: integer
              minimum: 0
          additionalProperties: false
        trainingLocations:
          type: array
          items:
            type: object
            required:
            - locationId
            - name
            - isActive
            - isDefault
            properties:
              locationId:
                type: string
              name:
                type: string
              isActive:
                type: boolean
              isDefault:
                type: boolean
            additionalProperties: false
      additionalProperties: false
