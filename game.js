const screenw = 426;
const screenh = 240;
const halfh = screenh >> 1;
const texsize = 64;
const texmask = texsize - 1;
const fovplane = 0.88;
const maxfogdist = 14.0;
const minshade = 0.12;
const movespeed = 3.2;
const sprintmult = 1.45;
const turnspeed = 2.3;
const mousesens = 0.0032;
const playerrad = 0.24;

const canvas = document.getElementById('gamecanvas');
const ctx = canvas.getContext('2d', { alpha: false });
const loadoverlay = document.getElementById('loadoverlay');
const loadstatus = document.getElementById('loadstatus');
const loadbar = document.getElementById('loadbar');
const startbtn = document.getElementById('startbtn');

canvas.width = screenw;
canvas.height = screenh;
ctx.imageSmoothingEnabled = false;

const testworld = {
  floorkey: 'floorhangar',
  ceilkey: 'ceilhangar',
  grid: [
    [1, 1, 1, 1, 1, 2, 2, 2, 2, 1],
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 2],
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 2],
    [1, 0, 0, 3, 6, 0, 0, 0, 0, 4],
    [1, 0, 0, 3, 0, 0, 0, 0, 0, 2],
    [1, 0, 0, 0, 0, 0, 2, 0, 0, 2],
    [1, 0, 0, 0, 0, 0, 0, 0, 0, 2],
    [3, 0, 0, 0, 0, 0, 0, 3, 0, 5],
    [3, 0, 0, 0, 0, 0, 0, 0, 0, 3],
    [3, 3, 3, 3, 6, 6, 3, 3, 3, 3]
  ],
  getlightat: function () { return 1.0; },
  getdooropen: function () { return 0; }
};

const player = {
  x: 1.8,
  y: 1.8,
  dirx: 1,
  diry: 0,
  planex: 0,
  planey: fovplane,
  muzzlelight: 0
};

function rotplayer(ang) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const odirx = player.dirx;
  const oplanex = player.planex;
  player.dirx = odirx * c - player.diry * s;
  player.diry = odirx * s + player.diry * c;
  player.planex = oplanex * c - player.planey * s;
  player.planey = oplanex * s + player.planey * c;
}

function iswall(x, y) {
  const mx = Math.floor(x);
  const my = Math.floor(y);
  if (my < 0 || my >= testworld.grid.length || mx < 0 || mx >= testworld.grid[0].length) {
    return true;
  }
  return testworld.grid[my][mx] > 0;
}
