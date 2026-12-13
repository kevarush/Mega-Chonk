import {
  DOOF_REQUIRED_MASS,
  DOOF_TAUNTS,
  FOOD_TIERS,
  GROUND_Y,
  PERSON_TIERS,
  START_MASS,
  WEIGHT_CLASSES,
  WORLD_WIDTH,
} from './constants';
import { soundEngine } from './soundEngine';
import {
  FoodItem,
  GameWorld,
  InputState,
  PersonTierDef,
  TownPerson,
} from './types';

export function massToRadius(mass: number): number {
  const extra = Math.max(0, mass - START_MASS);
  return 26 + Math.pow(extra, 0.72) * 2.35;
}

export function getWeightClassTitle(mass: number): string {
  let title = WEIGHT_CLASSES[0].title;
  for (const wc of WEIGHT_CLASSES) {
    if (mass >= wc.minMass) title = wc.title;
  }
  return title;
}

export function createInitialWorld(phase: 'TITLE_MENU' | 'PLAYING' = 'PLAYING'): GameWorld {
  const world: GameWorld = {
    phase,
    worldWidth: WORLD_WIDTH,
    groundY: GROUND_Y,
    player: {
      x: 260,
      y: GROUND_Y - 26,
      vx: 0,
      vy: 0,
      mass: START_MASS,
      radius: massToRadius(START_MASS),
      facing: 1,
      onGround: true,
      isSlamming: false,
      squashX: 1,
      squashY: 1,
      bellyWobble: 0,
      bellyWobbleVel: 0,
      chompTimer: 0,
      cheeksFullTimer: 0,
      comboCount: 0,
      comboTimer: 0,
      invulnTimer: 0,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
    },
    foods: [],
    people: [],
    projectiles: [],
    doof: {
      x: 2320,
      y: GROUND_Y,
      vx: -65,
      width: 52,
      height: 112,
      requiredMass: DOOF_REQUIRED_MASS,
      facing: -1,
      walkPhase: 0,
      shootCooldown: 2.2,
      tauntText: 'Behold! My DIET-SALAD-INATOR!',
      tauntTimer: 4.0,
      squashed: false,
      squashAnimTimer: 0,
      vulnerable: false,
      inatorRecoil: 0,
    },
    particles: [],
    shockwaves: [],
    callouts: [],
    cameraX: 350,
    cameraY: -120,
    cameraZoom: 1,
    shakeTimer: 0,
    shakeIntensity: 0,
    freezeTimer: 0,
    nextId: 1,
    foodSpawnTimer: 0.4,
    personSpawnTimer: 0.6,
    unlockedFoodIndex: 0,
    unlockedPersonIndex: -1,
    bannerText: phase === 'PLAYING' ? 'Start with Pizza!' : null,
    bannerSubtext: phase === 'PLAYING' ? 'Eat pizza slices to grow fatter and bounce on people' : null,
    bannerTimer: phase === 'PLAYING' ? 3.5 : 0,
    stats: {
      mass: START_MASS,
      bitesTaken: 0,
      peopleStomped: 0,
      maxMultiStomp: 0,
      elapsedSeconds: 0,
      unlockedFoodCount: 1,
      currentTierName: WEIGHT_CLASSES[0].title,
    },
    victorySlowMoTimer: 0,
  };

  // Guarantee starting pizzas right in front of the player
  const starterXs = [410, 560, 740, 940];
  for (let i = 0; i < starterXs.length; i++) {
    world.foods.push(createFoodItem(world, 0, starterXs[i], GROUND_Y - 38 - (i % 2) * 55));
  }

  // Spawn initial crowd of people across the town
  for (let i = 0; i < 12; i++) {
    const tierIdx = i < 5 ? 0 : i < 8 ? 1 : i < 10 ? 2 : 3;
    const px = 480 + i * 145 + Math.random() * 40;
    world.people.push(createPerson(world, PERSON_TIERS[tierIdx], px));
  }

  return world;
}

function createFoodItem(world: GameWorld, tierIdx: number, x: number, y: number): FoodItem {
  const def = FOOD_TIERS[tierIdx];
  return {
    id: world.nextId++,
    kind: def.kind,
    x,
    y,
    vy: 0,
    bobPhase: Math.random() * Math.PI * 2,
    radius: def.radius,
    massGain: def.massGain,
    collected: false,
  };
}

