import { Matrix4, Vector3, Color } from "three";

// CPU path for browsers without WebGL2. The RB-01 uses an orthographic
// camera, so depth, lighting and texture coordinates interpolate linearly.
export function softwareRenderer(canvas) {
  const context = canvas.getContext("2d");
  const textures = new WeakMap();
  const view = new Matrix4(),
    mvp = new Matrix4();
  const point = new Vector3(),
    normal = new Vector3();
  const key = new Vector3(-5, 8, 5).normalize(),
    rim = new Vector3(2, 4, -4).normalize();
  const base = new Color();
  let width, height, buffer, depth;
  const vertices = Array.from({ length: 3 }, () => ({}));

  function drawMesh(mesh) {
    const { material, geometry, matrixWorld } = mesh;
    const { position, uv, normal: normals } = geometry.attributes;
    const indices = geometry.index?.array;
    mvp.multiplyMatrices(view, matrixWorld);
    base.copy(material.color).convertLinearToSRGB().multiplyScalar(255);
    const map = material.map?.image;
    if (map && !textures.has(map)) {
      textures.set(
        map,
        map.getContext("2d").getImageData(0, 0, map.width, map.height).data,
      );
    }
    const texture = textures.get(map);
    const count = indices?.length ?? position.count;
    for (let i = 0; i < count; i += 3) {
      for (let k = 0; k < 3; k++) {
        const index = indices ? indices[i + k] : i + k;
        const v = vertices[k];
        point.fromBufferAttribute(position, index).applyMatrix4(mvp);
        v.x = ((point.x + 1) * width) / 2 - 0.5;
        v.y = ((1 - point.y) * height) / 2 - 0.5;
        v.z = point.z;
        if (texture) {
          v.u = uv.getX(index) * (map.width - 1);
          v.v = (1 - uv.getY(index)) * (map.height - 1);
        } else {
          normal
            .fromBufferAttribute(normals, index)
            .transformDirection(matrixWorld);
          v.light = Math.sqrt(
            0.34 +
              0.12 * normal.y +
              0.69 * Math.max(0, key.dot(normal)) +
              0.43 * Math.max(0, rim.dot(normal)),
          );
        }
      }
      triangle(...vertices, texture, map?.width, material.opacity);
    }
  }

  function triangle(a, b, c, texture, stride, opacity) {
    const bx = b.x - a.x,
      by = b.y - a.y,
      cx = c.x - a.x,
      cy = c.y - a.y;
    const area = bx * cy - by * cx;
    if (area >= -1e-7) return;
    const left = Math.max(0, Math.ceil(Math.min(a.x, b.x, c.x)));
    const right = Math.min(width - 1, Math.floor(Math.max(a.x, b.x, c.x)));
    const top = Math.max(0, Math.ceil(Math.min(a.y, b.y, c.y)));
    const bottom = Math.min(height - 1, Math.floor(Math.max(a.y, b.y, c.y)));
    const pixels = buffer.data;
    for (let y = top; y <= bottom; y++) {
      let p = y * width + left;
      for (let x = left; x <= right; x++, p++) {
        const v = ((x - a.x) * cy - (y - a.y) * cx) / area;
        const w = ((y - a.y) * bx - (x - a.x) * by) / area;
        const u = 1 - v - w;
        if (u < 0 || v < 0 || w < 0) continue;
        const z = a.z * u + b.z * v + c.z * w;
        if (z >= depth[p]) continue;
        const dest = p * 4;
        if (texture) {
          const tx = Math.round(a.u * u + b.u * v + c.u * w);
          const ty = Math.round(a.v * u + b.v * v + c.v * w);
          const source = (ty * stride + tx) * 4;
          const alpha = (texture[source + 3] * opacity) / 255;
          if (!alpha) continue;
          const behind = (pixels[dest + 3] * (1 - alpha)) / 255;
          const total = behind + alpha;
          for (let k = 0; k < 3; k++)
            pixels[dest + k] =
              (texture[source + k] * alpha + pixels[dest + k] * behind) / total;
          pixels[dest + 3] = 255 * total;
        } else {
          depth[p] = z;
          const light = u * a.light + v * b.light + w * c.light;
          pixels[dest] = base.r * light;
          pixels[dest + 1] = base.g * light * 0.985;
          pixels[dest + 2] = base.b * light * 0.96;
          pixels[dest + 3] = 255;
        }
      }
    }
  }
  return {
    setSize(w, h) {
      const ratio = Math.min(2, 1150 / Math.max(w, h));
      width = canvas.width = Math.max(1, Math.round(w * ratio));
      height = canvas.height = Math.max(1, Math.round(h * ratio));
      buffer = context.createImageData(width, height);
      depth = new Float32Array(width * height);
    },
    render(scene, camera) {
      camera.updateMatrixWorld();
      scene.updateMatrixWorld();
      view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      buffer.data.fill(0);
      depth.fill(Infinity);
      // Draw decals, glass and contact shadows against the opaque depth buffer.
      const decals = [];
      scene.traverseVisible((obj) => {
        if (!obj.isMesh) return;
        if (obj.material.map) decals.push(obj);
        else drawMesh(obj);
      });
      for (const obj of decals) drawMesh(obj);
      context.putImageData(buffer, 0, 0);
    },
  };
}
