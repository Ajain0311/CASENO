import { createSeededRng, seededShuffle } from '../../../rng.js';
import { defineTickGame, TickSimBase, type TickConfigBase, type TickGameMeta } from '../../tick-core.js';
import { STAR_EXPANSION, type StarExpansionEntry, type StarFamily } from './roster.js';

export { STAR_EXPANSION, type StarExpansionEntry, type StarExpansionId, type StarFamily } from './roster.js';
export const EXP_W = 400;
export const EXP_H = 540;
const CELLS = Array.from({ length: 16 }, (_, i) => i);
const VALUES = CELLS.map(n => n + 1);

export const STAR_RULES: Record<StarFamily, { category: TickGameMeta['category']; objective: string; howTo: string[] }> = {
  reels: { category: 'arcade', objective: 'Align three moving seals with the target sequence.', howTo: ['Each reel cycles through six symbols. Tap a reel when its number matches the target above it.', 'Lock all three reels to complete a combination. Wrong taps cost 10 score points.'] },
  wheel: { category: 'arcade', objective: 'Stop the moving orbit inside the marked sector.', howTo: ['Watch the moving pointer and tap STOP inside the highlighted sector.', 'Complete each orbit in turn; an outside stop costs 10 score points.'] },
  dash: { category: 'racing', objective: 'Choose a safe lane before each obstacle reaches you.', howTo: ['Tap one of the three lanes to steer. Avoid the blocked lane.', 'Collect the highlighted bonus lane for extra points; choose again for every gate.'] },
  fish: { category: 'sports', objective: 'Time your cast to reach the moving catch zone.', howTo: ['Watch the moving float and tap CAST while it is inside the marked catch window.', 'A missed cast costs 10 score points.'] },
  match: { category: 'puzzle', objective: 'Uncover matching pairs of hidden symbols.', howTo: ['Reveal two hidden tiles to find a matching pair.', 'Clear all eight pairs before a new grid appears. A mismatch costs 10 score points.'] },
  board: { category: 'strategy', objective: 'Find a route across a maze of blocked squares.', howTo: ['Move to an adjacent open square. Reach the flag to clear the route.', 'Blocked squares and non-neighbor moves cost 10 score points.'] },
  gem: { category: 'puzzle', objective: 'Connect three adjacent matching gems.', howTo: ['Select a chain of three neighboring gems of the same color and number.', 'An invalid link costs 10 score points and restarts the chain.'] },
  bingo: { category: 'puzzle', objective: 'Mark the drawn numbers to complete a line.', howTo: ['Tap the tile matching the called number.', 'Complete any row, column, or diagonal for a bonus and a fresh grid.'] },
  rhythm: { category: 'arcade', objective: 'Follow the lane cues on the beat.', howTo: ['Tap the highlighted lane when the beat indicator reaches the timing band.', 'A wrong lane or early/late tap costs 10 score points.'] },
  hunt: { category: 'arcade', objective: 'Locate the moving highlighted relic before it relocates.', howTo: ['Tap the bright numbered relic among the moving decoys.', 'The relic relocates every few seconds. A decoy costs 10 score points.'] },
  keno: { category: 'puzzle', objective: 'Memorize a set of numbered tiles and recall it.', howTo: ['Memorize the highlighted numbers during the preview.', 'When the preview ends, tap those numbers in any order. A wrong number costs 10 score points.'] },
  cards: { category: 'strategy', objective: 'Choose the displayed number of cards to reach the target sum.', howTo: ['Choose distinct cards whose total equals the displayed goal.', 'The required card count is shown; an incorrect combination costs 10 score points.'] },
  poker: { category: 'strategy', objective: 'Find three cards that make the displayed rank pattern.', howTo: ['Choose three distinct cards forming a straight (consecutive ranks) or a triple (same rank), as requested.', 'A wrong combination costs 10 score points.'] },
};

function adjacent(a: number, b: number): boolean {
  return Math.abs(a % 4 - b % 4) + Math.abs(Math.floor(a / 4) - Math.floor(b / 4)) === 1;
}
function tri(n: number): number {
  const m = n % 2000;
  return m < 1000 ? m : 2000 - m;
}

export class StarExpansionSim extends TickSimBase {
  readonly rng: () => number;
  readonly kind: StarFamily;
  readonly variant: number;
  board: number[] = [];
  selected: number[] = [];
  marked: number[] = [];
  goal: number[] = [];
  offsets: number[] = [];
  roundStart = 0;
  reward = 0;
  cleared = 0;
  mistakes = 0;
  nextInputMs = 0;
  revealUntil = 0;
  player = 0;
  blocked: number[] = [];
  lane = -1;
  bonusLane = 0;
  obstacleLane = 0;
  eventMs = 0;
  cycle = 0;