function createPerson(world: GameWorld, def: PersonTierDef, x: number): TownPerson {
  const dir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
  return {
    id: world.nextId++,
    kind: def.kind,
    label: def.label,
    requiredMass: def.requiredMass,
    x,
    y: GROUND_Y,
    vx: dir * def.speed,
    width: def.baseWidth,
    height: def.baseHeight,
    facing: dir,
    walkPhase: Math.random() * Math.PI * 2,
    squashed: false,
    squashedTimer: 0,
    shirtColor: def.shirtColor,
    accentColor: def.accentColor,
    panicking: false,
  };
}

function addCallout(
  world: GameWorld,
  x: number,
  y: number,
  text: string,
  color: string,
  scale = 1
) {
  world.callouts.push({
    id: world.nextId++,
    x,
    y,
    vy: -75,
    text,
    color,
    scale,
    life: 1.15,
    maxLife: 1.15,
  });
}

function spawnBurst(
  world: GameWorld,
  x: number,
  y: number,
  color: string,
  count: number,
  speed = 240,
  shape: 'circle' | 'rect' | 'star' = 'circle'
) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const spd = speed * (0.35 + Math.random() * 0.85);
    world.particles.push({
      x,
      y,
      vx: Math.cos(angle) * spd,
      vy: Math.sin(angle) * spd - 90,
      size: 4 + Math.random() * 6,
      color,
      life: 0.45 + Math.random() * 0.45,
      maxLife: 0.9,
      gravity: 680,
      shape,
      rotation: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 12,
    });
  }
}

