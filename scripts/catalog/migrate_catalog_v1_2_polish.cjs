#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const admin = require('firebase-admin');

const REPO = path.resolve(__dirname, '../..');
const GENERATED = path.join(REPO, 'catalog/generated/v1.2');
const RETIRED = new Set(['bodyweight','floor','floor_space','wall','carry_space','ankle_strap','outdoor_space']);
const LEGACY_ID_MAP = new Map([['suspension_strap', 'suspension_trainer']]);
const args = Object.fromEntries(process.argv.slice(2).filter(x=>x.startsWith('--')).map(x=>{const [k,...v]=x.slice(2).split('=');return [k,v.join('=')||true]}));
const apply = args.apply === true;
const userId = String(args['user-id'] || '').trim();
const projectId = String(args['project-id'] || process.env.GCLOUD_PROJECT || '').trim();
if (!userId) throw new Error('--user-id is required');
if (!projectId) throw new Error('--project-id is required');
function read(name){ return JSON.parse(fs.readFileSync(path.join(GENERATED,name),'utf8')); }
const exercises=read('exerciseCatalog.json'); const aliases=read('exerciseAliases.json'); const manifest=read('catalogManifest.json');
if(exercises.length!==452) throw new Error(`Expected 452 exercises, found ${exercises.length}`);
if(manifest.counts.equipmentTypes!==72) throw new Error('Expected 72 equipment types');
if(exercises.some(x=>x.catalogVersion!=='1.2')) throw new Error('All exercises must be Catalog 1.2');
if(exercises.some(x=>x.requiredEquipmentIds.some(id=>RETIRED.has(id)))) throw new Error('Retired implicit equipment appears in requiredEquipmentIds');
if(!admin.apps.length) admin.initializeApp({projectId});
const db=admin.firestore(); const user=db.collection('users').doc(userId);
(async()=>{
 const [locSnap,workoutSnap,readinessSnap]=await Promise.all([user.collection('trainingLocations').get(),user.collection('workouts').get(),user.collection('readiness').get()]);
 const before={workouts:workoutSnap.size,readiness:readinessSnap.size,locations:locSnap.docs.map(d=>({id:d.id,...d.data()}))};
 const locationChanges=[];
 for(const d of locSnap.docs){const data=d.data(); const old=Array.isArray(data.equipmentIds)?data.equipmentIds:[]; const next=[...new Set(old
  .filter(id=>typeof id==='string')
  .map(id=>LEGACY_ID_MAP.get(id) || id)
  .filter(id=>!RETIRED.has(id)))].sort(); if(JSON.stringify(old)!==JSON.stringify(next)) locationChanges.push({id:d.id,before:old,after:next});}
 console.log(JSON.stringify({mode:apply?'APPLY':'DRY_RUN',exerciseUpserts:exercises.length,aliasUpserts:aliases.length,locationChanges,workoutCount:before.workouts,readinessCount:before.readiness},null,2));
 if(!apply) return;
 const stamp=new Date().toISOString().replace(/[:.]/g,'-'); const backupDir=path.join(REPO,'catalog/backups/v1.2',stamp); fs.mkdirSync(backupDir,{recursive:true}); fs.writeFileSync(path.join(backupDir,'pre-migration.json'),JSON.stringify(before,null,2));
 let batch=db.batch(), ops=0; const commits=[]; const flush=async()=>{if(ops){commits.push(batch.commit()); await Promise.all(commits.splice(0)); batch=db.batch(); ops=0;}};
 for(const x of exercises){batch.set(user.collection('exercises').doc(x.exerciseId),{...x,updatedAt:admin.firestore.FieldValue.serverTimestamp()},{merge:true}); if(++ops>=400) await flush();}
 for(const x of aliases){batch.set(user.collection('exerciseAliases').doc(x.aliasId),{...x,updatedAt:admin.firestore.FieldValue.serverTimestamp()},{merge:true}); if(++ops>=400) await flush();}
 for(const c of locationChanges){batch.update(user.collection('trainingLocations').doc(c.id),{equipmentIds:c.after,schemaVersion:'1.2',updatedAt:admin.firestore.FieldValue.serverTimestamp()}); if(++ops>=400) await flush();}
 batch.set(user.collection('catalogState').doc('canonical'),{exerciseCatalogVersion:'1.2',equipmentCatalogVersion:'1.2',aliasCatalogVersion:'1.2',migrationId:'catalog_v1_2_polish',releaseChecksum:manifest.releaseChecksum,activeExerciseCount:452,equipmentCount:72,aliasRecordCount:aliases.length,releasedAt:admin.firestore.FieldValue.serverTimestamp(),releasedBy:'catalog v1.2 polish migration',rollbackAvailable:true},{merge:true}); ops++; await flush();
 const [w2,r2]=await Promise.all([user.collection('workouts').get(),user.collection('readiness').get()]); if(w2.size!==before.workouts||r2.size!==before.readiness) throw new Error('Protected collection count changed');
 console.log(`APPLIED. Backup: ${backupDir}`);
})().catch(e=>{console.error(e);process.exit(1)});