  constructor(seed: string, cfg: TickConfigBase, readonly entry: StarExpansionEntry) {
    super(cfg.sessionDurationSeconds);
    this.rng = createSeededRng(seed + ':' + entry.id);
    this.kind = entry.kind;
    this.variant = entry.variant;
    this.newRound();
  }

  rand(n: number): number { return Math.floor(this.rng() * n); }
  get age(): number { return this.elapsedMs - this.roundStart; }
  get previewMs(): number { return 1500 + this.variant * 260; }
  get count(): number { return 2 + this.variant % 2; }
  get period(): number { return 1500 + this.variant * 160; }
  get tolerance(): number { return 130 - this.variant * 10; }
  get orbitCount(): number { return this.entry.id === 'twin-orbit-timing' ? 2 : this.entry.id === 'triple-orbit-challenge' ? 3 : 1; }
  get speed(): number { return 1 + this.variant * 0.13; }
  get phase(): number { return Math.floor(this.age * this.speed + (this.offsets[this.cycle] ?? 0)) % 1000; }
  get floatPosition(): number { return tri(Math.floor(this.age * this.speed + (this.offsets[0] ?? 0))); }
  get huntIndex(): number { return this.board[Math.floor(this.age / (1050 + this.variant * 170)) % 16]!; }
  get beatPhase(): number { return Math.min(1000, Math.floor(this.age * 1000 / this.period)); }
  get reelValues(): number[] {
    return this.offsets.map((offset, i) => 1 + (offset + Math.floor(this.age / (340 + i * 50 + this.variant * 18))) % 6);
  }
  get routeGoal(): number { return this.goal[0] ?? 15; }

  private newRound(): void {
    this.roundStart = this.elapsedMs;
    this.cycle = 0;
    this.selected = [];
    this.marked = [];
    this.goal = [];
    this.offsets = [];
    this.board = [];
    this.revealUntil = 0;
    this.reward = 44 + this.rand(21);
    this.player = 0;
    this.blocked = [];
    this.lane = -1;
    switch (this.kind) {
      case 'reels':
        this.goal = [1+this.rand(6), 1+this.rand(6), 1+this.rand(6)];
        this.offsets = [this.rand(6), this.rand(6), this.rand(6)];
        break;
      case 'wheel':
        this.goal = Array.from({length:this.orbitCount}, () => this.rand(1000));
        this.offsets = this.goal.map(() => this.rand(1000));
        break;
      case 'fish':
        this.goal = [180 + this.rand(641)];
        this.offsets = [this.rand(2000)];
        break;
      case 'dash':
        this.obstacleLane = this.rand(3);
        this.bonusLane = (this.obstacleLane + 1 + this.rand(2)) % 3;
        this.eventMs = this.period;
        break;
      case 'rhythm':
        this.goal = [this.rand(3)];
        this.eventMs = this.period;
        break;
      case 'hunt':
        this.board = seededShuffle(CELLS, this.rng);
        break;
      case 'match':
        this.board = seededShuffle([...Array.from({length:8}, (_,i)=>i+1), ...Array.from({length:8}, (_,i)=>i+1)], this.rng);
        break;
      case 'bingo':
        this.board = seededShuffle(VALUES, this.rng);
        this.goal = seededShuffle(CELLS, this.rng);
        break;
      case 'keno':
        this.board = seededShuffle(VALUES, this.rng);
        this.goal = seededShuffle(CELLS, this.rng).slice(0, 3 + this.variant % 3);
        break;
      case 'board': {
        // Guarantee a connected route; two-step adjacent random walk from 0 to 15.
        this.goal = [15];
        const route = [0];
        let p = 0;
        while (p !== 15) {
          const options = [p+1, p+4].filter(n => n <= 15 && adjacent(p,n));
          p = options[this.rand(options.length)]!;
          route.push(p);
        }
        this.blocked = seededShuffle(CELLS.filter(n => !route.includes(n)), this.rng).slice(0, 4 + this.variant % 3);
        break;
      }
      case 'gem': {
        this.board = CELLS.map(() => 1 + this.rand(5));
        const start = this.rand(4) * 4 + this.rand(2);
        const tone = 1 + this.rand(5);
        this.board[start] = tone; this.board[start+1] = tone; this.board[start+2] = tone;
        break;
      }
      case 'cards': {
        this.board = Array.from({length:6}, () => 1 + this.rand(10));
        const picked = seededShuffle([0,1,2,3,4,5], this.rng).slice(0,this.count);
        this.goal = [picked.reduce((sum,n)=>sum+this.board[n]!,0)];
        break;
      }
      case 'poker': {
        const triple = this.rand(2) === 1;
        const v = 1 + this.rand(8);
        this.goal = [triple ? 1 : 0];
        this.board = seededShuffle([v, triple?v:v+1, triple?v:v+2, 1+this.rand(10), 1+this.rand(10), 1+this.rand(10)], this.rng);
        break;
      }
    }
  }

