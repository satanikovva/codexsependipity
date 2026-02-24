import * as THREE from 'https://unpkg.com/three@0.161.0/build/three.module.js';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9dd8ff);
scene.fog = new THREE.Fog(0x9dd8ff, 60, 180);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(0, 3, 10);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const hemi = new THREE.HemisphereLight(0xffffff, 0x555577, 0.95);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xffffff, 1.1);
sun.position.set(20, 30, 8);
sun.castShadow = true;
sun.shadow.camera.left = -80;
sun.shadow.camera.right = 80;
sun.shadow.camera.top = 80;
sun.shadow.camera.bottom = -80;
scene.add(sun);

const worldBounds = { minX: -45, maxX: 45, minZ: -100, maxZ: 100 };

const ground = new THREE.Mesh(
  new THREE.PlaneGeometry(100, 220),
  new THREE.MeshStandardMaterial({ color: 0x2f3d47 })
);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const laneMark = new THREE.MeshStandardMaterial({ color: 0xf4e27a, emissive: 0x322900 });
for (let i = -95; i <= 95; i += 10) {
  const dash = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.02, 4), laneMark);
  dash.position.set(0, 0.01, i);
  scene.add(dash);
}

function makeWall(x, z, sx, sy, sz, color = 0x7d8ca2) {
  const wall = new THREE.Mesh(
    new THREE.BoxGeometry(sx, sy, sz),
    new THREE.MeshStandardMaterial({ color })
  );
  wall.position.set(x, sy * 0.5, z);
  wall.castShadow = true;
  wall.receiveShadow = true;
  scene.add(wall);
  return wall;
}

const colliders = [];
colliders.push(makeWall(worldBounds.minX, 0, 2, 10, 220, 0x607082));
colliders.push(makeWall(worldBounds.maxX, 0, 2, 10, 220, 0x607082));

for (let i = -90; i <= 90; i += 18) {
  colliders.push(makeWall(-30, i, 20, 14 + Math.random() * 8, 12, 0x70849a));
  colliders.push(makeWall(30, i + 6, 22, 12 + Math.random() * 10, 12, 0x6e7f93));
}

const player = {
  position: new THREE.Vector3(0, 2, 40),
  velocity: new THREE.Vector3(),
  yaw: 0,
  pitch: 0,
  speed: 30,
  jumpVelocity: 16,
  gravity: 30,
  radius: 1.0,
  onGround: false,
  swordCooldown: 0,
};

camera.position.copy(player.position);

const frogHands = new THREE.Group();
const handMat = new THREE.MeshStandardMaterial({ color: 0x33aa44, roughness: 0.5 });
const leftHand = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.6, 6, 12), handMat);
leftHand.position.set(-0.45, -0.45, -1.0);
leftHand.rotation.z = 0.45;

const rightHand = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 0.6, 6, 12), handMat);
rightHand.position.set(0.45, -0.45, -1.0);
rightHand.rotation.z = -0.45;

frogHands.add(leftHand, rightHand);
camera.add(frogHands);
scene.add(camera);

const katana = new THREE.Group();
const blade = new THREE.Mesh(
  new THREE.BoxGeometry(0.06, 0.06, 2.4),
  new THREE.MeshStandardMaterial({ color: 0xe7eef5, metalness: 0.75, roughness: 0.2 })
);
blade.position.z = -1.1;
const handle = new THREE.Mesh(
  new THREE.CylinderGeometry(0.08, 0.08, 0.5),
  new THREE.MeshStandardMaterial({ color: 0x1e1e1e })
);
handle.rotation.x = Math.PI * 0.5;
handle.position.z = 0.3;
katana.add(blade, handle);
katana.position.set(0.85, -0.38, -1.0);
katana.rotation.set(-0.5, 0.35, 0.2);
camera.add(katana);

const enemies = [];
function createEnemy(x, z) {
  const group = new THREE.Group();

  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 1.8, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x2244aa })
  );
  torso.position.y = 2.4;

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xe6c2a6 })
  );
  head.position.y = 3.7;

  const beret = new THREE.Mesh(
    new THREE.CylinderGeometry(0.47, 0.47, 0.16, 16),
    new THREE.MeshStandardMaterial({ color: 0x111111 })
  );
  beret.position.y = 4.05;

  const legs = new THREE.Mesh(
    new THREE.BoxGeometry(0.95, 1.4, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x333333 })
  );
  legs.position.y = 1.0;

  group.add(torso, head, beret, legs);
  group.position.set(x, 0, z);
  group.castShadow = true;
  group.userData = {
    velocity: new THREE.Vector3(),
    radius: 0.8,
    alive: true,
  };
  scene.add(group);
  enemies.push(group);
}

