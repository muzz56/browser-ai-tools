import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react';

const VS = `attribute vec2 p; varying vec2 uv; void main(){ uv = vec2(p.x * .5 + .5, .5 - p.y * .5); gl_Position = vec4(p, 0., 1.); }`;
// Parallax with a few refinement steps: each pixel looks up its depth, shifts, and re-samples the
// depth at the shifted point, which keeps edges from smearing as much as a single lookup.
const FS = `precision mediump float;
varying vec2 uv; uniform sampler2D img; uniform sampler2D dep; uniform vec2 off; uniform float focus;
void main(){
  float d = texture2D(dep, uv).r;
  vec2 q = uv;
  for (int i = 0; i < 4; i++) { q = uv + off * (d - focus); d = texture2D(dep, q).r; }
  gl_FragColor = texture2D(img, clamp(q, 0.001, 0.999));
}`;

export interface ParallaxHandle {
  canvas: HTMLCanvasElement | null;
  /** Plays one full wiggle loop, calling back each frame (used for recording). */
  loop: (ms: number) => Promise<void>;
}

function compile(gl: WebGLRenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src);
  gl.compileShader(s);
  return s;
}

/** Draws a photo with a depth map as a 3D parallax picture that follows the pointer. */
export const Parallax = forwardRef<ParallaxHandle, { image: ImageBitmap; depth: ImageData; strength: number; wiggle: boolean; focus: number }>(function Parallax(
  { image, depth, strength, wiggle, focus },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const state = useRef({ x: 0, y: 0, tx: 0, ty: 0, hover: false, raf: 0, draw: () => {}, t0: performance.now(), forced: null as null | ((t: number) => [number, number]) });
  const props = useRef({ strength, wiggle, focus });
  props.current = { strength, wiggle, focus };

  useEffect(() => {
    const canvas = canvasRef.current!;
    canvas.width = image.width;
    canvas.height = image.height;
    const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, premultipliedAlpha: false })!;
    if (!gl) return;
    const prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'p');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const tex = (unit: number, src: TexImageSource) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    };
    tex(0, image);
    tex(1, depth);
    gl.uniform1i(gl.getUniformLocation(prog, 'img'), 0);
    gl.uniform1i(gl.getUniformLocation(prog, 'dep'), 1);
    const uOff = gl.getUniformLocation(prog, 'off');
    const uFocus = gl.getUniformLocation(prog, 'focus');
    gl.viewport(0, 0, canvas.width, canvas.height);

    const s = state.current;
    s.draw = () => {
      gl.uniform2f(uOff, s.x * props.current.strength, s.y * props.current.strength);
      gl.uniform1f(uFocus, props.current.focus);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    };
    const tick = (now: number) => {
      const p = props.current;
      if (s.forced) [s.tx, s.ty] = s.forced(now);
      else if (p.wiggle && !s.hover) {
        const a = ((now - s.t0) / 2600) * Math.PI * 2;
        s.tx = Math.cos(a) * 0.6;
        s.ty = Math.sin(a) * 0.35;
      }
      const k = s.forced ? 1 : 0.12;
      s.x += (s.tx - s.x) * k;
      s.y += (s.ty - s.y) * k;
      s.draw();
      const settled = Math.abs(s.tx - s.x) < 0.001 && Math.abs(s.ty - s.y) < 0.001;
      s.raf = !settled || s.forced || (p.wiggle && !s.hover) ? requestAnimationFrame(tick) : 0;
    };
    const kick = () => {
      if (!s.raf) s.raf = requestAnimationFrame(tick);
    };
    (s as any).kick = kick;
    kick();
    return () => {
      cancelAnimationFrame(s.raf);
      s.raf = 0;
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, [image, depth]);

  useEffect(() => {
    (state.current as any).kick?.();
  }, [strength, wiggle, focus]);

  useImperativeHandle(ref, () => ({
    get canvas() {
      return canvasRef.current;
    },
    loop: (ms) =>
      new Promise<void>((resolve) => {
        const s = state.current;
        const start = performance.now();
        s.forced = (now) => {
          const t = Math.min(1, (now - start) / ms);
          if (t >= 1) {
            s.forced = null;
            resolve();
          }
          const a = t * Math.PI * 2;
          return [Math.cos(a) * 0.6, Math.sin(a) * 0.35];
        };
        (s as any).kick?.();
      }),
  }));

  const move = (e: React.PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    const s = state.current;
    s.hover = true;
    s.tx = ((e.clientX - r.left) / r.width) * 2 - 1;
    s.ty = ((e.clientY - r.top) / r.height) * 2 - 1;
    (s as any).kick?.();
  };

  return (
    <canvas
      ref={canvasRef}
      className="block max-h-[min(70vh,640px)] max-w-full touch-pan-y rounded-2xl"
      onPointerMove={move}
      onPointerDown={move}
      onPointerLeave={() => {
        const s = state.current;
        s.hover = false;
        s.tx = 0;
        s.ty = 0;
        state.current.t0 = performance.now();
        (s as any).kick?.();
      }}
      role="img"
      aria-label="Your photo with a 3D parallax effect. Move the pointer over it to look around."
    />
  );
});
