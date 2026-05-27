/* Game-wide constants and asset paths.
   Hex-only game, warrior + archer units. */

export const W = 1400;
export const H = 900;

export const OWNER = { NONE: 0, PLAYER: 1, AI: 2 };

export const COLORS = {
  bg: 0x0e1019, grid: 0x1a1d2a,
  line: 0x252838, lineHi: 0x3a6aaa,
  none: 0x3a3e4c, noneHi: 0x55596a,
  player: 0x388cff, playerHi: 0x5eaaff,
  ai: 0xff4646, aiHi: 0xff6b6b,
  select: 0xffd866,
  textDark: 0x0e1019, textLight: 0xd8dce6
};

export const TERRAIN = {
  plains:   { name: 'Plains',   def: 0, fill: 0x5a8a4a },
  forest:   { name: 'Forest',   def: 2, fill: 0x2a7a30 },
  mountain: { name: 'Mountain', def: 3, fill: 0x7a7a9a },
  swamp:    { name: 'Swamp',    def: 1, fill: 0x7a8844 }
};

export const TEXTURE_PATHS = {
  plains:   ['/field textures/basic field.png'],
  forest:   ['/forest textures/forest ground layer.png', '/forest textures/trees layer 2.png'],
  mountain: ['/mountain textures/lowermountain.png', '/mountain textures/mountain peak.png'],
  swamp:    ['/swamp textures/swamp texture.png']
};

export const WARRIOR_PATHS = {
  player: '/blue team warrior.png',
  ai:     '/red team warrior.png',
  none:   '/neutral npc.png'
};

export const ARCHER_PATHS = {
  player: '/blue team archer.png',
  ai:     '/red team archer.png',
  none:   '/neutral npc.png'
};

export const CASTLE_PATHS = {
  player: '/l3uildings/Castle_l3lue.png',
  ai:     '/l3uildings/Castle_Red.png'
};

export const CASTLE_DEF = 5;
export const CASTLE_BUILD_COST = 10;
export const CASTLE_REQUIRED = 16;

/* archer recruitment at a castle: 2 warriors = 1 archer, free action */
export const ARCHER_RECRUIT_RATIO = 2;

/* hard stack cap per hex (warriors + archers) */
export const MAX_UNITS_PER_HEX = 16;

/* per-player castle cap */
export const MAX_CASTLES_PER_PLAYER = 3;

/* sprite layout positions within a hex for 1-8 unit slots */
export const UNIT_LAYOUT = [
  [[0,-2]],
  [[-12,-2],[12,-2]],
  [[0,-14],[-12,6],[12,6]],
  [[-12,-12],[12,-12],[-12,8],[12,8]],
  [[0,-20],[-16,-4],[16,-4],[-10,14],[10,14]],
  [[-14,-18],[14,-18],[-14,-2],[14,-2],[-14,14],[14,14]],
  [[0,-24],[-16,-8],[16,-8],[-16,8],[16,8],[-10,22],[10,22]],
  [[-14,-22],[14,-22],[-14,-6],[14,-6],[-14,10],[14,10],[-14,26],[14,26]]
];

export const HEX_SIZE = 75;
export const HEX_RADIUS = 3;
export const HEX_CENTER_X = 700;
export const HEX_CENTER_Y = 450;
