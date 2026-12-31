import {test} from 'node:test';
import assert from 'node:assert/strict';
import {supportCrateRoll,remainingSupport,SUPPORT_SECONDS,createSupportHalo} from '../src/game/supportCompanion';
test('temporary support only rolls from selected loot containers',()=>{
 assert.equal(supportCrateRoll('bio_pod',()=>0),false);
 assert.equal(supportCrateRoll('wood_crate',()=>.01),true);
 assert.equal(supportCrateRoll('wood_crate',()=>.1),false);
 assert.equal(supportCrateRoll('supply_crate',()=>.1),true);
 assert.equal(supportCrateRoll('supply_crate',()=>.9),false);
});
test('support timer is finite and bounded',()=>{
 assert.equal(remainingSupport(100,0),SUPPORT_SECONDS);
 assert.equal(remainingSupport(.01,.1),0);
 assert.equal(remainingSupport(NaN,.1),0);
 assert.equal(remainingSupport(1,-1),1);
 assert.equal(createSupportHalo().children.length,3);
});