  private add(points: number): void {
    this.score += points;
    this.emit('good', undefined, undefined, points, '+' + points);
  }
  private clear(extra = 0): void { this.add(this.reward + extra); this.cleared++; this.newRound(); }
  private miss(reset = true): void {
    this.score = Math.max(0,this.score - 10);
    this.mistakes++;
    this.emit('bad', undefined, undefined, 10, '−10');
    if (reset) this.newRound();
  }

  private wheelHit(): boolean {
    const d = Math.abs(this.phase - this.goal[this.cycle]!);
    return Math.min(d, 1000-d) <= this.tolerance;
  }
  private completeLine(): boolean {
    const lines = [...Array.from({length:4},(_,i)=>CELLS.slice(i*4,i*4+4)),
      ...Array.from({length:4},(_,i)=>[i,i+4,i+8,i+12]), [0,5,10,15],[3,6,9,12]];
    return lines.some(line=>line.every(i=>this.marked.includes(i)));
  }
  private cardValid(indices: number[]): boolean {
    const values = indices.map(i=>this.board[i]!).sort((a,b)=>a-b);
    return this.kind === 'cards' ? values.reduce((s,n)=>s+n,0) === this.goal[0] :
      this.goal[0] === 1 ? values.every(n=>n===values[0]) : values[1] === values[0]!+1 && values[2] === values[1]!+1;
  }

  input(a: number, _x: number, _y: number): void {
    if (this.over || !Number.isInteger(a) || a < 0 || a >= 16 || this.elapsedMs < this.nextInputMs) return;
    this.nextInputMs = this.elapsedMs + 260;
    switch (this.kind) {
      case 'reels':
        if (a >= 3 || this.selected.includes(a)) return;
        if (this.reelValues[a] !== this.goal[a]) { this.miss(false); return; }
        this.selected.push(a);
        if (this.selected.length === 3) this.clear();
        break;
      case 'wheel':
        if (a !== 0) return;
        if (!this.wheelHit()) { this.miss(false); return; }
        if (++this.cycle === this.orbitCount) this.clear(15 * (this.orbitCount-1));
        break;
      case 'fish':
        if (a !== 0) return;
        if (Math.abs(this.floatPosition-this.goal[0]!) <= this.tolerance) this.clear();
        else this.miss(false);
        break;
      case 'dash':
        if (a < 3) this.lane = a;
        break;
      case 'rhythm':
        if (a >= 3) return;
        if (a === this.goal[0] && Math.abs(this.beatPhase-650) <= this.tolerance) this.clear();
        else this.miss();
        break;
      case 'hunt':
        if (a === this.huntIndex) this.clear();
        else this.miss(false);
        break;
      case 'match':
        if (this.revealUntil > this.elapsedMs || this.marked.includes(a) || this.selected.includes(a)) return;
        this.selected.push(a);
        if (this.selected.length === 2) {
          if (this.board[this.selected[0]!] === this.board[a]) {
            this.marked.push(...this.selected); this.selected = []; this.add(this.reward);
            if (this.marked.length === 16) this.clear(40);
          } else { this.miss(false); this.revealUntil = this.elapsedMs+540; }
        }
        break;
      case 'bingo':
        if (this.marked.includes(a)) return;
        if (a !== this.goal[this.marked.length]) { this.miss(false); return; }
        this.marked.push(a); this.add(15);
        if (this.completeLine()) this.clear(40);
        break;
      case 'keno':
        if (this.age < this.previewMs || this.selected.includes(a)) return;
        if (!this.goal.includes(a)) { this.miss(); return; }
        this.selected.push(a);
        if (this.selected.length === this.goal.length) this.clear(10*this.goal.length);
        break;
      case 'board':
        if (this.blocked.includes(a) || !adjacent(a,this.player)) { this.miss(false); return; }
        this.player = a;
        if (a === this.routeGoal) this.clear(40);
        break;
      case 'gem':
        if (this.selected.includes(a)) return;
        if (this.selected.length && (!adjacent(a,this.selected[this.selected.length-1]!) || this.board[a]!==this.board[this.selected[0]!])) {
          this.miss(false); this.selected = []; return;
        }
        this.selected.push(a);
        if (this.selected.length===3) this.clear(15);
        break;
      case 'cards':
      case 'poker':
        if (a >= this.board.length || this.selected.includes(a)) return;
        this.selected.push(a);
        if (this.selected.length === (this.kind==='cards'?this.count:3)) {
          if (this.cardValid(this.selected)) this.clear(15);
          else this.miss();
        }
        break;
    }
  }

