<script>
  import { onMount, tick } from "svelte";
  import { navigate } from "astro:transitions/client";
  import { lastSession } from "./session";
  import { resume } from "../profile";
  import ArrowLeft from "phosphor-svelte/lib/ArrowLeftIcon";
  import ArrowRight from "phosphor-svelte/lib/ArrowRightIcon";
  import External from "phosphor-svelte/lib/ArrowUpRightIcon";
  import Return from "phosphor-svelte/lib/ArrowElbowDownLeftIcon";
  import Rotate from "phosphor-svelte/lib/ArrowsClockwiseIcon";
  import Reset from "phosphor-svelte/lib/ArrowCounterClockwiseIcon";
  let { posts } = $props();
  let stage, canvas, keyTarget, drag, moved, display, ready;
  let destination = $state("/os/"),
    preview = $state(""),
    lit = $state(false),
    returning = $state(false),
    powering = $state(false);
  function loadPage(url) {
    if (preview !== url) {
      preview = url;
      lit = false;
      ready = {};
      ready.promise = new Promise((resolve) => {
        ready.resolve = resolve;
      });
    }
    return ready.promise;
  }
  function loaded(url) {
    if (preview !== url) return;
    lit = true;
    ready.resolve();
  }
  let model = $state.raw(null),
    software = $state(false),
    booting = $state(false),
    pressing = $state(false),
    turned = $state(false);
  onMount(() => {
    let gone = false;
    const { route } = lastSession();
    if (
      route === "/os/" ||
      posts.some((url) => url === route || url === route + "/")
    ) {
      returning = true;
      destination = route === "/os/" ? "/os/?resume" : route;
    }
    loadPage(destination);
    async function start() {
      const { createMachine, gpuRenderer } = await import("./machine.js");
      if (gone) return;
      const useCPU = async () => {
        if (gone || software) return;
        software = true;
        model?.dispose();
        model = null;
        // A WebGL canvas cannot be reused for a 2D rendering context.
        const [{ softwareRenderer }] = await Promise.all([
          import("./software-renderer.js"),
          tick(),
        ]);
        if (gone) return;
        model = createMachine(
          canvas,
          keyTarget,
          display,
          softwareRenderer(canvas),
        );
      };
      let renderer;
      try {
        renderer = gpuRenderer(canvas);
      } catch (error) {
        console.warn(
          "Could not initialize WebGL2. Using CPU rendering.",
          error,
        );
      }
      if (!renderer) return useCPU();
      canvas.addEventListener("webglcontextlost", useCPU, { once: true });
      model = createMachine(canvas, keyTarget, display, renderer);
    }
    start();
    return () => {
      gone = true;
      model?.dispose();
    };
  });
  $effect(() => {
    model?.press(pressing || booting);
  });
  function move(e) {
    if (!drag || booting) return;
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    model?.rotate(
      (dx * 6) / canvas.clientWidth,
      (dy * 2) / canvas.clientHeight,
    );
    drag = { x: e.clientX, y: e.clientY, moved: true };
    turned = true;
  }
  function keyboard(e) {
    if (e.key === "Enter" && !e.repeat && e.target === document.body) boot(e);
    if (
      !booting &&
      e.target === canvas.parentElement &&
      e.key.startsWith("Arrow")
    ) {
      e.preventDefault();
      const [x, y] = {
        ArrowLeft: [-0.23, 0],
        ArrowRight: [0.23, 0],
        ArrowUp: [0, 0.1],
        ArrowDown: [0, -0.1],
      }[e.key];
      model?.rotate(x, y);
      turned = true;
    }
  }
  async function boot(e) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (booting) return;
    booting = true;
    const url = e.currentTarget?.getAttribute?.("href") || destination;
    if (!model || matchMedia("(prefers-reduced-motion: reduce)").matches) {
      await navigate(url);
      return;
    }
    const page = loadPage(url);
    // Never trap navigation behind a slow or failed preview.
    await Promise.all([
      model.boot(),
      Promise.race([page, new Promise((resolve) => setTimeout(resolve, 2000))]),
    ]);
    if (!stage?.isConnected) return;
    if (lit) {
      powering = true;
      if (!returning) {
        await display.animate(
          [
            { clipPath: "inset(49.8% 46%)", filter: "brightness(5)" },
            { clipPath: "inset(49% 0)", filter: "brightness(3)", offset: 0.28 },
            { clipPath: "inset(0)", filter: "brightness(1)" },
          ],
          { duration: 330, easing: "ease-out", fill: "forwards" },
        ).finished;
      }
      const box = display.getBoundingClientRect();
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      const timing = {
        duration: 820,
        easing: "cubic-bezier(.58,0,.19,1)",
        fill: "forwards",
      };
      // Move the case and its aperture together with a single camera scale.
      const width = parseFloat(display.style.width);
      const height = parseFloat(display.style.height);
      const initial = box.width / width;
      const cover = Math.max(width / innerWidth, height / innerHeight);
      stage.style.transformOrigin = x + "px " + y + "px";
      stage.animate(
        [
          { transform: "none" },
          {
            transform: `translate(${innerWidth / 2 - x}px,${innerHeight / 2 - y}px) scale(${1 / initial})`,
          },
        ],
        timing,
      );
      // Ease the crop away as the camera advances. Compensate for the parent
      // zoom so the page grows monotonically and never overshoots full size.
      const pageFrames = Array.from({ length: 25 }, (_, i) => {
        const t = i / 24;
        const apertureScale = initial + (1 - initial) * t;
        const pageScale = initial * cover + (1 - initial * cover) * t;
        return {
          transform: `scale(${pageScale / apertureScale})`,
        };
      });
      display.querySelector("iframe").animate(pageFrames, timing);
      await display.animate(
        [
          { transform: display.style.transform, borderRadius: "10%" },
          {
            transform: `translate(${(innerWidth - width) / 2}px,${(innerHeight - height) / 2}px)`,
            borderRadius: "0",
          },
        ],
        timing,
      ).finished;
      document.addEventListener(
        "astro:before-swap",
        (event) => {
          event.newDocument.documentElement.dataset.boot = "";
        },
        { once: true },
      );
    }
    await navigate(url);
  }
