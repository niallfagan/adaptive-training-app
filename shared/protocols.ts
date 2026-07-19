/** Schema-4 structured-protocol prescription and deterministic runner primitives. */
export type BlockType4 = 'Straight' | 'Superset' | 'Circuit' | 'Complex';
export type SequenceMode = 'RotateExercises' | 'FullBlock';
export type ProtocolKind = 'RepeatingInterval' | 'WorkRecovery' | 'AMRAP' | 'ForTime' | 'FixedRounds' | 'Ladder' | 'Chipper';
export type BlockProtocol =
 | { kind: 'RepeatingInterval'; preset?: 'EMOM'|'E2MOM'|'E3MOM'; intervalSec: number; intervalCount: number; sequenceMode: SequenceMode }
 | { kind: 'WorkRecovery'; preset?: 'Tabata'; workSec: number; recoverySec: number; rounds: number; includeFinalRecovery: boolean; sequenceMode: SequenceMode }
 | { kind: 'AMRAP'; durationSec: number }
 | { kind: 'ForTime'; targetRounds: number; timeCapSec: number | null }
 | { kind: 'FixedRounds'; rounds: number; timeCapSec: number | null }
 | { kind: 'Ladder'; timeCapSec: number | null; steps: Array<{targets: Array<{exerciseOrderInBlock:number; targetReps:number}>}> }
 | { kind: 'Chipper'; timeCapSec: number | null };