export function stepWorld(world: GameWorld, rawDt: number, input: InputState): GameWorld['phase'] {
  if (world.phase !== 'PLAYING') return world.phase;

  const dt = Math.min(0.033, rawDt);

  // Hit-stop / comic impact freeze frame
  if (world.freezeTimer > 0) {
    world.freezeTimer -= dt;
    updateParticlesAndCallouts(world, dt * 0.25);
    return world.phase;
  }

  // Victory celebration slow-motion before modal opens
  if (world.doof.squashed) {
    world.victorySlowMoTimer -= dt;
    world.doof.squashAnimTimer += dt;
    updateParticlesAndCallouts(world, dt * 0.65);
    updateCamera(world, dt);
    if (world.victorySlowMoTimer <= 0) {
      world.phase = 'VICTORY';
    }
    return world.phase;
  }

  world.stats.elapsedSeconds += dt;

  const p = world.player;
  const fatRatio = Math.min(1, (p.mass - START_MASS) / (DOOF_REQUIRED_MASS - START_MASS));

  // Timers
  if (p.chompTimer > 0) p.chompTimer -= dt;
  if (p.cheeksFullTimer > 0) p.cheeksFullTimer -= dt;
  if (p.invulnTimer > 0) p.invulnTimer -= dt;
  if (p.comboTimer > 0) {
    p.comboTimer -= dt;
    if (p.comboTimer <= 0) p.comboCount = 0;
  }
  if (world.bannerTimer > 0) {
    world.bannerTimer -= dt;
    if (world.bannerTimer <= 0) {
      world.bannerText = null;
      world.bannerSubtext = null;
    }
  }
  if (world.shakeTimer > 0) world.shakeTimer -= dt;

  // Input buffering & coyote time
  if (input.jumpPressed) {
    p.jumpBufferTimer = 0.14;
  } else if (p.jumpBufferTimer > 0) {
    p.jumpBufferTimer -= dt;
  }

  if (p.onGround) {
    p.coyoteTimer = 0.11;
  } else if (p.coyoteTimer > 0) {
    p.coyoteTimer -= dt;
  }

  // Horizontal physics movement (momentum + fat-scaled agility)
  const maxSpeed = 430 + fatRatio * 75; // Slightly faster top roll/lumber as you grow huge!
  const accel = p.onGround ? 2350 : 1450;
  const friction = p.onGround ? 1800 : 280;

  if (input.left && !input.right) {
    p.vx -= accel * dt;
    p.facing = -1;
  } else if (input.right && !input.left) {
    p.vx += accel * dt;
    p.facing = 1;
  } else {
    if (Math.abs(p.vx) <= friction * dt) {
      p.vx = 0;
    } else {
      p.vx -= Math.sign(p.vx) * friction * dt;
    }
  }
  p.vx = Math.max(-maxSpeed, Math.min(maxSpeed, p.vx));

  // Jump trigger
  if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0) {
    const jumpVel = -(690 + fatRatio * 130);
    p.vy = jumpVel;
    p.onGround = false;
    p.isSlamming = false;
    p.coyoteTimer = 0;
    p.jumpBufferTimer = 0;
    p.squashX = 0.78;
    p.squashY = 1.26;
    p.bellyWobbleVel += 12;
    soundEngine.playJump(fatRatio);
    spawnBurst(world, p.x, GROUND_Y, '#E2E8F0', 6, 130);
  }

  // Variable jump height release
  if (!input.jumpHeld && p.vy < -240 && !p.isSlamming) {
    p.vy += 1700 * dt;
  }

  // Mid-air Belly Slam!
  if (input.slamPressed && !p.onGround && !p.isSlamming) {
    p.isSlamming = true;
    p.vy = Math.max(p.vy, 1180 + fatRatio * 260);
    p.squashX = 1.24;
    p.squashY = 0.8;
    p.bellyWobbleVel -= 18;
    soundEngine.playSlamStart();
  }

  // Gravity
  const gravity = 1650 + fatRatio * 260;
  p.vy += gravity * dt;

  // Integrate position
  p.x += p.vx * dt;
  p.y += p.vy * dt;

  // World horizontal boundaries
  const minX = p.radius + 20;
  const maxX = world.worldWidth - p.radius - 20;
  if (p.x < minX) {
    p.x = minX;
    p.vx = Math.abs(p.vx) * 0.4;
  } else if (p.x > maxX) {
    p.x = maxX;
    p.vx = -Math.abs(p.vx) * 0.4;
  }

  // Ground collision & Belly Slam shockwave
  const targetGroundPlayerY = world.groundY - p.radius;
  if (p.y >= targetGroundPlayerY) {
    const impactSpeed = p.vy;
    p.y = targetGroundPlayerY;
    p.vy = 0;

    if (!p.onGround) {
      p.onGround = true;
      const wasSlamming = p.isSlamming;
      p.isSlamming = false;

      if (wasSlamming || impactSpeed > 520) {
        const squashAmt = wasSlamming ? 0.36 : Math.min(0.24, impactSpeed / 3200);
        p.squashX = 1 + squashAmt * 1.25;
        p.squashY = 1 - squashAmt;
        p.bellyWobbleVel += wasSlamming ? 38 : 18;

        soundEngine.playGroundThud(fatRatio, wasSlamming);

        if (wasSlamming) {
          world.shakeTimer = 0.24;
          world.shakeIntensity = 8 + fatRatio * 14;
          const waveRadius = p.radius * (2.15 + fatRatio * 0.8);
          world.shockwaves.push({
            x: p.x,
            y: world.groundY,
            radius: p.radius * 0.7,
            maxRadius: waveRadius,
            alpha: 0.9,
            color: '#F59E0B',
          });
          spawnBurst(world, p.x, world.groundY, '#FDE68A', 14 + Math.floor(fatRatio * 14), 320);
          // Shockwave AoE stomps nearby eligible people!
          checkShockwaveStomp(world, p.x, waveRadius);
        }
      }
    }
  } else {
    p.onGround = false;
  }

  // Spring-damper physics for squash/stretch & belly wobble
  p.squashX += (1 - p.squashX) * Math.min(1, dt * 13);
  p.squashY += (1 - p.squashY) * Math.min(1, dt * 13);

  const springK = 140;
  const damping = 9.5;
  const wobbleAccel = -springK * p.bellyWobble - damping * p.bellyWobbleVel;
  p.bellyWobbleVel += wobbleAccel * dt;
  p.bellyWobble += p.bellyWobbleVel * dt;

  // Check Food collection
  handleFoodCollisions(world, dt);

  // Update & collide Town People
  handlePeople(world, dt);

  // Update & collide Dr. Heinz Doofenshmirtz
  handleDoofenshmirtz(world, dt);

  // Update Diet-Salad projectiles
  handleProjectiles(world, dt);

  // Spawners
  handleSpawners(world, dt);

  // Particles, shockwaves, callouts
  updateParticlesAndCallouts(world, dt);

  // Sync HUD stats
  world.stats.mass = p.mass;
  world.stats.currentTierName = getWeightClassTitle(p.mass);
  world.stats.unlockedFoodCount = world.unlockedFoodIndex + 1;

  // Camera tracking + dynamic zoom-out as player gets huge
  updateCamera(world, dt);
  return world.phase;
}

