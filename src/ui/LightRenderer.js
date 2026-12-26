import { getLightCurve } from './lightCurve.js';

/** Radius of the largest blur, a share of the longer side of the picture */
const BLUR_LIMIT = .012;

/** Radius of the details that become sharper. Small pictures need at least a part of a pixel */
const DETAIL_SHARE = .0005;
const DETAIL_MIN = .7;

const SHARPNESS_LIMIT = 2;
const WARMTH_LIMIT = .2;

/** One triangle that covers the whole canvas */
const CORNERS = [0, 0, 2, 0, 0, 2];

const VERTEX = `#version 300 es
uniform float direction;
layout(location = 0) in vec2 corner;
out vec2 place;

void main() {
  place = corner;
  gl_Position = vec4((place * 2. - 1.) * vec2(1, direction), 0, 1);
}`;

/** One direction of a Gaussian blur, always with the same number of samples. Large steps use smaller copies of the picture */
const BLUR = `#version 300 es
precision highp float;
uniform sampler2D picture;
uniform vec2 stride;
uniform float level;
in vec2 place;
out vec4 result;

void main() {
  vec4 sum = vec4(0);
  float total = 0.;
  for (int i = -12; i <= 12; i++) {
    float weight = exp(-float(i * i) / 32.);
    sum += textureLod(picture, place + stride * float(i), level) * weight;
    total += weight;
  }
  result = sum / total;
}`;

/** The colors are multiplied by the alpha channel, and the tone is changed without it */
const TONE = `#version 300 es
precision highp float;
uniform sampler2D picture;
uniform sampler2D soft;
uniform sampler2D curve;
uniform float sharpness;
uniform float warmth;
uniform float saturation;
in vec2 place;
out vec4 result;

const vec3 LUMA = vec3(.2126, .7152, .0722);

float getLevel(float level) {
  float index = clamp(level, 0., 1.) * 255.;
  float low = floor(index);
  float from = texelFetch(curve, ivec2(low, 0), 0).r;
  float to = texelFetch(curve, ivec2(min(low + 1., 255.), 0), 0).r;
  return mix(from, to, index - low);
}

vec3 getTone(vec4 color) {
  return color.rgb / max(color.a, .001);
}

void main() {
  vec4 color = textureLod(picture, place, 0.);
  vec3 tone = getTone(color);
  tone += (tone - getTone(textureLod(soft, place, 0.))) * sharpness;
  vec3 gain = vec3(1. + warmth, 1, 1. - warmth);
  tone *= gain / dot(gain, LUMA);
  tone = vec3(getLevel(tone.r), getLevel(tone.g), getLevel(tone.b));
  tone = mix(vec3(dot(tone, LUMA)), tone, saturation);
  result = vec4(clamp(tone, 0., 1.) * color.a, color.a);
}`;

/** @typedef {{ blur: number, detail: number }} Radiuses - in pixels */

/**
 * @param {ImageLight} light
 * @param {number} side - the longer side of the whole picture
 * @returns {Radiuses} zeros if there is nothing to do
 */
let getRadiuses = ({ blur = 0, sharpness = 0 }, side) => ({
  blur: blur / 100 * BLUR_LIMIT * side,
  detail: sharpness ? Math.max(DETAIL_MIN, side * DETAIL_SHARE) : 0,
});

/**
 * @param {ImageLight} light
 * @param {number} side - the longer side of the whole picture
 * @returns {number} how far the result depends on other pixels
 */
export function getReach(light, side) {
  let { blur, detail } = getRadiuses(light, side);
  return Math.ceil((blur + detail) * 3);
}

let isSupported = false;

/** WebGL can be turned off in the browser */
export function canChangeLight() {
  isSupported ||= Boolean(document.createElement('canvas').getContext('webgl2'));
  return isSupported;
}

/** Changes light and color of a picture, or of its part. The result is on its canvas */
export class LightRenderer {

  canvas = document.createElement('canvas');

  /** @type {HTMLCanvasElement | null} */
  #source = null;

  /** @type {[ImageLight, number, number] | null} */
  #shown = null;

  /** @type {WebGL2RenderingContext} */
  #gl;

  /** @type {Record<string, WebGLProgram>} */
  #programs;

  /** @type {Record<string, WebGLTexture>} */
  #textures;

  /** @type {WebGLFramebuffer} */
  #frame;

  #hasSmallCopies = false;

