// Aurora Sheet Curling — sheet geometry and physics tuning.
//
// The sheet is drawn from above, portrait orientation: the house sits near the
// top of the canvas and the hack (where stones are delivered from) near the
// bottom. All distances are canvas pixels; the physics step works in the same
// units so what you see is what the simulation does.

export const VIEW = {
  width: 920,
  height: 1320,
  marginX: 70, // boards on either side of the playing surface
};

// Sheet markings, measured from the top of the canvas.
export const SHEET = {
  houseY: 300, // centre of the house (the button)
  houseR: 168, // outer (12-foot) ring radius
  ringMid: 112, // 8-foot ring radius
  ringIn: 56, // 4-foot ring radius
  buttonR: 16, // the button itself
  teeLineY: 300, // the tee line runs through the house centre
  backLineY: 118, // a stone fully past this line is out of play
  farHogY: 566, // a delivered stone must fully cross this line to stay in play
  nearHogY: 1052,
  hackY: 1150, // delivery point
  stoneR: 21,
};

// Motion tuning. Speeds are px/second, accelerations px/second^2.
export const PHYSICS = {
  friction: 118, // base deceleration on pebbled ice
  sweepFriction: 46, // deceleration while the brush is working ahead of the stone
  curlAccel: 26, // sideways acceleration from the stone's rotation at full effect
  curlFade: 0.55, // fraction of curl left once sweeping flattens the run
  minSpeed: 6, // below this a stone is at rest
  restitution: 0.96, // stone-on-stone bounce keeps most of the energy
  wallRestitution: 0.35, // the side boards are padded
  maxDrag: 340, // longest aiming drag, in pixels
  maxThrowSpeed: 1180, // delivery speed at a full drag
  minThrowSpeed: 300,
};

// Match shape: two teams, stones alternate, the hammer throws last.
export const MATCH = {
  stonesPerTeam: 6,
  ends: 3,
  playerTeam: 0, // 0 = Ruby (you), 1 = Amber (the house AI)
};