function checkShockwaveStomp(world: GameWorld, centerX: number, waveRadius: number) {
  let stompedThisWave = 0;
  for (const person of world.people) {
    if (person.squashed) continue;
    const dist = Math.abs(person.x - centerX);
    if (dist <= waveRadius && world.player.mass >= person.requiredMass) {
      squashPerson(world, person, true);
      stompedThisWave++;
    }
  }
  if (stompedThisWave >= 2) {
    world.stats.maxMultiStomp = Math.max(world.stats.maxMultiStomp, stompedThisWave);
    soundEngine.playMultiStomp(stompedThisWave);
    addCallout(
      world,
      centerX,
      world.player.y - world.player.radius - 50,
      `${stompedThisWave}x MEGA PANCAKE!`,
      '#FDE047',
      1.35
    );
  }
}

function squashPerson(world: GameWorld, person: TownPerson, fromShockwave = false) {
  person.squashed = true;
  person.squashedTimer = 1.6;
  world.stats.peopleStomped += 1;
  world.player.comboCount += 1;
  world.player.comboTimer = 2.4;

  // Stomping gives a tiny bit of extra victory mass too!
  applyMassGain(world, 0.8);

  if (!fromShockwave) {
    soundEngine.playStomp(world.player.comboCount);
  }

  spawnBurst(world, person.x, world.groundY - 12, person.shirtColor, 10, 220, 'star');
  addCallout(
    world,
    person.x,
    world.groundY - person.height - 16,
    world.player.comboCount > 1 ? `SQUISH x${world.player.comboCount}!` : 'SQUISH!',
    '#34D399',
    1.1
  );
}

function applyMassGain(world: GameWorld, gain: number) {
  const p = world.player;
  const oldRadius = p.radius;
  p.mass = Math.min(340, p.mass + gain);
  p.radius = massToRadius(p.mass);
  // Keep feet planted on ground if standing
  if (p.onGround) {
    p.y = world.groundY - p.radius;
  } else {
    p.y -= (p.radius - oldRadius) * 0.5;
  }

  // Check if new Food tier unlocked!
  for (let i = FOOD_TIERS.length - 1; i >= 0; i--) {
    if (p.mass >= FOOD_TIERS[i].unlockMass && i > world.unlockedFoodIndex) {
      world.unlockedFoodIndex = i;
      const unlockedFood = FOOD_TIERS[i];
      soundEngine.playTierUnlock();
      world.bannerText = `New Food: ${unlockedFood.name}!`;
      world.bannerSubtext = `Weight Class: ${getWeightClassTitle(p.mass)}`;
      world.bannerTimer = 3.2;

      // Immediately drop 2 of the newly unlocked food nearby so the player sees it right away!
      const aheadX = Math.max(120, Math.min(WORLD_WIDTH - 140, p.x + p.facing * 180));
      world.foods.push(createFoodItem(world, i, aheadX, world.groundY - 50));
      world.foods.push(createFoodItem(world, i, Math.max(100, p.x - p.facing * 200), world.groundY - 95));
      break;
    }
  }

  // Check if new Person tier became stomp-able!
  for (let i = PERSON_TIERS.length - 1; i >= 0; i--) {
    if (p.mass >= PERSON_TIERS[i].requiredMass && i > world.unlockedPersonIndex) {
      world.unlockedPersonIndex = i;
      addCallout(
        world,
        p.x,
        p.y - p.radius - 45,
        `Can now stomp ${PERSON_TIERS[i].label}s!`,
        '#FBBF24',
        1.15
      );
      break;
    }
  }

  // Check if Doofenshmirtz just became vulnerable!
  if (p.mass >= DOOF_REQUIRED_MASS && !world.doof.vulnerable) {
    world.doof.vulnerable = true;
    world.doof.tauntText = 'WAIT NO! YOU ARE TOO BIG! STAY BACK!';
    world.doof.tauntTimer = 5.0;
    soundEngine.playTierUnlock();
    soundEngine.playDoofTaunt();
    world.bannerText = 'MEGA-CHONK READY!';
    world.bannerSubtext = 'Find and jump on Dr. Heinz Doofenshmirtz!';
    world.bannerTimer = 4.5;
  }
}

