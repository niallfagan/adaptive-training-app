#!/usr/bin/env node
const fs=require('fs');const path=require('path');
const root=path.resolve(__dirname,'../..');const dir=path.join(root,'catalog/generated/v1.2');
const eq=JSON.parse(fs.readFileSync(path.join(dir,'equipmentCatalog.json')));const ex=JSON.parse(fs.readFileSync(path.join(dir,'exerciseCatalog.json')));
function ok(v,m){if(!v)throw new Error(m);console.log('PASS',m)}
const ids=new Set(eq.map(x=>x.equipmentId));
ok(eq.length===72,'72 canonical equipment records');
ok(!['bodyweight','floor','floor_space','wall','carry_space','ankle_strap'].some(x=>ids.has(x)),'implicit/blocked equipment absent');
ok(ids.has('ez_curl_bar'),'EZ curl bar added');
ok(eq.find(x=>x.equipmentId==='air_bike')?.equipmentName==='Air / Assault Bike','Air / Assault Bike label');
ok(eq.find(x=>x.equipmentId==='suspension_trainer')?.equipmentName==='TRX Bands','TRX Bands label');
ok(eq.every(x=>Number.isInteger(x.locationViewGroupOrder)&&Number.isInteger(x.locationViewItemOrder)),'location view ordering fields complete');
ok(eq.every(x=>x.visibleInLocationEditor===true),'all canonical equipment picker records visible');
const names=['Cable Kickback','Cable Hip Abduction','Cable Hip Adduction','EZ-Bar Curl','EZ-Bar Skull Crusher','EZ-Bar Reverse Curl'];
ok(ex.length===452,'452 canonical exercises');
for(const name of names){const x=ex.find(e=>e.exerciseName===name);ok(!!x,`${name} exists`);if(name.startsWith('Cable'))ok(x.requiredEquipmentIds.includes('cable_station'),`${name} uses canonical cable_station`);else ok(x.requiredEquipmentIds.includes('ez_curl_bar'),`${name} uses ez_curl_bar`)}
ok(ex.every(x=>x.catalogVersion==='1.2'),'exercise catalog version uniform 1.2');
ok(ex.every(x=>!x.requiredEquipmentIds.some(id=>['bodyweight','floor','floor_space','wall','carry_space','ankle_strap'].includes(id))),'no blocked equipment requirements');
console.log('CATALOG V1.2 POLISH STATIC ACCEPTANCE PASSED');
