export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'VICTORY';

export type FoodKind =
  | 'pizza'
  | 'burger'
  | 'donut'
  | 'taco'
  | 'cake'
  | 'feast';

export interface FoodDef {
  kind: FoodKind;
  name: string;
  unlockMass: number;
  massGain: number;
  radius: number;
  colorPrimary: string;
  colorSecondary: string;
}

export type PersonKind =
  | 'skater'
  | 'jogger'
  | 'guard'
  | 'bodybuilder'
  | 'agent';

export interface PersonTierDef {
  kind: PersonKind;
  label: string;
  requiredMass: number;
  baseWidth: number;
  baseHeight: number;
  speed: number;
  shirtColor: string;
  accentColor: string;
}

export interface PlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  mass: number; // starts at 55 kg, target 200+ kg
  radius: number; // visual/hitbox belly radius
  facing: 1 | -1;
  onGround: boolean;
  isSlamming: boolean;
  // Spring-damper physics for hilarious belly jiggle & squash/stretch
  squashX: number;
  squashY: number;
  bellyWobble: number;
  bellyWobbleVel: number;
  chompTimer: number;
  cheeksFullTimer: number;
  comboCount: number;
  comboTimer: number;
  invulnTimer: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
}

export interface FoodItem {
  id: number;
  kind: FoodKind;
  x: number;
  y: number;
  vy: number;
  bobPhase: number;
  radius: number;
  massGain: number;
  collected: boolean;
}

export interface TownPerson {
  id: number;
  kind: PersonKind;
  label: string;
  requiredMass: number;
  x: number;
  y: number;
  vx: number;
  width: number;
  height: number;
  facing: 1 | -1;
  walkPhase: number;
  squashed: boolean;
  squashedTimer: number; // counts down after being pancaked
  shirtColor: string;
  accentColor: string;
  panicking: boolean;
}

export interface SaladProjectile {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  rotation: number;
  kind: 'broccoli' | 'beam';
}

export interface DoofenshmirtzBoss {
  x: number;
  y: number;
  vx: number;
  width: number;
  height: number;
  requiredMass: number;
  facing: 1 | -1;
  walkPhase: number;
  shootCooldown: number;
  tauntText: string;
  tauntTimer: number;
  squashed: boolean;
  squashAnimTimer: number;
  vulnerable: boolean;
  inatorRecoil: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
  gravity: number;
  shape: 'circle' | 'rect' | 'star';
  rotation: number;
  vRot: number;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
}

export interface FloatingCallout {
  id: number;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  scale: number;
  life: number;
  maxLife: number;
}

export interface InputState {
  left: boolean;
  right: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  slamPressed: boolean;
}

export interface RunStats {
  mass: number;
  bitesTaken: number;
  peopleStomped: number;
  maxMultiStomp: number;
  elapsedSeconds: number;
  unlockedFoodCount: number;
  currentTierName: string;
}

export interface BestRecords {
  fastestVictorySec: number | null;
  mostPeopleStomped: number;
  heaviestMass: number;
}

export interface GameWorld {
  phase: GamePhase;
  worldWidth: number;
  groundY: number;
  player: PlayerState;
  foods: FoodItem[];
  people: TownPerson[];
  projectiles: SaladProjectile[];
  doof: DoofenshmirtzBoss;
  particles: Particle[];
  shockwaves: Shockwave[];
  callouts: FloatingCallout[];
  cameraX: number;
  cameraY: number;
  cameraZoom: number;
  shakeTimer: number;
  shakeIntensity: number;
  freezeTimer: number;
  nextId: number;
  foodSpawnTimer: number;
  personSpawnTimer: number;
  unlockedFoodIndex: number;
  unlockedPersonIndex: number;
  bannerText: string | null;
  bannerSubtext: string | null;
  bannerTimer: number;
  stats: RunStats;
  victorySlowMoTimer: number;
}