for (let i = 0; i < 16; i += 1) {
  createEnemy((Math.random() - 0.5) * 40, -80 + i * 10);
}

const keys = new Set();
let pointerLocked = false;
let chargingBubble = false;
let bubbleCharge = 0;
let activeChargeVisual = null;
const bubbles = [];

document.addEventListener('contextmenu', (e) => e.preventDefault());

document.body.addEventListener('click', () => {
  if (!pointerLocked) {
    renderer.domElement.requestPointerLock();
  }
});

document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === renderer.domElement;
});

window.addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'Space' && player.onGround) {
    player.velocity.y = player.jumpVelocity;
    player.onGround = false;
  }
});

window.addEventListener('keyup', (e) => keys.delete(e.code));

window.addEventListener('mousedown', (e) => {
  if (!pointerLocked) return;
  if (e.button === 0) {
    swingKatana();
  }
  if (e.button === 2 && !chargingBubble) {
    chargingBubble = true;
    bubbleCharge = 0.15;
    activeChargeVisual = new THREE.Mesh(
      new THREE.SphereGeometry(1, 16, 16),
      new THREE.MeshStandardMaterial({ color: 0xff66c4, transparent: true, opacity: 0.6 })
    );
    scene.add(activeChargeVisual);
  }
});

window.addEventListener('mouseup', (e) => {
  if (e.button === 2 && chargingBubble) {
    launchBubble();
  }
});

window.addEventListener('mousemove', (e) => {
  if (!pointerLocked) return;
  player.yaw -= e.movementX * 0.0022;
  player.pitch -= e.movementY * 0.0022;
  player.pitch = Math.max(-Math.PI / 2.1, Math.min(Math.PI / 2.1, player.pitch));
});

function getForward() {
  return new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)).normalize().multiplyScalar(-1);
}

function getRight() {
  const f = getForward();
  return new THREE.Vector3(f.z, 0, -f.x).normalize();
}

function resolveWallCollision(position, radius) {
  position.x = Math.max(worldBounds.minX + radius, Math.min(worldBounds.maxX - radius, position.x));
  position.z = Math.max(worldBounds.minZ + radius, Math.min(worldBounds.maxZ - radius, position.z));

  for (const wall of colliders) {
    const half = new THREE.Vector3();
    wall.geometry.computeBoundingBox();
    wall.geometry.boundingBox.getSize(half).multiplyScalar(0.5);
    const minX = wall.position.x - half.x - radius;
    const maxX = wall.position.x + half.x + radius;
    const minZ = wall.position.z - half.z - radius;
    const maxZ = wall.position.z + half.z + radius;

    if (position.x > minX && position.x < maxX && position.z > minZ && position.z < maxZ) {
      const dx = Math.min(Math.abs(position.x - minX), Math.abs(maxX - position.x));
      const dz = Math.min(Math.abs(position.z - minZ), Math.abs(maxZ - position.z));
      if (dx < dz) {
        position.x = (Math.abs(position.x - minX) < Math.abs(maxX - position.x)) ? minX : maxX;
      } else {
        position.z = (Math.abs(position.z - minZ) < Math.abs(maxZ - position.z)) ? minZ : maxZ;
      }
    }
  }
}

function swingKatana() {
  if (player.swordCooldown > 0) return;
  player.swordCooldown = 0.35;

  const forward = getForward();
  const origin = player.position.clone();

  for (const enemy of enemies) {
    if (!enemy.userData.alive) continue;
    const toEnemy = enemy.position.clone().sub(origin);
    const distance = toEnemy.length();
    if (distance > 4.5) continue;
    toEnemy.y = 0;
    toEnemy.normalize();
    const alignment = toEnemy.dot(forward);
    if (alignment > 0.25) {
      enemy.userData.alive = false;
      scene.remove(enemy);
    }
  }
}

function launchBubble() {
  chargingBubble = false;
  if (activeChargeVisual) {
    scene.remove(activeChargeVisual);
    activeChargeVisual.geometry.dispose();
    activeChargeVisual.material.dispose();
    activeChargeVisual = null;
  }

  const radius = 0.45 + bubbleCharge * 0.9;
  const bubble = new THREE.Mesh(
    new THREE.SphereGeometry(radius, 16, 16),
    new THREE.MeshStandardMaterial({ color: 0xff80d0, transparent: true, opacity: 0.75 })
  );

  const forward = getForward();
  bubble.position.copy(player.position).add(forward.clone().multiplyScalar(2.2));
  bubble.position.y += 0.2;
  bubble.userData = {
    velocity: forward.clone().multiplyScalar(20 + bubbleCharge * 32),
    radius,
    strength: bubbleCharge,
    life: 3.5,
  };

  scene.add(bubble);
  bubbles.push(bubble);
  bubbleCharge = 0;
}

