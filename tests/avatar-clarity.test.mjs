import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createTeacher } from '../web/avatar/rig.mjs';

test('each of the ten fingers has a connected skin that blends across both moving hinges', () => {
  const teacher=createTeacher(THREE);
  for(const side of ['left','right']) {
    for(const digit of ['Thumb','Index','Middle','Ring','Pinky']) {
      const mesh=teacher.group.getObjectByName(side+digit+'Skin');
      assert.ok(mesh.isSkinnedMesh);
      assert.deepEqual(mesh.skeleton.bones.map(b=>b.name),[1,2,3].map(n=>side+digit+n));
      const weights=mesh.geometry.getAttribute('skinWeight'), indices=mesh.geometry.getAttribute('skinIndex');
      const blended=new Set();
      for(let i=0;i<weights.count;i++) {
        const a=weights.getX(i), b=weights.getY(i);
        assert.ok(Math.abs(a+b-1)<1e-6);
        if(b>0) blended.add([indices.getX(i),indices.getY(i)].sort().join());
      }
      assert.deepEqual(blended,new Set(['0,1','1,2']));
      const numPoints=mesh.geometry.getAttribute('position').count;
      const neighbours=Array.from({length:numPoints},()=>[]);
      const faces=mesh.geometry.index.array;
      for(let i=0;i<faces.length;i+=3) {
        const [a,b,c]=faces.subarray(i,i+3);
        neighbours[a].push(b,c);neighbours[b].push(a,c);neighbours[c].push(a,b);
      }
      const seen=new Set([0]), pending=[0];
      while(pending.length) {
        for(const next of neighbours[pending.pop()]) if(!seen.has(next)){seen.add(next);pending.push(next);}
      }
      assert.equal(seen.size,numPoints);
    }
  }
});

test('front-facing open fingers are spaced apart in the learner camera plane', () => {
  const teacher=createTeacher(THREE), open=[1,1,1,1,1];
  teacher.setCountingPose({left:open,right:open});
  teacher.group.updateMatrixWorld(true);
  for(const side of ['left','right']){
    const hand=teacher.bones[side+'Hand'];
    assert.ok(new THREE.Vector3(0,0,1).applyQuaternion(hand.getWorldQuaternion(new THREE.Quaternion())).z>.98);
    const tips=['Index','Middle','Ring','Pinky'].map(name=>teacher.bones[side+name+'3'].getWorldPosition(new THREE.Vector3()));
    for(let i=1;i<tips.length;i++) assert.ok(Math.abs(tips[i].x-tips[i-1].x)>.065);
    assert.ok(tips.every(t=>Math.abs(t.x)>.27 && t.y<2.27 && t.z>.21));
  }
});