</script>

<svelte:window
  onkeydown={keyboard}
  onpointerup={() => (pressing = false)}
  onpointercancel={() => (pressing = false)}
/>
<div class={["stage", { pressed: pressing || booting }]} bind:this={stage}>
  <header>
    <img src="/rb.svg" alt="RB" width="56" />
    <nav>
      <a href="/os/" onclick={boot}>Work</a><a
        href="/os/?app=blog"
        onclick={boot}>Blog</a
      ><a href={resume.url}>{resume.label} <External weight="bold" /></a>
    </nav>
  </header>
  <main>
    <section>
      <h1>Rick<br />Barretto<span></span></h1>
      <p>Software developer in Brazil</p>
      <a
        class="key"
        href={destination}
        onclick={boot}
        onpointerdown={() => (pressing = true)}
        ><span>Explore work <Return weight="bold" size="1.25em" /></span></a
      >
    </section>
    <div class="machine">
      <button
        class="hardware"
        aria-label="Start Rick OS. Drag or use arrow keys to rotate the computer."
        onpointerdown={(e) => {
          moved = false;
          drag = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onpointermove={move}
        onpointercancel={() => (drag = null)}
        onpointerup={() => {
          moved = drag?.moved;
          drag = null;
        }}
        onclick={(e) => {
          if (!e.detail || !moved) boot(e);
          drag = null;
        }}
      >
        {#key software}<canvas
            data-renderer={software ? "cpu" : "webgl"}
            bind:this={canvas}
          ></canvas>{/key}
      </button>
      <button
        hidden
        bind:this={keyTarget}
        class="enter"
        aria-label="Enter Rick OS"
        onpointerdown={() => (pressing = true)}
        onclick={boot}
      ></button>
      {#if model}
        <div class="hint">
          {#if turned}<button
              onclick={() => {
                model.reset();
                turned = false;
              }}><Reset size="1.35em" /> Reset view</button
            >
          {:else}<Rotate size="1.45em" /> Drag to rotate{/if}
        </div>
      {/if}
    </div>
  </main>
  <footer>
    <span>01 / 03　 Profile</span>
    <div>
      <a class="arrow" aria-label="Blog" href="/os/?app=blog" onclick={boot}
        ><span><ArrowLeft weight="bold" /></span></a
      ><a class="arrow" aria-label="Work" href="/os/" onclick={boot}
        ><span><ArrowRight weight="bold" /></span></a
      >
    </div>
  </footer>
</div>

<div
  class={["crt", { visible: model && lit && (returning || powering) }]}
  bind:this={display}
  aria-hidden="true"
  inert
>
  {#if preview}
    {#key preview}
      {@const url = preview}
      <iframe
        src={url}
        title="Rick OS preview"
        tabindex="-1"
        onload={() => loaded(url)}
      ></iframe>
    {/key}
  {/if}
</div>

<style>
  .crt {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 3;
    overflow: hidden;
    border-radius: 10%;
    transform-origin: 0 0;
    opacity: 0;
    background: #101c15;
    display: grid;
    place-items: center;
  }
  .crt.visible {
    opacity: 1;
  }
  .crt iframe {
    border: none;
    width: 100vw;
    height: 100dvh;
    display: block;
    transform: scale(var(--cover, 1));
  }
  .crt::after {
    content: "";
    position: absolute;
    inset: 0;
    box-shadow: inset 0 0 5vw #020d08cc;
    background: linear-gradient(115deg, #fff4, transparent 36%),
      repeating-linear-gradient(#0002 0 2px, transparent 2px 6px);
    transition: opacity 0.5s;
  }
  .pressed + .crt::after {
    opacity: 0;
  }

  .stage {
    position: fixed;
    inset: 0;
    overflow: clip;
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto minmax(0, 1fr) auto;
    padding: clamp(12px, 3dvh, 42px) 3.6vw;
    background: radial-gradient(ellipse, #f6ece1, #e8dacc);
  }
  .stage:after {
    content: "";
    pointer-events: none;
    position: absolute;
    inset: 0;
    opacity: 0.11;
    background: url("data:image/svg+xml,%3Csvg viewBox='0 0 170 170' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.95' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Cpath fill='%23000' filter='url(%23n)' d='M0 0H170V170H0z'/%3E%3C/svg%3E")
      0 0/155px;
  }
  header,
  footer,
  nav,
  footer div,
  nav a,
  .hint,
  .hint button,
  footer a {
    display: flex;
    align-items: center;
  }
  header,
  footer {
    justify-content: space-between;
  }
  nav {
    font: 560 clamp(16px, 1.6vw, 26px) var(--sans);
    gap: 4vw;
  }
  nav a {
    gap: 0.24em;
  }
  main {
    position: relative;
    display: flex;
    align-items: center;
  }
  section {
    position: relative;
    pointer-events: none;
    z-index: 1;
  }
  section a {
    pointer-events: auto;
  }
  h1 {
    margin: 0;
    font: 810 min(8.9vw, 16dvh) / 0.88 var(--sans);
    letter-spacing: -0.026em;
    margin-left: -0.04em;
  }
  h1 span {
    display: inline-block;
    background: #f3530b;
    width: 0.2em;
    height: 0.2em;
    margin-left: 0.055em;
  }
  p {
    font-size: clamp(14px, 1.55vw, 30px);
    margin: min(2.35vw, 4dvh) 0;
  }

  .machine {
    position: absolute;
    right: -3.1vw;
    width: 62vw;
    height: 94%;
    bottom: 6%;
  }
  canvas,
  .hardware {
    display: block;
    width: 100%;
    height: 100%;
    touch-action: none;
    cursor: grab;
  }
  canvas:active {
    cursor: grabbing;
  }
  .enter {
    position: absolute;
    transform: translate(-50%, -50%);
    height: 36px;
  }
  .hint {
    position: absolute;
    bottom: 1%;
    left: 44%;
    transform: translateX(-50%);
    font-size: clamp(14px, 1.25vw, 22px);
    white-space: nowrap;
  }
  .hint,
  .hint button {
    gap: 0.7em;
  }
  footer {
    border-top: 1px solid;
    padding-top: 2dvh;
    font-size: clamp(14px, 1.2vw, 24px);
  }
  footer div {
    gap: clamp(10px, 0.7vw, 18px);
  }
  /* Keycaps measured against the 1585px RB-01 design. The face and skirt
     travel independently, so the bottom edge stays anchored on press. */
  .key,
  .arrow {
    position: relative;
    isolation: isolate;
    display: block;
    color: #110c06;
    text-decoration: none;
    user-select: none;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    --travel: 0em;
  }
  .key {
    font-size: clamp(18px, min(1.45vw, 3.25dvh), 36px);
    width: 12.52em;
    height: 4.17em;
    --inset: 0.57em;
    --depth: 1.1em;
    --radius: 0.43em;
    --face: linear-gradient(116deg, #ff6c1b, #ff5c0c 68%, #ff6416);
    --rim: #ffb279;
    --glint: #ffcf9c;
    --edge: #e64504;
    --front: #a82b00;
    --left: #ff832c;
    --right: #c44306;
    --grain: 0.36;
  }
  .arrow {
    font-size: clamp(21px, 1.58vw, 32px);
    width: 2.06em;
    height: 2.1em;
    --inset: 0.28em;
    --depth: 0.44em;
    --radius: 0.21em;
    --face: linear-gradient(125deg, #efe2cf, #e7d8c3 75%, #efdfca);
    --rim: #fdf6e9;
    --glint: #fffdf9;
    --edge: #ccb59b;
    --front: #a18a6e;
    --left: #fff5e5;
    --right: #bfaa8d;
    --grain: 0.15;
  }
  .key::before,
  .arrow::before {
    content: "";
    position: absolute;
    inset: var(--travel) 0 0;
    border-radius: 8% 8% 5% 5% / 19% 19% 15% 15%;
    background:
      linear-gradient(
        to bottom,
        var(--rim),
        transparent 19%,
        transparent 65%,
        #3d10001f
      ),
      conic-gradient(
          from 0deg at 100% 0%,
          var(--front) 187deg,
          var(--edge) 205deg,
          var(--left) 224deg
        )
        left bottom/var(--inset) calc(var(--depth) + 0.24em - var(--travel))
        no-repeat,
      conic-gradient(
          from 0deg at 0 0%,
          var(--right) 137deg,
          var(--front) 171deg
        )
        right bottom/var(--inset) calc(var(--depth) + 0.24em - var(--travel))
        no-repeat,
      linear-gradient(
        90deg,
        var(--left) var(--inset),
        var(--front) var(--inset),
        var(--front) calc(100% - var(--inset)),
        var(--right) calc(100% - var(--inset))
      );
    box-shadow:
      inset 0 0.04em 0.04em #fff7,
      inset 0 -0.08em 0.11em #31090066,
      0 0.05em 0.06em #33130055,
      0.08em 0.16em 0.22em #47230e4a,
      0.43em 0.7em 1.02em -0.06em #6035156b;
    transition:
      inset 0.09s,
      box-shadow 0.09s;
  }
  .arrow::before {
    border-radius: 21% 21% 14% 14% / 16% 16% 13% 13%;
    box-shadow:
      inset 0 0.05em 0.05em #fff9,
      inset 0 -0.06em 0.06em #54330f66,
      0 0.04em 0.04em #29100066,
      0.11em 0.21em 0.22em #512e1244,
      0.24em 0.36em 0.4em #5d341b44;
  }
  .key span,
  .arrow span {
    position: absolute;
    inset: 0.075em var(--inset) var(--depth);
    display: flex;
    gap: 0.85em;
    align-items: center;
    justify-content: center;
    background: var(--face);
    border-radius: var(--radius);
    box-shadow:
      -0.033em -0.033em 0.072em var(--glint),
      inset 0.055em 0.065em 0.065em var(--rim),
      inset -0.04em -0.05em 0.065em var(--edge),
      0.015em 0.045em 0.105em var(--edge);
    transform: translateY(var(--travel));
    transition:
      transform 0.09s,
      filter 0.15s;
  }
  .key :global(svg) {
    transform: scale(1.09, 0.88);
  }
  .arrow :global(svg) {
    transform: scale(0.94, 0.88);
  }
  .key span::after,
  .arrow span::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: inherit;
    opacity: var(--grain);
    mix-blend-mode: overlay;
    background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='110' height='110'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.48' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3CfeComponentTransfer%3E%3CfeFuncA type='linear' slope='2'/%3E%3C/feComponentTransfer%3E%3C/filter%3E%3Cpath filter='url(%23g)' d='M0 0h110v110H0z'/%3E%3C/svg%3E");
  }
  .key:hover span,
  .arrow:hover span {
    filter: brightness(1.045);
  }
  .pressed .key,
  .key:active,
  .arrow:active {
    --travel: calc(var(--depth) * 0.7);
  }
  .pressed .key::before,
  .key:active::before,
  .arrow:active::before {
    box-shadow:
      inset 0 -0.05em 0.09em #33100088,
      0.04em 0.08em 0.13em #42240266,
      0.14em 0.21em 0.35em #46240b44;
  }
  @media (max-aspect-ratio: 1/1) {
    .stage {
      padding: 3dvh 5vw;
    }
    header img {
      width: 40px;
    }
    main {
      display: grid;
      grid-template-rows: auto minmax(0, 1fr);
      padding-top: 3dvh;
    }
    h1 {
      font-size: min(17.6vw, 9dvh);
    }
    p {
      font-size: min(4.3vw, 2.25dvh);
      margin: 2.2dvh 0;
    }
    .key {
      font-size: min(4.6vw, 2.5dvh);
    }
    .machine {
      position: relative;
      right: 4vw;
      width: 98vw;
      height: 100%;
      bottom: auto;
      padding: 1dvh 0 4dvh;
    }
    .hint {
      left: 50%;
      bottom: 1dvh;
    }
    footer div {
      gap: 4vw;
    }
  }
  @media (max-height: 520px) and (orientation: landscape) {
    header img {
      width: 32px;
    }
    nav,
    footer,
    p {
      font-size: 13px;
    }
    .hint {
      font-size: 11px;
      bottom: -4%;
    }
    .key {
      font-size: 14px;
    }
    .arrow {
      font-size: 17px;
    }
    .machine {
      height: 92%;
      bottom: 8%;
    }
  }
</style>