function handleFoodCollisions(world: GameWorld, dt: number) {
  const p = world.player;
  for (const food of world.foods) {
    if (food.collected) continue;
    food.bobPhase += dt * 3.8;

    const dx = p.x - food.x;
    const dy = p.y - (food.y + Math.sin(food.bobPhase) * 6);
    const hitDist = p.radius + food.radius + 8;
    if (dx * dx + dy * dy <= hitDist * hitDist) {
      food.collected = true;
      world.stats.bitesTaken += 1;
      p.chompTimer = 0.28;
      p.cheeksFullTimer = 0.65;
      p.bellyWobbleVel += 22;
      p.squashX = 1.18;
      p.squashY = 0.88;

      const foodDef = FOOD_TIERS.find((f) => f.kind === food.kind) || FOOD_TIERS[0];
      const foodTierIdx = FOOD_TIERS.indexOf(foodDef);

      applyMassGain(world, food.massGain);
      soundEngine.playEat(foodTierIdx);
      if (world.stats.bitesTaken % 5 === 0) {
        soundEngine.playBurp();
      }

      spawnBurst(world, food.x, food.y, foodDef.colorPrimary, 12, 220, 'circle');
      addCallout(
        world,
        food.x,
        food.y - 24,
        `+${food.massGain.toFixed(1)} kg!`,
        '#FDE047',
        1.05
      );
    }
  }
  world.foods = world.foods.filter((f) => !f.collected);
}

function handlePeople(world: GameWorld, dt: number) {
  const p = world.player;
  let stompedThisFrame = 0;

  for (const person of world.people) {
    if (person.squashed) {
      person.squashedTimer -= dt;
      continue;
    }

    // Panic if player is huge and nearby!
    const distToPlayer = Math.abs(person.x - p.x);
    const canBeStomped = p.mass >= person.requiredMass;
    person.panicking = canBeStomped && distToPlayer < 260 + p.radius;

    if (person.panicking) {
      const fleeDir: 1 | -1 = person.x >= p.x ? 1 : -1;
      person.facing = fleeDir;
      person.vx = fleeDir * (Math.abs(person.vx) || 110);
      person.x += person.vx * 1.45 * dt;
      person.walkPhase += dt * 15;
    } else {
      person.x += person.vx * dt;
      person.walkPhase += dt * 8;
    }

    // Keep people inside street bounds (away from Doof's immediate tower corner slightly)
    if (person.x < 70) {
      person.x = 70;
      person.vx = Math.abs(person.vx);
      person.facing = 1;
    } else if (person.x > world.worldWidth - 180) {
      person.x = world.worldWidth - 180;
      person.vx = -Math.abs(person.vx);
      person.facing = -1;
    }

    // Circle-vs-Box collision with player
    const boxLeft = person.x - person.width / 2;
    const boxRight = person.x + person.width / 2;
    const boxTop = person.y - person.height;
    const boxBottom = person.y;

    const closestX = Math.max(boxLeft, Math.min(p.x, boxRight));
    const closestY = Math.max(boxTop, Math.min(p.y, boxBottom));
    const dx = p.x - closestX;
    const dy = p.y - closestY;

    if (dx * dx + dy * dy <= p.radius * p.radius) {
      const playerBottom = p.y + p.radius;
      const comingFromAbove = p.vy > 40 && playerBottom - p.vy * dt <= boxTop + person.height * 0.55;

      if (comingFromAbove || p.isSlamming) {
        if (canBeStomped) {
          squashPerson(world, person);
          stompedThisFrame++;
          // Elastic bounce upward off their head!
          if (!p.isSlamming) {
            p.vy = -(640 + Math.min(200, p.comboCount * 28));
            p.squashX = 0.82;
            p.squashY = 1.24;
            p.bellyWobbleVel += 24;
          }
        } else {
          // Too skinny! Comical boink off their head
          p.vy = -440;
          p.vx = (p.x < person.x ? -1 : 1) * 260;
          p.isSlamming = false;
          p.bellyWobbleVel += 18;
          soundEngine.playRejected();
          addCallout(
            world,
            person.x,
            boxTop - 20,
            `Need ${person.requiredMass} kg!`,
            '#FB7185',
            1.0
          );
        }
      } else if (canBeStomped && p.mass >= person.requiredMass * 1.35 && Math.abs(p.vx) > 210) {
        // Huge belly bump knocks them flat too!
        squashPerson(world, person);
        stompedThisFrame++;
      } else {
        // Gentle horizontal bump
        const pushDir = p.x < person.x ? -1 : 1;
        p.vx = pushDir * 170;
      }
    }
  }

  if (stompedThisFrame >= 2) {
    world.stats.maxMultiStomp = Math.max(world.stats.maxMultiStomp, stompedThisFrame);
    soundEngine.playMultiStomp(stompedThisFrame);
    addCallout(
      world,
      p.x,
      p.y - p.radius - 45,
      `${stompedThisFrame}x MULTI-STOMP!`,
      '#FDE047',
      1.3
    );
  }

  world.people = world.people.filter((person) => !person.squashed || person.squashedTimer > 0);
}

