// Lift state machine. Pure logic, no three.js, so it runs in node tests too.
//
//   IDLE ─call here─▶ DOORS_OPENING ─▶ DOORS_OPEN ─timeout─▶ DOORS_CLOSING ─queue─▶ MOVING ─▶ ARRIVED ─▶ DOORS_OPENING …
//                                         │   ▲                    │
//                         somebody in door▼   │clear               │somebody in door: reopen
//                                        WAITING                   ▼
//                                                            DOORS_OPENING
//   ERROR: a fault (bad height, run far too long, door jammed). The car levels at the nearest
//   floor, opens so nobody is trapped, then returns to service.
//
// Heights are the landing levels in metres. Floors are indices into that list.

export const STATES = Object.freeze({
  IDLE: 'IDLE', DOORS_OPENING: 'DOORS_OPENING', DOORS_OPEN: 'DOORS_OPEN', WAITING: 'WAITING',
  DOORS_CLOSING: 'DOORS_CLOSING', MOVING: 'MOVING', ARRIVED: 'ARRIVED', ERROR: 'ERROR',
});
const S = STATES;

export const LIFT_DEFAULTS = Object.freeze({
  speed: 1.0,        // m/s rated speed (domestic lift)
  accel: 0.6,        // m/s²
  doorTime: 1.6,     // s to fully open or close
  dwell: 4.0,        // s doors stay open with nobody in the way
  arriveTime: 0.7,   // s between stopping and doors starting to open (levelling + chime)
  holdAfterClear: 1.5,
  maxReopens: 12,    // after this many reopen cycles without closing, raise a door fault
  recoverTime: 3.0,  // s in ERROR before the car recovers
});

export class LiftLogic {
  constructor(heights, opts = {}) {
    if (!Array.isArray(heights) || heights.length < 2) throw new Error('LiftLogic needs at least two landing heights');
    this.heights = heights.slice();
    this.o = { ...LIFT_DEFAULTS, ...opts };
    this.floor = opts.startFloor ?? 0;
    this.y = this.heights[this.floor];
    this.v = 0;
    this.door = 0;               // 0 closed … 1 fully open
    this.state = S.IDLE;
    this.target = null;
    this.dir = 0;                // +1 up, −1 down, 0 none
    this.queue = new Set();
    this.timer = 0;
    this.moveTime = 0;
    this.reopens = 0;
    this.error = null;
    this.listeners = [];
  }

  on(fn) { this.listeners.push(fn); return () => { this.listeners = this.listeners.filter((f) => f !== fn); }; }
  emit(type, data) { for (const f of this.listeners) f(type, data, this); }
  setState(s) { if (s === this.state) return; const from = this.state; this.state = s; this.emit('state', { from, to: s }); }

  get floors() { return this.heights.length; }
  // Floor the indicator shows: the landing the car is at, or the nearest one it is passing.
  get displayFloor() {
    let best = 0;
    for (let i = 1; i < this.heights.length; i++) if (Math.abs(this.heights[i] - this.y) < Math.abs(this.heights[best] - this.y)) best = i;
    return best;
  }
  get moving() { return this.state === S.MOVING; }
  get doorsClosed() { return this.door <= 0; }
  validFloor(f) { return Number.isInteger(f) && f >= 0 && f < this.heights.length; }

  // A call from a landing or a car button. Returns { ok, reason }.
  request(f) {
    if (!this.validFloor(f)) return { ok: false, reason: 'invalid floor' };
    if (this.state === S.ERROR) return { ok: false, reason: 'out of service' };
    if (f === this.floor && this.state !== S.MOVING) {
      // Already here: open (or keep open) instead of travelling.
      this.openDoors();
      return { ok: true, reason: 'here' };
    }
    if (this.state === S.MOVING && f === this.target) return { ok: true, reason: 'on the way' };
    if (this.queue.has(f)) return { ok: true, reason: 'already registered' };
    this.queue.add(f);
    this.emit('queue', [...this.queue]);
    return { ok: true, reason: 'registered' };
  }

  openDoors() {
    if (this.state === S.IDLE || this.state === S.DOORS_CLOSING) { this.setState(S.DOORS_OPENING); return true; }
    if (this.state === S.DOORS_OPEN || this.state === S.WAITING) { this.timer = Math.max(this.timer, this.o.dwell); return true; }
    return this.state === S.DOORS_OPENING;
  }
  closeDoors() {
    if (this.state === S.DOORS_OPEN) { this.timer = 0; return true; }
    return false;
  }
  // Put the car at a floor with its doors open (the guided tour jumps between floors).
  park(f) {
    if (!this.validFloor(f)) return false;
    this.floor = f; this.y = this.heights[f]; this.v = 0; this.target = null; this.dir = 0;
    this.queue.clear(); this.error = null; this.reopens = 0; this.door = 1; this.timer = this.o.dwell;
    this.setState(S.DOORS_OPEN); this.emit('park', f);
    return true;
  }
  fault(reason) { this.error = reason; this.v = 0; this.timer = this.o.recoverTime; this.setState(S.ERROR); this.emit('error', reason); }