  protected override update(_ms: number): void {
    if (this.kind === 'match' && this.revealUntil > 0 && this.elapsedMs >= this.revealUntil) {
      this.selected = []; this.revealUntil = 0;
    }
    if (this.kind==='dash' && this.age>=this.eventMs) {
      if (this.lane>=0 && this.lane!==this.obstacleLane) this.clear(this.lane===this.bonusLane ? 20 : 0);
      else this.miss();
    }
    if (this.kind==='rhythm' && this.age>=this.eventMs) this.miss();
  }

  /** Verification bot knows the deterministic state, never used by the frontend. */
  correctAction(): number | null {
    if (this.elapsedMs < this.nextInputMs) return null;
    switch (this.kind) {
      case 'hunt': return this.huntIndex;
      case 'dash': return this.lane < 0 ? this.bonusLane : null;
      case 'rhythm': return Math.abs(this.beatPhase-650)<=this.tolerance ? this.goal[0]! : null;
      case 'wheel': return this.wheelHit() ? 0 : null;
      case 'fish': return Math.abs(this.floatPosition-this.goal[0]!)<=this.tolerance ? 0 : null;
      case 'reels': return [0,1,2].find(i=>!this.selected.includes(i) && this.reelValues[i]===this.goal[i]) ?? null;
      case 'match':
        if (this.revealUntil > this.elapsedMs) return null;
        return CELLS.find(i=>!this.marked.includes(i)&&!this.selected.includes(i)&&(!this.selected.length || this.board[i]===this.board[this.selected[0]!])) ?? null;
      case 'bingo': return this.goal[this.marked.length] ?? null;
      case 'keno': return this.age>=this.previewMs ? this.goal.find(i=>!this.selected.includes(i)) ?? null : null;
      case 'board': {
        const queue: {p:number; first:number}[] = [{p:this.player,first:-1}];
        const visited=new Set([this.player]);
        for (let i=0;i<queue.length;i++) {
          const q=queue[i]!;
          if(q.p===this.routeGoal)return q.first;
          for(const n of CELLS) if(!visited.has(n)&&!this.blocked.includes(n)&&adjacent(q.p,n)) {
            visited.add(n); queue.push({p:n,first:q.first<0?n:q.first});
          }
        }
        return null;
      }
      case 'gem': {
        for (const a of CELLS) for(const b of CELLS) for(const c of CELLS) {
          const chain=[a,b,c];
          if(a!==b&&b!==c&&a!==c&&adjacent(a,b)&&adjacent(b,c)&&this.board[a]===this.board[b]&&this.board[b]===this.board[c] &&
            this.selected.every((n,i)=>n===chain[i])) return chain[this.selected.length] ?? null;
        }
        return CELLS.find(i=>!this.selected.includes(i)) ?? null;
      }
      case 'cards':
      case 'poker': {
        const n=this.kind==='cards'?this.count:3;
        const search=(chosen:number[]):number[]|null=>{
          if(chosen.length===n)return this.cardValid(chosen)?chosen:null;
          for(let i=0;i<this.board.length;i++)if(!chosen.includes(i)){
            const result=search([...chosen,i]); if(result)return result;
          }
          return null;
        };
        return search(this.selected)?.[this.selected.length] ?? Array.from({length:this.board.length},(_,i)=>i).find(i=>!this.selected.includes(i)) ?? null;
      }
    }
  }
  summary(): Record<string,unknown> { return {cleared:this.cleared,mistakes:this.mistakes}; }
}

export const STAR_EXPANSION_GAMES = STAR_EXPANSION.map(entry => defineTickGame<TickConfigBase,StarExpansionSim>({
  meta: {
    id:entry.id, name:entry.name, category:STAR_RULES[entry.kind].category, engineVersion:'1.0.0',
    description:STAR_RULES[entry.kind].objective, instructions:STAR_RULES[entry.kind].howTo.join(' ')+' Score rewards are shown on screen.',
    controls:'Touch or click a control. Keyboard: 1–9 and Q–U select numbered positions; Space activates timing controls.',
    displayOrder:100+entry.order, width:EXP_W,height:EXP_H,
    inputBounds:{aMax:15,xMax:0,yMax:0}, session: { def: 180, min: 180, max: 180 }, maxInputsPerSecond:4,
    targetScoreByFee: [...entry.targets], params:{},
  },
  create:(seed,cfg)=>new StarExpansionSim(seed,cfg,entry),
  bot:(sim,rng)=>{
    // Inputs only at 320ms intervals. Timing games can wait for a valid window.
    if(sim.elapsedMs % 320 !== 0)return null;
    const action=sim.correctAction();
    if(action === null || action<0)return null;
    return [rng()>0.06?action:Math.floor(rng()*16)];
  },
}));