function handleDoofenshmirtz(world: GameWorld, dt: number) {
  const doof = world.doof;
  const p = world.player;

  if (doof.squashed) return;

  if (doof.inatorRecoil > 0) doof.inatorRecoil = Math.max(0, doof.inatorRecoil - dt * 5);

  // Patrol Evil Plaza on the right side (x: 1950 to 2600)
  const patrolSpeed = doof.vulnerable ? 130 : 72;
  if (doof.vulnerable) {
    // Runs frantically away from the giant chonk!
    const awayDir: 1 | -1 = doof.x >= p.x ? 1 : -1;
    doof.facing = awayDir;
    doof.vx = awayDir * patrolSpeed;
    // Bounce off right wall so player can corner him!
    if (doof.x > world.worldWidth - 130) {
      doof.x = world.worldWidth - 130;
      doof.vx = -patrolSpeed;
      doof.facing = -1;
    } else if (doof.x < 1750) {
      doof.x = 1750;
      doof.vx = patrolSpeed;
      doof.facing = 1;
    }
  } else {
    doof.x += doof.vx * dt;
    if (doof.x < 1920) {
      doof.x = 1920;
      doof.vx = patrolSpeed;
      doof.facing = 1;
    } else if (doof.x > world.worldWidth - 140) {
      doof.x = world.worldWidth - 140;
      doof.vx = -patrolSpeed;
      doof.facing = -1;
    }
  }
  if (doof.vulnerable) {
    doof.x += doof.vx * dt;
    doof.x = Math.max(1750, Math.min(world.worldWidth - 120, doof.x));
  }

  doof.walkPhase += dt * (doof.vulnerable ? 13 : 6);

  // Periodic funny taunts
  doof.tauntTimer -= dt;
  if (doof.tauntTimer <= 0) {
    doof.tauntTimer = 5.5 + Math.random() * 2.5;
    doof.tauntText = doof.vulnerable
      ? 'CURSE YOU, ROUND PERSON! STAY OFF MY COAT!'
      : DOOF_TAUNTS[Math.floor(Math.random() * DOOF_TAUNTS.length)];
    if (Math.abs(p.x - doof.x) < 1100) {
      soundEngine.playDoofTaunt();
    }
  }

  // Shoot Diet-Salad-Inator projectiles when player gets within range
  doof.shootCooldown -= dt;
  const distToPlayer = Math.abs(p.x - doof.x);
  if (doof.shootCooldown <= 0 && distToPlayer < 1200) {
    doof.shootCooldown = doof.vulnerable ? 1.7 : 2.5;
    doof.inatorRecoil = 1;
    const dir = p.x < doof.x ? -1 : 1;
    doof.facing = dir;
    const isBroccoli = Math.random() > 0.45;
    world.projectiles.push({
      id: world.nextId++,
      x: doof.x + dir * 36,
      y: world.groundY - 72,
      vx: dir * (isBroccoli ? 340 : 420),
      vy: isBroccoli ? -280 : -60,
      radius: isBroccoli ? 16 : 12,
      rotation: 0,
      kind: isBroccoli ? 'broccoli' : 'beam',
    });
  }

  // Boss Collision Check!
  const boxLeft = doof.x - doof.width / 2;
  const boxRight = doof.x + doof.width / 2;
  const boxTop = doof.y - doof.height;
  const boxBottom = doof.y;

  const closestX = Math.max(boxLeft, Math.min(p.x, boxRight));
  const closestY = Math.max(boxTop, Math.min(p.y, boxBottom));
  const dx = p.x - closestX;
  const dy = p.y - closestY;

  if (dx * dx + dy * dy <= p.radius * p.radius) {
    const playerBottom = p.y + p.radius;
    const fromAbove = p.vy > 20 && playerBottom - p.vy * dt <= boxTop + doof.height * 0.6;

    if (doof.vulnerable && (fromAbove || p.isSlamming || Math.abs(p.vy) > 120)) {
      // VICTORY! DOOFENSHMIRTZ PANCAKED!
      doof.squashed = true;
      doof.tauntText = 'CURSE YOUUUUUU!!';
      doof.tauntTimer = 99;
      world.victorySlowMoTimer = 1.65;
      world.freezeTimer = 0.22;
      world.shakeTimer = 0.55;
      world.shakeIntensity = 20;

      p.vy = -520;
      p.isSlamming = false;
      p.bellyWobbleVel += 45;
      p.squashX = 1.38;
      p.squashY = 0.68;

      world.shockwaves.push({
        x: doof.x,
        y: world.groundY,
        radius: 30,
        maxRadius: 360,
        alpha: 1,
        color: '#A855F7',
      });
      spawnBurst(world, doof.x, world.groundY - 40, '#A855F7', 28, 420, 'star');
      spawnBurst(world, doof.x, world.groundY - 40, '#FDE047', 24, 380, 'rect');
      addCallout(world, doof.x, boxTop - 40, 'CURSE YOUUUU!!', '#C084FC', 1.75);
      soundEngine.playVictory();
    } else {
      // Not fat enough yet OR bumped from side
      p.vy = -560;
      p.vx = (p.x < doof.x ? -1 : 1) * 380;
      p.isSlamming = false;
      p.bellyWobbleVel += 22;
      soundEngine.playRejected();
      if (!doof.vulnerable) {
        addCallout(
          world,
          doof.x,
          boxTop - 30,
          `Need ${DOOF_REQUIRED_MASS} kg!`,
          '#FB7185',
          1.25
        );
        doof.tauntText = `Hah! Only ${Math.round(p.mass)} kg? Eat more first!`;
        doof.tauntTimer = 3.5;
      }
    }
  }
}