export type IntraSetProtocol = {kind:'Cluster'; segmentReps:number[]; recoverySec:number} | {kind:'RestPause'; initialReps:number; miniSetReps:number[]; recoverySec:number};
export type ProtocolState = 'NotStarted'|'Active'|'Paused'|'ReviewRequired'|'Completed'|'Stopped'|'Skipped';
export interface ProtocolExecution { state: ProtocolState; startedAtMs?: number; pausedAtMs?: number; accumulatedPauseMs: number; stoppedAtMs?: number; finishedAtMs?: number; resolvedAtMs?: number; manualPosition?: number }
export interface ProtocolExercise { exerciseOrderInBlock:number; targetSets:number; coachingCues:string; intraSetProtocols?: Array<{setNumber:number; protocol:IntraSetProtocol}> }
export interface ProtocolBlock { blockOrder:number; blockType:BlockType4; protocol:BlockProtocol|null; exercises:ProtocolExercise[] }
export interface DerivedProtocolView { state: ProtocolState; phase: 'Work'|'Recovery'|'Elapsed'|'Finished'|'Manual'; elapsedSec:number; remainingSec:number|null; position:number|null; exerciseOrderInBlock:number|null; nextExerciseOrderInBlock:number|null; isClockOwner:boolean }
const positive = (n: unknown) => Number.isInteger(n) && (n as number) > 0 && (n as number) <= 86400;
const nullableCap = (n: unknown) => n === null || positive(n);
export function isClockOwning(protocol: BlockProtocol|null): boolean { return !!protocol && (protocol.kind !== 'FixedRounds' && protocol.kind !== 'Ladder' ? true : protocol.timeCapSec !== null); }
export function validateProtocolBlock(block: ProtocolBlock): string[] {
 const errors:string[]=[]; const count=block.exercises.length;
 if (!Number.isInteger(block.blockOrder)||block.blockOrder<1) errors.push('blockOrder must be positive and sequential.');
 if ((block.blockType==='Straight'&&count!==1)||(block.blockType==='Superset'&&count!==2)||(block.blockType==='Circuit'&&count<3)||(block.blockType==='Complex'&&count<2)) errors.push(`Invalid ${block.blockType} cardinality.`);
 const orders=block.exercises.map(e=>e.exerciseOrderInBlock); if (new Set(orders).size!==orders.length || orders.some((o,i)=>o!==i+1)) errors.push('exerciseOrderInBlock must be sequential.');
 for (const ex of block.exercises) { if (!ex.coachingCues?.trim()) errors.push('coachingCues is required.'); if (!positive(ex.targetSets)) errors.push('targetSets must be positive.'); const setNumbers=new Set<number>(); for(const set of ex.intraSetProtocols??[]) { const raw=set as any; if(Object.keys(raw).some(k=>!['setNumber','protocol'].includes(k))) errors.push('set protocol wrapper contains unknown fields.'); if(!positive(raw.setNumber)||raw.setNumber>ex.targetSets||setNumbers.has(raw.setNumber)) errors.push('set protocol setNumber is invalid or duplicated.'); setNumbers.add(raw.setNumber); const p=raw.protocol; if(!p||typeof p!=='object'||!positive(p.recoverySec)) errors.push('fixed intra-set protocol is invalid.'); else if(p.kind==='Cluster') { if(Object.keys(p).some(k=>!['kind','segmentReps','recoverySec'].includes(k))||!Array.isArray(p.segmentReps)||!p.segmentReps.length||!p.segmentReps.every(positive)) errors.push('fixed Cluster protocol is invalid.'); } else if(p.kind==='RestPause') { if(Object.keys(p).some(k=>!['kind','initialReps','miniSetReps','recoverySec'].includes(k))||!positive(p.initialReps)||!Array.isArray(p.miniSetReps)||!p.miniSetReps.length||!p.miniSetReps.every(positive)) errors.push('fixed RestPause protocol is invalid.'); } else errors.push('Only fixed Cluster and RestPause set protocols are supported.'); if(isClockOwning(block.protocol)) errors.push('set protocol cannot be nested under a clock-owning block protocol.'); }}
 const p=block.protocol; if(!p) return errors;
 if(typeof p !== 'object' || Array.isArray(p) || typeof (p as any).kind !== 'string') { errors.push('Invalid block protocol.'); return errors; }
 switch(p.kind) {
  case 'RepeatingInterval': if(Object.keys(p).some(k=>!['kind','preset','intervalSec','intervalCount','sequenceMode'].includes(k))||!positive(p.intervalSec)||!positive(p.intervalCount)||!['RotateExercises','FullBlock'].includes(p.sequenceMode)|| (p.preset!==undefined&&!['EMOM','E2MOM','E3MOM'].includes(p.preset))) errors.push('Invalid RepeatingInterval.'); if(p.preset && ({EMOM:60,E2MOM:120,E3MOM:180}[p.preset]!==p.intervalSec)) errors.push('RepeatingInterval preset does not match intervalSec.'); break;
  case 'WorkRecovery': if(Object.keys(p).some(k=>!['kind','preset','workSec','recoverySec','rounds','includeFinalRecovery','sequenceMode'].includes(k))||!positive(p.workSec)||!positive(p.recoverySec)||!positive(p.rounds)||typeof p.includeFinalRecovery!=='boolean'||!['RotateExercises','FullBlock'].includes(p.sequenceMode)||(p.preset!==undefined&&p.preset!=='Tabata')) errors.push('Invalid WorkRecovery.'); if(p.preset==='Tabata' && (p.workSec!==20||p.recoverySec!==10||p.rounds!==8||p.includeFinalRecovery!==true)) errors.push('Tabata must be exactly 20/10 x 8 including final recovery.'); break;
  case 'AMRAP': if(Object.keys(p).some(k=>!['kind','durationSec'].includes(k))||!positive(p.durationSec)) errors.push('Invalid AMRAP duration.'); break;
  case 'ForTime': if(Object.keys(p).some(k=>!['kind','targetRounds','timeCapSec'].includes(k))||!positive(p.targetRounds)||!nullableCap(p.timeCapSec)) errors.push('Invalid ForTime.'); break;
  case 'FixedRounds': if(Object.keys(p).some(k=>!['kind','rounds','timeCapSec'].includes(k))||!positive(p.rounds)||!nullableCap(p.timeCapSec)) errors.push('Invalid FixedRounds.'); break;
  case 'Ladder': if(Object.keys(p).some(k=>!['kind','timeCapSec','steps'].includes(k))||!nullableCap(p.timeCapSec)||!Array.isArray(p.steps)||!p.steps.length) errors.push('Invalid Ladder.'); else for(const step of p.steps as any[]) if(!step||typeof step!=='object'||Object.keys(step).some(k=>k!=='targets')||!Array.isArray(step.targets)||!step.targets.length||step.targets.some((t:any)=>!t||typeof t!=='object'||Object.keys(t).some(k=>!['exerciseOrderInBlock','targetReps'].includes(k))||!orders.includes(t.exerciseOrderInBlock)||!positive(t.targetReps))) errors.push('Invalid Ladder target.'); break;
  default: errors.push('Unsupported protocol kind.'); break;
  case 'Chipper': if(Object.keys(p).some(k=>!['kind','timeCapSec'].includes(k))||!nullableCap(p.timeCapSec)) errors.push('Invalid Chipper.'); break;
 }
 return errors;
}
function elapsed(execution:ProtocolExecution, nowMs:number) { const end=execution.pausedAtMs ?? nowMs; return Math.max(0, Math.floor((end-(execution.startedAtMs??end)-execution.accumulatedPauseMs)/1000)); }
export function deriveProtocolView(protocol:BlockProtocol, execution:ProtocolExecution, exerciseCount:number, nowMs:number):DerivedProtocolView {
 const e=elapsed(execution,nowMs); const base={state:execution.state,elapsedSec:e,remainingSec:null as number|null,position:null as number|null,exerciseOrderInBlock:null as number|null,nextExerciseOrderInBlock:null as number|null,isClockOwner:isClockOwning(protocol)};
 if(execution.state==='NotStarted'||execution.state==='Stopped'||execution.state==='Completed'||execution.state==='Skipped') return {...base, phase:'Manual'};
 if(protocol.kind==='RepeatingInterval'){ const total=protocol.intervalSec*protocol.intervalCount; if(e>=total) return {...base,state:'ReviewRequired',phase:'Finished',remainingSec:0}; const i=Math.floor(e/protocol.intervalSec); const current=protocol.sequenceMode==='RotateExercises'?(i%exerciseCount)+1:1; return {...base,phase:'Work',remainingSec:total-e,position:i+1,exerciseOrderInBlock:current,nextExerciseOrderInBlock:protocol.sequenceMode==='RotateExercises'?((i+1)%exerciseCount)+1:null}; }
 if(protocol.kind==='WorkRecovery'){ const cycle=protocol.workSec+protocol.recoverySec; const total=protocol.rounds*protocol.workSec+(protocol.includeFinalRecovery?protocol.rounds*protocol.recoverySec:(protocol.rounds-1)*protocol.recoverySec); if(e>=total)return {...base,state:'ReviewRequired',phase:'Finished',remainingSec:0}; const round=Math.floor(e/cycle); const inCycle=e%cycle; const work=inCycle<protocol.workSec; return {...base,phase:work?'Work':'Recovery',remainingSec:total-e,position:round+1,exerciseOrderInBlock:work?(protocol.sequenceMode==='RotateExercises'?(round%exerciseCount)+1:1):null,nextExerciseOrderInBlock:work?(protocol.sequenceMode==='RotateExercises'?((round+1)%exerciseCount)+1:1):null}; }
 const cap=protocol.kind==='AMRAP'?protocol.durationSec:('timeCapSec' in protocol?protocol.timeCapSec:null); if(cap!==null&&e>=cap)return {...base,state:'ReviewRequired',phase:'Finished',remainingSec:0}; return {...base,phase:protocol.kind==='FixedRounds'||protocol.kind==='Ladder'?'Manual':'Elapsed',remainingSec:cap===null?null:cap-e,position:execution.manualPosition??null};
}

