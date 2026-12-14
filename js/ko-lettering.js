// Brush center and pressure (half-width) in writing order, including both dots.
const strokes = [
  { start: 0, duration: .17, points: [
    [-148,-95,5],[-150,-83,20],[-154,-63,24],[-168,-14,21],
    [-181,34,18],[-188,69,12],[-196,97,1]
  ] },
  { start: .2, duration: .14, points: [
    [-28,-100,2],[-47,-82,19],[-83,-53,22],[-127,-23,18],[-175,4,6]
  ] },
  { start: .37, duration: .16, points: [
    [-152,-12,12],[-136,9,21],[-112,39,23],[-87,64,15],[-49,95,1]
  ] },
  { start: .56, duration: .07, dot: true, points: [
    [-19,48,4],[-23,56,13],[-28,69,16],[-33,81,9],[-37,84,2]
  ] },
  { start: .67, duration: .39, points: [
    [111,-79,2],[82,-76,12],[56,-61,19],[30,-33,23],[13,2,24],
    [9,30,22],[15,54,19],[32,70,17],[55,74,16],[80,68,16],
    [106,51,19],[129,23,22],[144,-12,23],[146,-43,21],[137,-65,19],
    [120,-77,17],[98,-81,12],[74,-74,6],[49,-57,1]
  ] },
  { start: 1.09, duration: .09, dot: true, points: [
    [183,43,3],[179,53,15],[173,67,18],[166,80,11],[161,85,1]
  ] }
];

export const koWritingDuration = Math.max(...strokes.map(s => s.start + s.duration));

// Use fixed normals so the painted portion stays still as the tip advances.
function brushPoints(points) {
  return points.map(([x,y,r], i) => {
    const [ax,ay] = points[Math.max(0,i-1)];
    const [bx,by] = points[Math.min(points.length-1,i+1)];
    const scale = r / Math.hypot(bx-ax,by-ay);
    return [x,y,(ay-by)*scale,(bx-ax)*scale];
  });
}

for (const stroke of strokes) stroke.points = brushPoints(stroke.points);

// A narrow band along the same brush path creates a tapered bristle mark.
function band(points, end, offset, width, from = 0, to = 1) {
  const path = new Path2D();
  const count = points.length-1;
  const stop = Math.min(end,to)*count;
  const edge = [];
  for (let i = from*count; ; i = Math.min(Math.floor(i)+1,stop)) {
    const j = Math.min(Math.floor(i),count-1);
    const [x,y,nx,ny] = points[j].map((v,k) => v+(points[j+1][k]-v)*(i-j));
    const pressure = width === 1 ? 1 : Math.sin(Math.PI*(i/count-from)/(to-from));
    const left = offset+width*pressure, right = offset-width*pressure;
    path.lineTo(x+nx*left,y+ny*left);
    edge.push([x+nx*right,y+ny*right]);
    if (i >= stop) break;
  }
  for (const point of edge.reverse()) path.lineTo(...point);
  path.closePath();
  return path;
}

// Signed position across the nib, radius, start and end along the stroke.
const bristles = [
  [-1.14,.04,.06,.73],[-1.05,.065,.19,.96],[1.09,.05,.02,.58],
  [.76,.045,.09,.91],[.63,.018,.21,.75],[-.82,.037,.35,.98],
  [-.68,.02,.5,.95],[.3,.025,.69,1],[1.14,.035,.53,.98]
];

export function drawKO(c, game) {
  if (game.state !== 'playing') return;
  const quick = game.mode === 'knockout';
  const elapsed = quick ? game.koElapsed : (game.player.hp <= 0 ? game.player : game.cpu).koGroundTime;
  if (!(elapsed > 0) || (quick && elapsed >= .85)) return;
  const time = quick ? elapsed * 2.4 : elapsed;
  const paths = [], highlights = [], flecks = [];
  for (const {points,start,duration,dot} of strokes) {
    if (time <= start) break;
    const t = Math.min(1,(time-start)/duration);
    const progress = t*t*(3-2*t);
    paths.push(band(points,progress,0,1));
    if (dot) {
      if (t > .65) {
        const [x,y] = points[2];
        flecks.push([x+23,y-17,3],[x+30,y-25,1.6],[x+17,y+12,2]);
      }
      continue;
    }
    for (const [offset,width,from,to] of bristles) {
      if (progress > from) highlights.push(band(points,progress,offset,width,from,to));
    }
  }

  c.save();
  c.translate(game.W/2, game.H * (quick ? .34 : .47));
  c.rotate(-.1);
  const scale = quick ? .68 : 1.28;
  c.scale(scale,scale);
  if (quick) c.globalAlpha = Math.min(1, (.85-elapsed)/.2);
  const ink = c.createLinearGradient(0,-95,0,95);
  ink.addColorStop(0,'#fff7ad');
  ink.addColorStop(.36,'#ffb325');
  ink.addColorStop(.7,'#ff4821');
  ink.addColorStop(1,'#db1035');
  c.lineJoin = 'round';
  // Outline all strokes first to keep the joints of the K seamless.
  for (const [width,color] of [[14,'#190e22'],[4,'#fff4ce']]) {
    c.lineWidth = width;
    c.strokeStyle = color;
    for (const path of paths) c.stroke(path);
  }
  c.fillStyle = ink;
  for (const path of paths) c.fill(path);
  for (const [x,y,r] of flecks) {
    c.beginPath();
    c.ellipse(x,y,r,r*1.6,.6,0,Math.PI*2);
    c.fill();
  }
  c.fillStyle = '#fff5cecf';
  for (const path of highlights) c.fill(path);
  c.restore();
}
