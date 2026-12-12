// The seven gardens of the Lantern Hedge, the three keepers who walk them,
// and the boons offered between gardens. Every number the player is judged by
// lives here so the HUD, the title screen and the rules can never disagree.

export const VIEW = { width: 1280, height: 720, mazeWidth: 884, cell: 46 };

export const TUNING = {
  playerSpeed: 4.7,          // cells per second, a brisk garden stroll
  hurryMultiplier: 1.45,     // Shift held
  keeperBaseSpeed: 2.55,     // cells per second before memory and garden scaling
  keeperCatchSeconds: 12,    // dusk stolen by a keeper's touch
  lanternRelightSeconds: 4,  // dusk a fresh lantern pushes back
  chainWindowSeconds: 18,    // go this long without a lantern and the chain breaks
  lanternsPerGarden: 7,
  totalLanterns: 49,
  revealRadius: 3,           // minimap fog cleared around the player, in cells
};

// One palette per garden: hedge leaf, deep shade, stone path, blossom, dusk sky.
export const GARDENS = [
  { name: 'The Rose Arch',    cols: 17, rows: 13, dusk: 150, required: 4, keepers: 1,
    flavor: 'Bramble is watching the rose arch.',
    palette: { leaf: '#2e6b3e', leafLight: '#4c9959', shade: '#173d24', path: '#cbb98f', pathDark: '#b3a077', blossom: '#f2a7bb', sky: '#1c2f22', accent: '#ffd97a' } },
  { name: 'Moss & Marble',    cols: 19, rows: 13, dusk: 155, required: 4, keepers: 1,
    flavor: 'The statues here point the wrong way on purpose.',
    palette: { leaf: '#27604c', leafLight: '#3f8f6e', shade: '#12382c', path: '#c9c4ae', pathDark: '#aaa487', blossom: '#e8f0d8', sky: '#14281f', accent: '#ffe9a3' } },
  { name: 'The Indigo Rows',  cols: 21, rows: 15, dusk: 165, required: 5, keepers: 2,
    flavor: 'Widow Moth counts your shortcuts out loud.',
    palette: { leaf: '#2b4a7a', leafLight: '#40679c', shade: '#16283f', path: '#b9b3a4', pathDark: '#99927f', blossom: '#b7c8ff', sky: '#101c2e', accent: '#ffd97a' } },
  { name: 'Amber Hollow',     cols: 23, rows: 15, dusk: 170, required: 5, keepers: 2,
    flavor: 'Old Sef has walked these rows for ninety years.',
    palette: { leaf: '#5d6428', leafLight: '#878f3d', shade: '#33381a', path: '#d8c096', pathDark: '#bfa677', blossom: '#ffb85c', sky: '#26240f', accent: '#fff0b0' } },
  { name: 'The Frost Parterre', cols: 25, rows: 17, dusk: 180, required: 6, keepers: 2,
    flavor: 'Your footprints stay in the frost. So do theirs.',
    palette: { leaf: '#3d6b6e', leafLight: '#5b9494', shade: '#1f3d40', path: '#dfe6e2', pathDark: '#bcc9c4', blossom: '#ffffff', sky: '#12262b', accent: '#ffe9a3' } },
  { name: 'Ember Court',      cols: 27, rows: 17, dusk: 190, required: 6, keepers: 3,
    flavor: 'All three keepers walk Ember Court together.',
    palette: { leaf: '#4a5d23', leafLight: '#6d8434', shade: '#28331a', path: '#d3b58c', pathDark: '#b4956c', blossom: '#ff8a5c', sky: '#241a10', accent: '#ffd97a' } },
  { name: 'The Moon Garden',  cols: 29, rows: 19, dusk: 210, required: 7, keepers: 3,
    flavor: 'Light all seven. The last gate only opens for a full chain of light.',
    palette: { leaf: '#33503e', leafLight: '#4d7a5c', shade: '#1a2e22', path: '#cfc3a5', pathDark: '#ada181', blossom: '#f5e6ff', sky: '#0d1a24', accent: '#fff3b0' } },
];

// The three keepers. They do not hunt at random: each remembers the junctions
// you reuse, and walks to wait for you there.
export const KEEPERS = [
  { name: 'Bramble',    coat: '#7a4a2b', trim: '#a9743f', hat: 'thorn' },
  { name: 'Widow Moth', coat: '#4a3a63', trim: '#8d7bb5', hat: 'veil' },
  { name: 'Old Sef',    coat: '#33526b', trim: '#6f97b5', hat: 'cap' },
];

// Boons: pick one of three after every garden. Stacks are counted in the run.
export const BOONS = [
  { id: 'wick',    title: 'Longer Wick',      text: 'Your lantern light reaches 18% farther into the dusk.' },
  { id: 'boots',   title: 'Swift Boots',      text: 'Walk 10% faster. The hedges blur, politely.' },
  { id: 'chalk',   title: 'Chalk & Compass',  text: 'The hedge map fills one cell wider around you.' },
  { id: 'blindfold', title: "Keeper's Blindfold", text: 'Keepers walk 12% slower and forget shortcuts twice as fast.' },
  { id: 'wind',    title: 'Second Wind',      text: 'Every garden grants 25 more seconds of dusk.' },
  { id: 'magnet',  title: 'Lantern Magnet',   text: 'Lanterns within 2 cells drift to you on their own.' },
  { id: 'chain',   title: 'Gilded Chain',     text: 'The lantern chain survives 8 seconds longer.' },
  { id: 'purse',   title: 'Gardener\u2019s Purse', text: 'Each lantern is worth 60 more points.' },
];