/** Pure lifecycle reducer. Persistence callers must apply this atomically with server timestamps. */
export type ProtocolAction = 'Start'|'Pause'|'Resume'|'Stop'|'Skip'|'Done'|'MarkReviewRequired';
export function transitionProtocol(execution: ProtocolExecution, action: ProtocolAction, nowMs: number): ProtocolExecution {
  const state = execution.state;
  const requireState = (states: ProtocolState[]) => { if (!states.includes(state)) throw new Error(`Cannot ${action} protocol from ${state}.`); };
  switch (action) {
    case 'Start': requireState(['NotStarted']); return {...execution, state:'Active', startedAtMs:nowMs, pausedAtMs:undefined, accumulatedPauseMs:0};
    case 'Pause': requireState(['Active']); return {...execution, state:'Paused', pausedAtMs:nowMs};
    case 'Resume': requireState(['Paused']); return {...execution, state:'Active', accumulatedPauseMs:execution.accumulatedPauseMs + nowMs - (execution.pausedAtMs ?? nowMs), pausedAtMs:undefined};
    case 'MarkReviewRequired': requireState(['Active','Paused']); return {...execution, state:'ReviewRequired', finishedAtMs:nowMs, pausedAtMs:undefined};
    case 'Stop': requireState(['Active','Paused','ReviewRequired']); return {...execution, state:'Stopped', stoppedAtMs:nowMs, pausedAtMs:undefined};
    case 'Skip': requireState(['NotStarted','Stopped','ReviewRequired']); return {...execution, state:'Skipped', resolvedAtMs:nowMs, pausedAtMs:undefined};
    case 'Done': requireState(['ReviewRequired']); return {...execution, state:'Completed', resolvedAtMs:nowMs, pausedAtMs:undefined};
  }
}

/** The claim must be stored on the workout document and changed in the same transaction as this transition. */
export function nextActiveProtocolOwner(currentOwner: string|null, ownerId: string, action: ProtocolAction, clockOwner: boolean): string|null {
  if (!clockOwner) return currentOwner;
  if (action === 'Start') { if (currentOwner && currentOwner !== ownerId) throw new Error('Another clock-owning protocol is active.'); return ownerId; }
  if (['Stop','Skip','Done'].includes(action)) { if (currentOwner !== ownerId) throw new Error('Protocol does not hold the active clock claim.'); return null; }
  if (currentOwner !== ownerId) throw new Error('Protocol does not hold the active clock claim.');
  return ownerId;
}

/** Reject app/runtime-owned fields from schema-4 GPT prescription input before mapping. */
export function validateSchema4PrescriptionInput(input: unknown): string[] {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return ['Schema-4 input must be an object.'];
  const errors: string[] = [];
  const forbidden = new Set(['exerciseNotes','displayedTechniqueCue','sessionCoaching','legacyCoachNotes','runtime','execution','actuals','resultSummary','activeProtocolOwner','createdAt','updatedAt','completedAt','startedAt','payloadHash','planVersion','notes','substitutionNotes']);
  const walk = (value: unknown, path: string) => {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) { value.forEach((item, index) => walk(item, `${path}[${index}]`)); return; }
    for (const [key, child] of Object.entries(value as Record<string, unknown>)) {
      if (forbidden.has(key)) errors.push(`${path}.${key} is app-, backend-, or user-owned and forbidden in GPT prescription input.`);
      walk(child, `${path}.${key}`);
    }
  };
  walk(input, 'payload');
  return errors;
}