  pickNext() {
    if (!this.queue.size) return null;
    const list = [...this.queue];
    const ahead = list.filter((f) => (this.dir > 0 ? f > this.floor : this.dir < 0 ? f < this.floor : false));
    const pool = ahead.length ? ahead : list;
    return pool.sort((a, b) => Math.abs(a - this.floor) - Math.abs(b - this.floor))[0];
  }
  startTrip() {
    const t = this.pickNext();
    if (t == null) return false;
    if (t === this.floor) { this.queue.delete(t); this.setState(S.DOORS_OPENING); return true; }
    this.target = t; this.dir = Math.sign(this.heights[t] - this.y); this.moveTime = 0;
    this.setState(S.MOVING);
    return true;
  }

  // obstructed: true while somebody stands in the doorway (light curtain).
  update(dt, { obstructed = false } = {}) {
    if (!(dt > 0)) return;
    if (!Number.isFinite(this.y) || !Number.isFinite(this.v)) this.fault('bad position');
    const o = this.o;
    switch (this.state) {
      case S.IDLE:
        this.dir = 0;
        if (this.queue.size) this.startTrip();
        break;
      case S.DOORS_OPENING:
        this.door = Math.min(1, this.door + dt / o.doorTime);
        if (this.door >= 1) { this.timer = o.dwell; this.setState(S.DOORS_OPEN); this.emit('doors', 'open'); }
        break;
      case S.DOORS_OPEN:
        if (obstructed) { this.setState(S.WAITING); break; }
        this.timer -= dt * (this.queue.size ? 1.6 : 1); // others waiting: close a little sooner
        if (this.timer <= 0) this.setState(S.DOORS_CLOSING);
        break;
      case S.WAITING:
        if (!obstructed) { this.timer = o.holdAfterClear; this.setState(S.DOORS_OPEN); }
        break;
      case S.DOORS_CLOSING:
        if (obstructed) {
          this.reopens++;
          if (this.reopens > o.maxReopens) { this.fault('door held'); break; }
          this.setState(S.DOORS_OPENING); break;
        }
        this.door = Math.max(0, this.door - dt / o.doorTime);
        if (this.door <= 0) {
          this.reopens = 0; this.emit('doors', 'closed');
          if (!this.startTrip()) this.setState(S.IDLE);
        }
        break;
      case S.MOVING: {
        this.moveTime += dt;
        let ty = this.heights[this.target], d = ty - this.y, dist = Math.abs(d), s = Math.sign(d);
        const stopDist = (this.v * this.v) / (2 * o.accel);
        // Collective control: stop on the way for a call ahead that the car can still brake for.
        for (const f of this.queue) {
          if (f === this.target) continue;
          const df = (this.heights[f] - this.y) * s;
          if (df > 0 && df < dist && df >= stopDist + 0.05) { this.queue.add(this.target); this.target = f; this.emit('retarget', f); break; }
        }
        ty = this.heights[this.target]; d = ty - this.y; dist = Math.abs(d);
        let sp = Math.abs(this.v);
        if (dist <= stopDist + 1e-4) sp = Math.max(0.05, sp - o.accel * dt); // decelerate, creep in the last cm
        else sp = Math.min(o.speed, sp + o.accel * dt);
        this.v = s * sp;
        const stepY = this.v * dt;
        const prevShown = this.displayFloor;
        if (Math.abs(stepY) >= dist) {
          this.y = ty; this.v = 0; this.floor = this.target; this.queue.delete(this.target); this.target = null;
          this.timer = o.arriveTime; this.setState(S.ARRIVED); this.emit('arrive', this.floor);
        } else this.y += stepY;
        if (this.displayFloor !== prevShown) this.emit('pass', this.displayFloor);
        const expected = Math.abs(this.heights[0] - this.heights[this.heights.length - 1]) / o.speed + 2 * o.speed / o.accel;
        if (this.state === S.MOVING && this.moveTime > expected * 3 + 5) this.fault('run timeout');
        break;
      }
      case S.ARRIVED:
        this.timer -= dt;
        if (this.timer <= 0) this.setState(S.DOORS_OPENING);
        break;
      case S.ERROR:
        this.timer -= dt;
        if (this.timer <= 0) {
          // Level at the nearest landing and let people out. Pending calls are dropped.
          this.floor = this.displayFloor; this.y = this.heights[this.floor]; this.v = 0;
          this.queue.clear(); this.target = null; this.error = null; this.reopens = 0;
          this.setState(S.DOORS_OPENING);
        }
        break;
      default:
        this.fault('unknown state');
    }
  }
}
