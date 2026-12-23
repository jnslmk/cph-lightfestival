import * as T from "three";

// Bake soft self-shadowing on the two static posed meshes once. Orthographic
// projections from above and either side pick up the brim, chin, sleeves and
// overhanging folds. No shadow pass is needed as the visitor walks around.
export function finishFigures(pair: T.Group) {
  const meshes = pair.children.filter(
    (m): m is T.Mesh<T.BufferGeometry, T.MeshStandardMaterial> =>
      m instanceof T.Mesh && m.material instanceof T.MeshStandardMaterial,
  );
  const grainMap = grain();
  for (const { material, geometry } of meshes) {
    if (material.metalness > 0.25) {
      material.onBeforeCompile = reflections;
    } else if (material.name === "skin" || material.name === "fabric") {
      detail(material, grainMap);
    }
    if (!geometry.hasAttribute("color")) {
      const n = geometry.attributes.position.count;
      geometry.setAttribute(
        "color",
        new T.BufferAttribute(new Float32Array(3 * n).fill(1), 3),
      );
      material.vertexColors = true;
    }
  }
  const size = 768;
  const depth = new Float32Array(size * size);
  const casts = meshes.filter((m) => !m.material.transparent);
  const projections = casts.map(({ geometry: g }) => ({
    g,
    projected: new Float32Array(g.attributes.position.count * 3),
  }));
  for (const [dx, dy] of [
    [-0.85, 0.65],
    [0.85, 0.65],
    [-0.35, 1.35],
    [0.35, 1.35],
    [0, 0.32],
  ]) {
    depth.fill(-Infinity);
    for (const { g, projected: p } of projections) {
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const z = pos.getZ(i);
        p[i * 3] = size / 2 + 270 * (pos.getX(i) - dx * z);
        p[i * 3 + 1] = size / 2 + 270 * (pos.getY(i) - 1.12 - dy * z);
        p[i * 3 + 2] = z;
      }
      rasterize(g, p, depth, size);
    }
    for (const { g, projected: p } of projections) {
      const { color, normal } = g.attributes;
      for (let i = 0; i < color.count; i++) {
        const nx = normal.getX(i),
          ny = normal.getY(i),
          nz = normal.getZ(i);
        const facing = Math.abs(nx * dx + ny * dy + nz);
        const k = Math.round(p[3 * i + 1]) * size + Math.round(p[3 * i]);
        if (k < 0 || k >= depth.length) continue;
        const dz = depth[k] - p[i * 3 + 2];
        if (dz < 0.004 || dz > 0.28 || facing < 0.08) continue;
        const shadow =
          0.225 *
          Math.min(1, facing) *
          Math.min(1, (dz - 0.004) * 95) *
          (1 - dz / 0.28);
        color.setXYZ(
          i,
          color.getX(i) * (1 - shadow * 0.87),
          color.getY(i) * (1 - shadow),
          color.getZ(i) * (1 - shadow),
        );
      }
    }
  }
}

// Analytic reflections of the light bars, pale sky and quay on polished
// metal and lenses. The highlights follow the viewer and surface curvature.
function reflections(shader: T.WebGLProgramParametersWithUniforms) {
  shader.fragmentShader = shader.fragmentShader.replace(
    "#include <opaque_fragment>",
    `
    vec3 ray = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
    float bands = sin(18.*atan(ray.x,ray.z));
    float bars = smoothstep(.7,1.,bands)*(1.-smoothstep(.15,.85,abs(ray.y)));
    vec3 tint = mix(vec3(1.,.22,.42),vec3(.23,.52,1.),.5+.5*ray.x);
    vec3 skyline = vec3(.24,.32,.49)*smoothstep(.01,.12,ray.y);
    skyline += vec3(1.,.87,.69)*pow(max(0.,dot(ray,normalize(vec3(.4,.55,.72)))),18.);
    skyline += tint*bars*.61 + vec3(.08,.04,.05)*(1.-ray.y);
    outgoingLight += skyline * metalness * diffuseColor.rgb;
    #include <opaque_fragment>
  `,
  );
}

// The depth and paving passes share the same indexed triangle rasterizer.
export function rasterize(
  g: T.BufferGeometry,
  p: Float32Array,
  depth: Float32Array,
  size: number,
) {
  const ids = g.index!.array;
  for (let i = 0; i < ids.length; i += 3) {
    const a = ids[i] * 3,
      b = ids[i + 1] * 3,
      c = ids[i + 2] * 3;
    const x = p[a],
      y = p[a + 1],
      z = p[a + 2];
    const bx = p[b] - x,
      by = p[b + 1] - y,
      cx = p[c] - x,
      cy = p[c + 1] - y;
    const area = bx * cy - cx * by;
    if (Math.abs(area) < 0.01) continue;
    const left = Math.max(0, Math.ceil(Math.min(x, p[b], p[c])));
    const right = Math.min(size - 1, Math.floor(Math.max(x, p[b], p[c])));
    const top = Math.max(0, Math.ceil(Math.min(y, p[b + 1], p[c + 1])));
    const bottom = Math.min(
      depth.length / size - 1,
      Math.floor(Math.max(y, p[b + 1], p[c + 1])),
    );
    for (let v = top; v <= bottom; v++)
      for (let u = left; u <= right; u++) {
        const s = ((u - x) * cy - (v - y) * cx) / area;
        const t = ((v - y) * bx - (u - x) * by) / area;
        if (s < 0 || t < 0 || s + t > 1) continue;
        const k = v * size + u;
        depth[k] = Math.max(
          depth[k],
          z + s * (p[b + 2] - z) + t * (p[c + 2] - z),
        );
      }
  }
}

// A small seamless noise field gives the static models fine-scale variation.
// Sample in metres so a pore or a thread stays the same size across UV seams.
function grain() {
  const values = new Uint8Array(128 * 128);
  let seed = 375;
  for (let i = 0; i < values.length; i++) {
    seed = (seed * 16807) % 2147483647;
    values[i] = seed % 256;
  }
  const map = new T.DataTexture(values, 128, 128, T.RedFormat);
  map.wrapS = map.wrapT = T.RepeatWrapping;
  map.magFilter = T.LinearFilter;
  map.generateMipmaps = true;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.needsUpdate = true;
  return map;
}

function detail(material: T.MeshStandardMaterial, map: T.DataTexture) {
  const skin = material.name === "skin";
  material.customProgramCacheKey = () => material.name;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.grainMap = { value: map };
    shader.vertexShader =
      "varying vec3 localPos;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        `
      #include <begin_vertex>
      localPos=position;
    `,
      );
    shader.fragmentShader =
      "varying vec3 localPos;\nuniform sampler2D grainMap;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        `
      #include <color_fragment>
      vec2 sampleAt=localPos.xy+localPos.z*vec2(.61,-.77);
      float fine=texture2D(grainMap,sampleAt*9.).r-.5;
      float fleck=texture2D(grainMap,sampleAt*2.7).r-.5;
      float coarse=texture2D(grainMap,sampleAt*.66).r-.5;
      ${
        skin
          ? `
      diffuseColor.rgb*=1.+.17*fine+.065*fleck+vec3(.025,.092,.098)*coarse;
      diffuseColor.rgb*=1.-.2*smoothstep(.33,.49,fleck)*smoothstep(.0,.32,coarse);
      `
          : `
      diffuseColor.rgb*=1.+.32*fine+.1*fleck+.06*coarse;
      `
      }
    `,
      );
  };
}
