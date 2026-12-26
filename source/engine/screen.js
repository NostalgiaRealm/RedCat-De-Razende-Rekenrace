// Puts the game's picture on the page: 640 x 480 in proportion, or, in a race on an upright page, the track over the full
// width with the instruments above and below it. The colours are the game's; only the size is the page's.
const VERTEX = `#version 300 es
uniform vec4 to, from;
out vec2 at;
void main() {
  vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = vec4(to.xy + corner * to.zw, 0, 1);
  at = from.xy + corner * from.zw;
}`;
const FRAGMENT = `#version 300 es
precision highp float;
uniform sampler2D picture;
uniform vec2 size, scale;
uniform int mode;
in vec2 at;
out vec4 colour;
void main() {
  vec2 texel = at;
  if (mode == 0) {                      // sharp: a pixel's edge is as wide as one of the display
    vec2 whole = floor(texel), part = texel - whole;
    vec2 room = 0.5 - 0.5 / scale, middle = part - 0.5;
    texel = whole + (middle - clamp(middle, -room, room)) * scale + 0.5;
  } else if (mode == 1) texel = floor(texel) + 0.5;
  colour = vec4(texture(picture, texel / size).rgb, 1);
}`;

export const VIEW = { x: 20, y: 0, w: 601, h: 401 };         // the track in the original picture
const HUD = { y: 401, h: 79, split: 328 };                   // speed, fuel and damage; boosts and rockets
export const MODES = ['sharp', 'whole', 'smooth'];

export class Screen {
  constructor(canvas) {
    this.canvas = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, preserveDrawingBuffer: false });
    if (!gl) throw new Error('no WebGL 2');
    const program = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, text);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) throw new Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    this.place = Object.fromEntries(['to', 'from', 'size', 'scale', 'mode'].map((n) => [n, gl.getUniformLocation(program, n)]));
    this.screen = this.texture();
    this.view = this.texture();
    this.mode = 'sharp';
    this.rects = { menu: { x: 0, y: 0, w: 640, h: 480 } };
    this.hasView = false;
    this.draws = 0;
  }

  texture() {
    const { gl } = this;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const [name, value] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, name, value);
    return { texture, w: 0, h: 0 };
  }

  upload(to, pixels, w, h) {
    const { gl } = this;
    gl.bindTexture(gl.TEXTURE_2D, to.texture);
    if (to.w !== w || to.h !== h) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      Object.assign(to, { w, h });
    } else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
  }

  /** screen, view: RGBA. view is null outside the race. */
  take(screen, w, h, view, vw, vh) {
    if (screen) this.upload(this.screen, screen, w, h);
    this.hasView = Boolean(view);
    if (view) this.upload(this.view, view, vw, vh);
  }

  /**
   * Where everything goes, in pixels of the canvas. menu: the room for the 4:3 picture. race: the same for a race, or
   * { top, track, bottom } on an upright page, the rooms for the two halves of the instruments and the track.
   */
  setLayout({ menu, race }) {
    this.menu = this.fit(menu, 640, 480);
    this.race = race.track ? race : { whole: this.fit(race, 640, 480) };
  }

  fit(room, w, h) {
    let scale = Math.min(room.w / w, room.h / h);
    if (this.mode === 'whole' && scale >= 1) scale = Math.floor(scale);
    const size = { w: Math.round(w * scale), h: Math.round(h * scale) };
    return { x: room.x + Math.floor((room.w - size.w) / 2), y: room.y + Math.floor((room.h - size.h) / 2), ...size };
  }

  /** How many rows of the track the page has room for. */
  rows() {
    const track = this.race?.track;
    return track ? Math.max(VIEW.h, Math.ceil((track.h * VIEW.w) / track.w)) : VIEW.h;
  }

  /** Draws a part of a texture in a rectangle of the canvas. */
  put(from, x, y, w, h, to) {
    const { gl, place, canvas } = this;
    gl.bindTexture(gl.TEXTURE_2D, from.texture);
    gl.uniform4f(place.to, (to.x / canvas.width) * 2 - 1, 1 - (to.y / canvas.height) * 2, (to.w / canvas.width) * 2, (-to.h / canvas.height) * 2);
    gl.uniform4f(place.from, x, y, w, h);
    gl.uniform2f(place.size, from.w, from.h);
    gl.uniform2f(place.scale, Math.max(1, to.w / w), Math.max(1, to.h / h));
    gl.uniform1i(place.mode, MODES.indexOf(this.mode));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }

  draw() {
    const { gl, canvas, screen, view } = this;
    if (!screen.w || !this.menu) return;
    this.draws++;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!this.hasView) {
      this.put(screen, 0, 0, screen.w, screen.h, this.menu);
      return;
    }
    const { whole, track, top, bottom } = this.race;
    if (whole) {
      this.put(screen, 0, 0, 640, 480, whole);
      const x = whole.x + (VIEW.x * whole.w) / 640;
      this.put(view, 0, 0, view.w, view.h, { x, y: whole.y, w: (VIEW.w * whole.w) / 640, h: (VIEW.h * whole.h) / 480 });
      return;
    }
    const h = (view.h * track.w) / view.w;
    this.put(view, 0, 0, view.w, view.h, { x: track.x, y: track.y + track.h - Math.max(h, track.h), w: track.w, h });
    this.put(screen, 0, HUD.y, HUD.split, HUD.h, top);
    this.put(screen, HUD.split, HUD.y, 640 - HUD.split, HUD.h, bottom);
  }

  /** The point of the game's 640 x 480 under a point of the canvas. */
  point(x, y) {
    const { menu } = this;
    return [Math.round(((x - menu.x) * 640) / menu.w - 0.5), Math.round(((y - menu.y) * 480) / menu.h - 0.5)];
  }
}

/** The height of each half of the instruments for its width. */
export const HUD_TOP = HUD.h / HUD.split;
export const HUD_BOTTOM = HUD.h / (640 - HUD.split);
