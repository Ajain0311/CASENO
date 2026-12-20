import type { TickClientEntry } from '../client-types';

/** Client entries (lazy loader, orientation, how-to, art) for strategy tick games. Owned by the strategy category agent. */
export const STRATEGY_CLIENT: Record<string, TickClientEntry> = {
  'four-in-a-row': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../strategy/FourInARowGame'), import('../../kit/materials').then(m => m.loadArt('four-in-a-row')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Tap a column (or use Left/Right + Space) to drop your gold disc.',
      'Line up four across, down or diagonally before the house does.',
      'Win = 1000 + bonuses for spare discs and speed; draws score 400. Play as many games as the clock allows.',
    ],
    art: '/artwork/four-in-a-row-banner.png',
  },
  'mine-sweep': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../strategy/MineSweepGame'), import('../../kit/materials').then(m => m.loadArt('mine-sweep')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Tap a tile to reveal it; your first tap on every field is always safe.',
      'Numbers count neighbouring mines. Flag mines (Flag mode or long-press), then tap a number to open around it.',
      '10 points per safe tile, a big bonus per cleared field. A mine forfeits only that field\'s tile points.',
    ],
    art: '/artwork/mine-sweep-banner.png',
  },
  'tic-tac-toe-plus': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../strategy/TicTacToePlusGame'), import('../../kit/materials').then(m => m.loadArt('tic-tac-toe-plus')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Tap a square inside a glowing small board to place your cross.',
      'The square you pick sends the house to the matching small board; three in a row wins a small board.',
      'Win three small boards in a row. Wins, draws and every small board you take add points.',
    ],
    art: '/artwork/tic-tac-toe-plus-banner.png',
  },
  'checkers-duel': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../strategy/CheckersDuelGame'), import('../../kit/materials').then(m => m.loadArt('checkers-duel')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Tap one of your ivory pieces, then a green dot to move diagonally forward.',
      'Captures are mandatory and multi-jumps continue; reach the far row to crown a king.',
      'Each game scores its net material (captures minus losses), plus a big bonus for winning.',
    ],
    art: '/artwork/checkers-duel-banner.png',
  },
  'klondike-solitaire': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../strategy/KlondikeSolitaireGame'), import('../../kit/materials').then(m => m.loadArt('klondike-solitaire')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Tap the stock to turn a card. Tap a card or face-up run, then a glowing pile to move it.',
      'Build each suit from Ace to King; tableau runs alternate colours and only Kings fill empty columns.',
      'Points for every card sent home and every card uncovered; clear a deal for a big speed bonus.',
    ],
    art: '/artwork/klondike-solitaire-banner.png',
  },
  'sea-battle': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../strategy/SeaBattleGame'), import('../../kit/materials').then(m => m.loadArt('sea-battle')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Your fleet is placed for you; re-roll the layout if you like, then start the battle.',
      'Tap a square of enemy waters to fire. You and the house take turns; chase every hit to sink the ship.',
      'Hits and sinkings score points; winning adds a big bonus for every shot you did not need.',
    ],
    art: '/artwork/sea-battle-banner.png',
  },
  'mahjong-tiles': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../strategy/MahjongTilesGame'), import('../../kit/materials').then(m => m.loadArt('mahjong-tiles')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Tap two matching free tiles to remove them; a tile is free with nothing on top and its left or right side open.',
      'Every pyramid is built to be solvable; quick successive pairs earn a streak bonus.',
      'Hint and Shuffle cost points. Clear the pyramid fast for a big bonus.',
    ],
    art: '/artwork/mahjong-tiles-banner.png',
  },
  'ludo-race': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../strategy/LudoRaceGame'), import('../../kit/materials').then(m => m.loadArt('ludo-race')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Tap Roll, then tap the token to move (a single option moves by itself).',
      'A 6 or a 1 brings a token out and a 6 rolls again; land on a rival outside the star squares to send it back.',
      'Squares advanced, captures, tokens home and finishing first all score; being captured loses that token\'s progress.',
    ],
    art: '/artwork/ludo-race-banner.png',
  },
  'chess-duel': {
    load: async () => {
      const [module, art] = await Promise.all([
        import('../strategy/ChessDuelGame'), import('../../kit/materials').then(m => m.loadArt('chess-duel')),
      ]);
      return { default: module.create(art) };
    },
    orientation: 'portrait',
    howTo: [
      'Play White against the computer. Select a piece, then choose a marked square.',
      'Castle, capture en passant, and choose any promotion piece. A third repetition or 50 moves per side without a capture or pawn move ends in a draw.',
      'Your net material is worth points. Checkmate adds 1,000 points and a draw adds 300.',
    ],
    art: '/artwork/chess-duel-banner.png',
  },
};