function handleProjectiles(world: GameWorld, dt: number) {
  const p = world.player;
  for (const proj of world.projectiles) {
    proj.x += proj.vx * dt;
    proj.y += proj.vy * dt;
    if (proj.kind === 'broccoli') {
      proj.vy += 490 * dt;
      proj.rotation += dt * 7;
    }

    // Remove off-world or ground-hit
    if (proj.x < 0 || proj.x > world.worldWidth || proj.y > world.groundY) {
      proj.radius = -1;
      continue;
    }

    // Player collision (Belly Slam deflects projectiles!)
    const dx = p.x - proj.x;
    const dy = p.y - proj.y;
    const rSum = p.radius + proj.radius;
    if (dx * dx + dy * dy <= rSum * rSum) {
      if (p.isSlamming) {
        // Deflected!
        proj.radius = -1;
        spawnBurst(world, proj.x, proj.y, '#4ADE80', 8, 220);
        addCallout(world, proj.x, proj.y - 16, 'DEFLECTED!', '#4ADE80', 0.95);
      } else if (p.invulnTimer <= 0) {
        proj.radius = -1;
        p.invulnTimer = 0.85;
        const loss = Math.min(3.5, Math.max(0, p.mass - START_MASS));
        if (loss > 0) {
          p.mass -= loss;
          p.radius = massToRadius(p.mass);
          if (p.onGround) p.y = world.groundY - p.radius;
          // Re-check vulnerability if dropped below 200
          if (p.mass < DOOF_REQUIRED_MASS) {
            world.doof.vulnerable = false;
          }
        }
        p.vx = Math.sign(proj.vx) * 240;
        p.bellyWobbleVel -= 22;
        soundEngine.playSaladHit();
        spawnBurst(world, proj.x, proj.y, '#22C55E', 10, 200);
        addCallout(
          world,
          p.x,
          p.y - p.radius - 16,
          loss > 0 ? `EWW SALAD! -${loss.toFixed(1)} kg` : 'EWW BROCCOLI!',
          '#4ADE80',
          1.05
        );
      }
    }
  }
  world.projectiles = world.projectiles.filter((pr) => pr.radius > 0);
}