function updatePlayer(dt) {
  camera.rotation.order = 'YXZ';
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;

  const move = new THREE.Vector3();
  if (keys.has('KeyW')) move.add(getForward());
  if (keys.has('KeyS')) move.sub(getForward());
  if (keys.has('KeyA')) move.sub(getRight());
  if (keys.has('KeyD')) move.add(getRight());

  if (move.lengthSq() > 0) {
    move.normalize().multiplyScalar(player.speed);
  }

  player.velocity.x = move.x;
  player.velocity.z = move.z;
  player.velocity.y -= player.gravity * dt;

  player.position.addScaledVector(player.velocity, dt);

  if (player.position.y <= 2) {
    player.position.y = 2;
    player.velocity.y = 0;
    player.onGround = true;
  }

  resolveWallCollision(player.position, player.radius);
  camera.position.copy(player.position);

  const bob = move.lengthSq() > 0.1 && player.onGround ? Math.sin(performance.now() * 0.015) * 0.03 : 0;
  frogHands.position.y = bob;

  if (player.swordCooldown > 0) {
    const t = 1 - player.swordCooldown / 0.35;
    katana.rotation.y = 0.35 - Math.sin(t * Math.PI) * 1.2;
    katana.rotation.x = -0.5 + Math.sin(t * Math.PI) * 0.3;
    player.swordCooldown -= dt;
  } else {
    katana.rotation.set(-0.5, 0.35, 0.2);
  }

  if (chargingBubble && activeChargeVisual) {
    bubbleCharge = Math.min(1.4, bubbleCharge + dt * 0.9);
    const forward = getForward();
    activeChargeVisual.position.copy(player.position).add(forward.clone().multiplyScalar(2 + bubbleCharge * 0.5));
    activeChargeVisual.position.y += 0.15;
    activeChargeVisual.scale.setScalar(0.5 + bubbleCharge * 0.8);
  }
}

function updateEnemies(dt) {
  for (const enemy of enemies) {
    if (!enemy.userData.alive) continue;

    enemy.userData.velocity.multiplyScalar(0.92);
    enemy.position.addScaledVector(enemy.userData.velocity, dt);
    resolveWallCollision(enemy.position, enemy.userData.radius);

    const toPlayer = player.position.clone().sub(enemy.position);
    toPlayer.y = 0;
    if (toPlayer.lengthSq() > 1) {
      enemy.rotation.y = Math.atan2(toPlayer.x, toPlayer.z);
    }
  }
}

function updateBubbles(dt) {
  for (let i = bubbles.length - 1; i >= 0; i -= 1) {
    const bubble = bubbles[i];
    const data = bubble.userData;
    bubble.position.addScaledVector(data.velocity, dt);
    data.life -= dt;

    if (bubble.position.x < worldBounds.minX + data.radius || bubble.position.x > worldBounds.maxX - data.radius) {
      data.velocity.x *= -0.75;
      bubble.position.x = THREE.MathUtils.clamp(bubble.position.x, worldBounds.minX + data.radius, worldBounds.maxX - data.radius);
    }
    if (bubble.position.z < worldBounds.minZ + data.radius || bubble.position.z > worldBounds.maxZ - data.radius) {
      data.velocity.z *= -0.75;
      bubble.position.z = THREE.MathUtils.clamp(bubble.position.z, worldBounds.minZ + data.radius, worldBounds.maxZ - data.radius);
    }

    for (const enemy of enemies) {
      if (!enemy.userData.alive) continue;
      const delta = enemy.position.clone().sub(bubble.position);
      delta.y = 0;
      const minDist = enemy.userData.radius + data.radius;
      if (delta.length() < minDist) {
        const pushDir = delta.normalize();
        enemy.userData.velocity.add(pushDir.multiplyScalar(16 + data.strength * 10));
        data.life = 0;
      }
    }

    if (data.life <= 0) {
      scene.remove(bubble);
      bubble.geometry.dispose();
      bubble.material.dispose();
      bubbles.splice(i, 1);
    }
  }
}

const clock = new THREE.Clock();
function tick() {
  const dt = Math.min(0.033, clock.getDelta());
  updatePlayer(dt);
  updateEnemies(dt);
  updateBubbles(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

tick();

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