  constructor() {
    this.#gl = this.canvas.getContext('webgl2', {
      antialias: false,
      depth: false,
    });
    this.canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.#init();
      if (this.#source && this.#shown) {
        this.setSource(this.#source);
        this.render(...this.#shown);
      }
    });
    this.#init();
  }

  /** The graphics card can take the memory back at any time */
  get isLost() {
    return this.#gl.isContextLost();
  }

  #init() {
    let gl = this.#gl;
    this.#programs = {
      blur: this.#getProgram(BLUR),
      tone: this.#getProgram(TONE),
    };
    this.#textures = Object.fromEntries(['picture', 'half', 'blurred', 'soft', 'curve'].map((name) => [name, gl.createTexture()]));
    this.#frame = gl.createFramebuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(CORNERS), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }

  /** @param {string} fragment */
  #getProgram(fragment) {
    let gl = this.#gl;
    let program = gl.createProgram();
    [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]].forEach(([type, text]) => {
      let shader = gl.createShader(/** @type {number} */ (type));
      gl.shaderSource(shader, /** @type {string} */ (text));
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    });
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
      throw new Error(`Light and color do not work in this browser: ${gl.getProgramInfoLog(program)}`);
    }
    return program;
  }

  /**
   * @param {string} name
   * @param {number} filter
   */
  #bind(name, filter = this.#gl.LINEAR) {
    let gl = this.#gl;
    gl.bindTexture(gl.TEXTURE_2D, this.#textures[name]);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter === gl.NEAREST ? filter : gl.LINEAR);
  }

  /** @param {HTMLCanvasElement} source */
  setSource(source) {
    let gl = this.#gl;
    let { width, height } = source;
    this.#source = source;
    this.#hasSmallCopies = false;
    this.canvas.width = width;
    this.canvas.height = height;
    this.#bind('picture');
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    ['half', 'blurred', 'soft'].forEach((name) => {
      this.#bind(name);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, width, height, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    });
  }

  /**
   * @param {string} name - of a program
   * @param {string | null} target - texture, the canvas without it
   * @param {Record<string, number | [number, number]>} values
   */
  #draw(name, target, values) {
    let gl = this.#gl;
    let program = this.#programs[name];
    gl.bindFramebuffer(gl.FRAMEBUFFER, target ? this.#frame : null);
    if (target) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.#textures[target], 0);
    }
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.useProgram(program);
    Object.entries({
      // The first row of a canvas is at the top
      direction: target ? 1 : -1,
      ...values,
    }).forEach(([key, value]) => {
      let location = gl.getUniformLocation(program, key);
      if (Array.isArray(value)) {
        gl.uniform2f(location, value[0], value[1]);
      } else {
        gl.uniform1f(location, value);
      }
    });
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /**
   * @param {string} from
   * @param {number} radius
   * @param {string} to
   */
  #blur(from, radius, to) {
    let gl = this.#gl;
    let step = radius / 4;
    let level = Math.max(0, Math.log2(step));
    gl.activeTexture(gl.TEXTURE0);
    this.#bind(from, level ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    if (level && !this.#hasSmallCopies) {
      gl.generateMipmap(gl.TEXTURE_2D);
      this.#hasSmallCopies = true;
    }
    this.#draw('blur', 'half', {
      stride: [step / this.canvas.width, 0],
      level,
    });
    this.#bind('half');
    this.#draw('blur', to, {
      stride: [0, step / this.canvas.height],
      level: 0,
    });
  }

  /**
   * @param {ImageLight} light
   * @param {number} side - the longer side of the whole picture
   * @param {number} [density] - pixels of the source for a pixel of the picture
   */
  render(light, side, density = 1) {
    let gl = this.#gl;
    this.#shown = [light, side, density];
    let { blur, detail } = getRadiuses(light, side);
    let picture = 'picture';
    if (blur) {
      this.#blur(picture, blur * density, 'blurred');
      picture = 'blurred';
    }
    if (detail) {
      this.#blur(picture, detail * density, 'soft');
    }
    let program = this.#programs.tone;
    gl.useProgram(program);
    [picture, detail ? 'soft' : picture, 'curve'].forEach((name, index) => {
      gl.activeTexture(gl.TEXTURE0 + index);
      this.#bind(name, name === 'curve' ? gl.NEAREST : gl.LINEAR);
      gl.uniform1i(gl.getUniformLocation(program, ['picture', 'soft', 'curve'][index]), index);
    });
    let curve = getLightCurve(light);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, curve.length, 1, 0, gl.RED, gl.FLOAT, curve);
    this.#draw('tone', null, {
      sharpness: (light.sharpness || 0) / 100 * SHARPNESS_LIMIT,
      warmth: (light.warmth || 0) / 100 * WARMTH_LIMIT,
      saturation: 1 + (light.saturation || 0) / 100,
    });
  }

  destroy() {
    this.#source = null;
    this.#gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
}

export default LightRenderer;