function handleSpawners(world: GameWorld, dt: number) {
  // Spawn foods from unlocked tiers (bias toward highest unlocked tier!)
  world.foodSpawnTimer -= dt;
  if (world.foodSpawnTimer <= 0 && world.foods.length < 15) {
    world.foodSpawnTimer = 1.15;
    const maxTier = world.unlockedFoodIndex;
    let chosenTier = maxTier;
    if (maxTier > 0 && Math.random() < 0.35) {
      chosenTier = Math.floor(Math.random() * maxTier);
    }
    const spawnX = 110 + Math.random() * (world.worldWidth - 260);
    const spawnY = world.groundY - 40 - Math.random() * 145;
    world.foods.push(createFoodItem(world, chosenTier, spawnX, spawnY));
  }

  // Keep crowd populated with appropriate weight classes
  world.personSpawnTimer -= dt;
  if (world.personSpawnTimer <= 0 && world.people.length < 14) {
    world.personSpawnTimer = 1.4;
    const maxAvailable = Math.min(PERSON_TIERS.length - 1, Math.max(1, world.unlockedPersonIndex + 1));
    const minAvailable = Math.max(0, maxAvailable - 2);
    const tierIdx = minAvailable + Math.floor(Math.random() * (maxAvailable - minAvailable + 1));
    const spawnX = Math.random() > 0.5 ? 120 + Math.random() * 400 : 1200 + Math.random() * 900;
    world.people.push(createPerson(world, PERSON_TIERS[tierIdx], spawnX));
  }
}

function updateParticlesAndCallouts(world: GameWorld, dt: number) {
  for (const pt of world.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += pt.gravity * dt;
    pt.rotation += pt.vRot * dt;
    pt.life -= dt;
    if (pt.y > world.groundY) {
      pt.y = world.groundY;
      pt.vy = -Math.abs(pt.vy) * 0.35;
    }
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);

  for (const sw of world.shockwaves) {
    sw.radius += (sw.maxRadius - sw.radius) * Math.min(1, dt * 11);
    sw.alpha -= dt * 2.5;
  }
  world.shockwaves = world.shockwaves.filter((sw) => sw.alpha > 0.02);

  for (const c of world.callouts) {
    c.y += c.vy * dt;
    c.vy *= 0.94;
    c.life -= dt;
  }
  world.callouts = world.callouts.filter((c) => c.life > 0);
}

function updateCamera(world: GameWorld, dt: number) {
  const p = world.player;
  const fatRatio = Math.min(1, (p.mass - START_MASS) / (DOOF_REQUIRED_MASS - START_MASS));
  const targetZoom = 1.0 - fatRatio * 0.28; // Smoothly zoom out as you become gigantic!
  const targetX = p.x + p.vx * 0.16;
  const targetY = p.y - 60 - fatRatio * 40;

  world.cameraZoom += (targetZoom - world.cameraZoom) * Math.min(1, dt * 4);
  world.cameraX += (targetX - world.cameraX) * Math.min(1, dt * 6);
  world.cameraY += (targetY - world.cameraY) * Math.min(1, dt * 5);
}
