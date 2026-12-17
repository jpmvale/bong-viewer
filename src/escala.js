/* ============================================================
   ESCALA HUMANA — uma mão adulta deitada na mesa, ao lado do bong.
   Medidas de uma mão adulta média (cm): 19 de comprimento (pulso à ponta do dedo médio),
   8,5 de largura na palma, uns 3 de espessura. Feita de primitivas, sem asset externo.
   A origem do grupo fica no chão, no meio do pulso; os dedos apontam para +z.
   ============================================================ */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const MAO = { comprimentoCm: 19, larguraCm: 8.5 };

const pele = new THREE.MeshStandardMaterial({ color: 0xc98f6c, roughness: 0.62, metalness: 0 });
const unha = new THREE.MeshStandardMaterial({ color: 0xe9c3b2, roughness: 0.35, metalness: 0 });

/* dedo em falanges: cápsulas que vão afinando e descem um pouco até a ponta encostar na mesa */
function dedo(comp, r, curva = 0.12) {
 const g = new THREE.Group();
 const fal = [0.45, 0.32, 0.23].map(k => k * comp);
 let at = new THREE.Vector3(), ang = 0;
 fal.forEach((L, i) => {
  const ri = r * (1 - i * 0.09);
  const m = new THREE.Mesh(new THREE.CapsuleGeometry(ri, Math.max(0.01, L - ri * 0.6), 6, 14), pele);
  ang += curva;
  const dir = new THREE.Vector3(0, -Math.sin(ang), Math.cos(ang));
  m.position.copy(at).addScaledVector(dir, L / 2);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  m.scale.set(1, 1, 0.86); // dedo um pouco achatado
  g.add(m);
  if (i === 2) {
   const u = new THREE.Mesh(new THREE.SphereGeometry(ri * 0.82, 12, 8), unha);
   u.scale.set(1, 0.32, 1.25);
   u.position.copy(at).addScaledVector(dir, L * 0.62).add(new THREE.Vector3(0, ri * 0.72, 0));
   u.quaternion.copy(m.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)));
   g.add(u);
  }
  at = at.clone().addScaledVector(dir, L);
 });
 return g;
}

export function makeMao(label) {
 const g = new THREE.Group();
 const W = MAO.larguraCm, Hp = 2.6, Lp = 10.4; // palma
 const palma = new THREE.Mesh(new RoundedBoxGeometry(W, Hp, Lp, 5, 1.15), pele);
 palma.position.set(0, Hp / 2, Lp / 2);
 palma.scale.set(1, 1, 1);
 g.add(palma);
 // dorso levemente abaulado
 const dorso = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), pele);
 dorso.scale.set(W * 0.47, 0.75, Lp * 0.47); dorso.position.set(0, Hp - 0.15, Lp * 0.52);
 g.add(dorso);
 // pulso
 const pulso = new THREE.Mesh(new THREE.CapsuleGeometry(1.35, 3.2, 6, 16), pele);
 pulso.rotation.x = Math.PI / 2; pulso.scale.set(2.3, 1, 1); pulso.position.set(0, 1.35, -1.2);
 g.add(pulso);
 // dedos (comprimento a partir da base, raio): indicador, médio, anelar, mínimo
 const y = Hp * 0.6;
 [[-3.15, 7.3, 0.82, -0.05], [-1.05, 8.4, 0.85, 0], [1.05, 7.8, 0.8, 0.04], [3.05, 6.1, 0.7, 0.12]]
  .forEach(([x, comp, r, abre]) => {
   const d = dedo(comp, r);
   d.position.set(x, y, Lp - 0.6);
   d.rotation.y = abre; // espalha: indicador para -x, mínimo para +x
   g.add(d);
  });
 // polegar, saindo da lateral da palma e abrindo para fora
 const pol = dedo(6.2, 1.0, 0.05);
 pol.position.set(-W / 2 + 0.6, 1.3, 2.6);
 pol.rotation.y = -0.85;
 g.add(pol);
 g.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = false; });
 if (label) { label.position.set(0, 6, Lp * 0.55); g.add(label); }
 return g;
}
