<script>
  import { onMount } from "svelte";
  let canvas;
  onMount(() => {
    const ctx = canvas.getContext("2d");
    const { sin, cos, PI } = Math;
    // Trace a tube around a trefoil, using a radial vector perpendicular to its tangent.
    function point(t, u) {
      const a = 2 + cos(3 * t),
        b = -3 * sin(3 * t),
        c = 3 * cos(3 * t);
      const speed = Math.hypot(b, 2 * a, c);
      const x =
        a +
        0.68 * (cos(3 * t) * cos(u) + (2 * a * sin(3 * t) * sin(u)) / speed);
      const y = (-0.68 * 3 * sin(u)) / speed;
      return [x * cos(2 * t) - y * sin(2 * t), x * sin(2 * t) + y * cos(2 * t)];
    }
    ctx.translate(500, 500);
    ctx.scale(134, 134);
    ctx.strokeStyle = "#8dffc2";
    ctx.lineWidth = 0.007;
    for (let lines of [36, 156]) {
      ctx.beginPath();
      for (let i = 0; i < lines; i++) {
        const u = (2 * PI * i) / lines;
        const steps = lines === 36 ? 400 : 60;
        for (let j = 0; j <= steps; j++) {
          const v = (2 * PI * j) / steps;
          const [x, y] = lines === 36 ? point(v, u) : point(u, v);
          if (!j) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      }
      ctx.stroke();
    }
  });
</script>

<canvas aria-hidden="true" bind:this={canvas} width="1000" height="1000"
></canvas>

<style>
  canvas {
    position: absolute;
    width: max(74vw, 75vh);
    right: -8%;
    bottom: -45%;
    opacity: 0.7;
    filter: drop-shadow(0 0 5px #76ffa6);
    pointer-events: none;
  }
</style>
