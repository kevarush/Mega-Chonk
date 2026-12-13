import { FoodDef, PersonTierDef } from './types';

export const WORLD_WIDTH = 2800;
export const GROUND_Y = 0; // Y = 0 is street level; negative Y is up in the air!

export const START_MASS = 55;
export const DOOF_REQUIRED_MASS = 200;

export const FOOD_TIERS: FoodDef[] = [
  {
    kind: 'pizza',
    name: 'Pepperoni Pizza',
    unlockMass: 55,
    massGain: 3.8,
    radius: 22,
    colorPrimary: '#F59E0B',
    colorSecondary: '#DC2626',
  },
  {
    kind: 'burger',
    name: 'Double Cheeseburger',
    unlockMass: 70,
    massGain: 5.5,
    radius: 24,
    colorPrimary: '#D97706',
    colorSecondary: '#16A34A',
  },
  {
    kind: 'donut',
    name: 'Frosted Sprinkles Donut',
    unlockMass: 92,
    massGain: 7.5,
    radius: 24,
    colorPrimary: '#F472B6',
    colorSecondary: '#FDE047',
  },
  {
    kind: 'taco',
    name: 'Mega Loaded Taco',
    unlockMass: 118,
    massGain: 10.0,
    radius: 26,
    colorPrimary: '#FBBF24',
    colorSecondary: '#EF4444',
  },
  {
    kind: 'cake',
    name: 'Triple Sundae Cake',
    unlockMass: 148,
    massGain: 13.5,
    radius: 28,
    colorPrimary: '#A855F7',
    colorSecondary: '#F43F5E',
  },
  {
    kind: 'feast',
    name: 'Golden Feast Platter',
    unlockMass: 182,
    massGain: 17.0,
    radius: 31,
    colorPrimary: '#EAB308',
    colorSecondary: '#B45309',
  },
];

export const PERSON_TIERS: PersonTierDef[] = [
  {
    kind: 'skater',
    label: 'Skater Kid',
    requiredMass: 58,
    baseWidth: 26,
    baseHeight: 46,
    speed: 115,
    shirtColor: '#38BDF8',
    accentColor: '#0284C7',
  },
  {
    kind: 'jogger',
    label: 'Espresso Jogger',
    requiredMass: 72,
    baseWidth: 30,
    baseHeight: 54,
    speed: 145,
    shirtColor: '#34D399',
    accentColor: '#059669',
  },
  {
    kind: 'guard',
    label: 'Mall Security',
    requiredMass: 94,
    baseWidth: 38,
    baseHeight: 60,
    speed: 90,
    shirtColor: '#60A5FA',
    accentColor: '#1E3A8A',
  },
  {
    kind: 'bodybuilder',
    label: 'Gym Titan',
    requiredMass: 120,
    baseWidth: 48,
    baseHeight: 68,
    speed: 82,
    shirtColor: '#F97316',
    accentColor: '#9A3412',
  },
  {
    kind: 'agent',
    label: 'Riot Enforcer',
    requiredMass: 150,
    baseWidth: 52,
    baseHeight: 74,
    speed: 105,
    shirtColor: '#64748B',
    accentColor: '#1E293B',
  },
];

export const WEIGHT_CLASSES = [
  { minMass: 55, title: 'Skinny Slice' },
  { minMass: 58, title: 'Pizza Nibbler' },
  { minMass: 72, title: 'Burger Bouncer' },
  { minMass: 94, title: 'Donut Roller' },
  { minMass: 120, title: 'Taco Unit' },
  { minMass: 150, title: 'Cake Colossus' },
  { minMass: 200, title: 'Mega-Chonk Supreme' },
];

export const DOOF_TAUNTS = [
  'Behold! My DIET-SALAD-INATOR!',
  'Put down the pizza, you round menace!',
  'Hey! That is WAY above the Tri-State weight limit!',
  'Stop bouncing! You are rattling my Evil Tower!',
  'Why is every bite making you BIGGER?!',
  'Wait—I did not build an Anti-Belly-Inator!',
];

export const BEST_RECORDS_STORAGE_KEY = 'belly_bounce_doof_records_v1';
