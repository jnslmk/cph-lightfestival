import * as T from "three";
import { occlusion, type Occlusion } from "./beam";
import type { Rod } from "./outline";
import { wall } from "./wash";

// The lit cells of every tube, one instanced quad each, facing the eye.
// The opal cores are drawn sharp. Their halos overlap many times over, so they
// go through a buffer with a sixteenth of the pixels.
const reach = 0.7,
  shrink = 4;
export function tubes(
  rows: Rod[],
  shared: Occlusion,
  paint: T.Texture,
  wallLight: T.Texture,
) {
  const wide = Math.max(...rows.map((r) => r.cells));
  const data = new Uint8Array(wide * rows.length * 4);
  const cells = new T.DataTexture(data, wide, rows.length);
  cells.needsUpdate = true;
  const geometry = new T.InstancedBufferGeometry();
  geometry.setIndex([0, 1, 2, 2, 1, 3]);
  geometry.setAttribute(
    "position",
    new T.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, -1, 1, 0, 1, 1, 0], 3),
  );
  const instanced = (size: number, list: number[]) =>
    new T.InstancedBufferAttribute(new Float32Array(list), size);
  geometry.setAttribute(
    "head",
    instanced(
      3,
      rows.flatMap((r) => r.a),
    ),
  );
  geometry.setAttribute(
    "tail",
    instanced(
      3,
      rows.flatMap((r) => r.b),
    ),
  );
  geometry.setAttribute(
    "row",
    instanced(
      2,
      rows.flatMap((r, i) => [i, r.cells]),
    ),
  );
  geometry.instanceCount = rows.length;
  const additive = {
    transparent: true,
    depthTest: false,
    depthWrite: false,
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
  };
  const lamp = (canvas: T.IUniform<T.Vector2>, pad: number, body: string) => {
    const mesh = new T.Mesh(
      geometry,
      new T.ShaderMaterial({
        ...additive,
        uniforms: { cells: { value: cells }, ...shared, canvas },
        vertexShader: `attribute vec3 head,tail;attribute vec2 row;
 varying vec2 at,away;varying float span;flat varying ivec2 place;
 void main(){
 vec3 a=(viewMatrix*vec4(head,1.)).xyz,b=(viewMatrix*vec4(tail,1.)).xyz,m=.5*(a+b);
 // Lay the quad across the line of sight, with its long side along the tube.
 vec3 toEye=-normalize(m),d=b-a;d-=dot(d,toEye)*toEye;
 span=length(d);
 vec3 e=span>.001?d/span:normalize(cross(toEye,vec3(0.,1.,.01)));
 at=vec2(position.x*(.5*span+${pad}),position.y*${pad});
 away=vec2(-a.z,-b.z);place=ivec2(row);
 gl_Position=projectionMatrix*vec4(m+e*at.x+cross(toEye,e)*at.y,1.);}`,
        fragmentShader: `varying vec2 at,away;varying float span;flat varying ivec2 place;
 uniform sampler2D cells;${occlusion}
 vec3 cell(int i){return pow(texelFetch(cells,ivec2(clamp(i,0,place.y-1),place.x),0).rgb,vec3(.65));}
 void main(){
 float u=clamp(at.x/max(span,.001)+.5,0.,1.),over=max(0.,abs(at.x)-.5*span);
 float d=length(vec2(over,at.y));
 float k=u*float(place.y),i=floor(k),f=k-i;${body}
 if(max(light.r,max(light.g,light.b))<.003)discard;
 gl_FragColor=vec4(light*seen(mix(away.x,away.y,u)),1.);}`,
      }),
    );
    mesh.frustumCulled = false;
    return mesh;
  };
  // Neighbouring groups melt into each other in the outer sixth, as on the line,
  // and a faint seam still shows where one ends.
  const cores = lamp(
    shared.canvas,
    0.03,
    `
 vec3 c=mix(cell(int(i)),cell(int(i)+(f<.5?-1:1)),.5*smoothstep(.34,.5,abs(f-.5)));
 float aa=fwidth(at.y),far=smoothstep(.02,.06,aa);
 float core=1.-smoothstep(.021-aa*.5,.021+aa*.75,d);
 float peak=max(c.r,max(c.g,c.b)),lens=1.-min(1.,d*d/.00044);
 float seam=mix(.88+.12*smoothstep(0.,.16,.5-abs(f-.5)),.97,far);
 vec3 light=mix(c,vec3(peak),(.18+.5*lens)*sqrt(peak))*core*seam*1.25;`,
  );
  const mist = { value: new T.Vector2(1, 1) };
  const halos = lamp(
    mist,
    reach,
    `
 float j=floor(k-.5);
 vec3 soft=mix(cell(int(j)),cell(int(j)+1),smoothstep(0.,1.,k-.5-j));
 vec3 light=soft*(.62*exp(-d*24.)+.27*exp(-d*8.)+.1*exp(-d*3.4))*(1.-smoothstep(.2,${reach},d));`,
  );
  const target = new T.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const haze = new T.Scene();
  haze.add(halos);
  const veil = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      ...additive,
      uniforms: { mist: { value: target.texture } },
      vertexShader: `varying vec2 c;void main(){c=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `varying vec2 c;uniform sampler2D mist;
 void main(){vec3 l=texture2D(mist,c).rgb;
 float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
 gl_FragColor=vec4(l+grain*.006*step(.001,l.r+l.g+l.b),1.);}`,
    }),
  );
  veil.frustumCulled = false;
  // Glow of the nearer tubes on the printed wall.
  const wash = new T.Mesh(
    new T.PlaneGeometry(wall.w, wall.h),
    new T.ShaderMaterial({
      ...additive,
      uniforms: {
        paint: { value: paint },
        light: { value: wallLight },
        ...shared,
      },
      vertexShader: `varying vec2 c;void main(){c=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 c;uniform sampler2D paint,light;${occlusion}
 void main(){vec3 l=texture2D(light,c).rgb;l*=l*${wall.scale.toFixed(2)};l/=1.+.45*max(l.r,max(l.g,l.b));
 gl_FragColor=vec4(sqrt(texture2D(paint,c).rgb)*l*seen(),1.);}`,
    }),
  );
  wash.position.set(0, wall.y + wall.h / 2, wall.z + 0.01);
  const group = new T.Group();
  group.add(wash, veil, cores);
  return {
    group,
    haze,
    // Draw the halos for this frame. Call it before the group is rendered.
    scatter(renderer: T.WebGLRenderer, camera: T.Camera) {
      const { x, y } = shared.canvas.value;
      mist.value.set(Math.ceil(x / shrink), Math.ceil(y / shrink));
      target.setSize(mist.value.x, mist.value.y);
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(haze, camera);
      renderer.setRenderTarget(null);
    },
    load(frame: Uint8Array) {
      let i = 0;
      rows.forEach((row, y) => {
        for (let x = 0; x < row.cells; x++, i++)
          data.set(frame.subarray(i * 3, i * 3 + 3), (y * wide + x) * 4);
      });
      cells.needsUpdate = true;
    },
  };
}
