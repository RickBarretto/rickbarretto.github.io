<script>
  import { onMount } from "svelte";
  import { lastSession, remember } from "./session";
  import Wallpaper from "./Wallpaper.svelte";
  import { resume } from "../profile";
  let { posts } = $props();
  const projects = [
    {
      name: "Unitt",
      repo: "unitt",
      color: "#fc630e",
      description:
        "A testing framework for Arturo. Write expectations that double as examples for the next person reading the code.",
    },
    {
      name: "Releaf",
      repo: "releaf",
      color: "#474646",
      description:
        "Interactive Leaflet maps for React. Build location pickers and searchable maps with typed components and customizable controls.",
    },
    {
      name: "Narabi",
      repo: "narabi-orm",
      color: "#abb48e",
      description:
        "An experiment in bringing the Active Record approach to asynchronous Python.",
    },
  ];
  const apps = { profile: "Profile", work: "Work", blog: "Blog" };
  import User from "phosphor-svelte/lib/UserCircleIcon";
  import Folder from "phosphor-svelte/lib/FolderOpenIcon";
  import Notebook from "phosphor-svelte/lib/NotebookIcon";
  import GitHub from "phosphor-svelte/lib/GithubLogoIcon";
  import Power from "phosphor-svelte/lib/PowerIcon";
  import X from "phosphor-svelte/lib/XIcon";
  import Minus from "phosphor-svelte/lib/MinusIcon";
  import Expand from "phosphor-svelte/lib/ArrowsOutIcon";
  import Shrink from "phosphor-svelte/lib/ArrowsInIcon";
  import List from "phosphor-svelte/lib/ListIcon";
  import Grid from "phosphor-svelte/lib/SquaresFourIcon";
  import External from "phosphor-svelte/lib/ArrowUpRightIcon";
  import Right from "phosphor-svelte/lib/ArrowRightIcon";
  import Left from "phosphor-svelte/lib/ArrowLeftIcon";
  import Check from "phosphor-svelte/lib/CheckIcon";
  import Calendar from "phosphor-svelte/lib/CalendarBlankIcon";
  const icons = { profile: User, work: Folder, blog: Notebook };
  const palette = { profile: "#a8cfad", work: "#ff7927", blog: "#f7d17c" };
  const menus = ["Rick OS", "File", "View", "Window"];
  let stack = $state(["work"]),
    minimized = $state([]),
    project = $state(null);
  let active = $derived(stack.at(-1)),
    menu = $state(""),
    list = $state(false),
    wallpaper = $state(true);
  let time = $state(""),
    date = $state(""),
    area,
    drag = $state.raw(null);
  const frames = $state({
    work: { x: 0, y: 0 },
    profile: { x: 0, y: 0 },
    blog: { x: 0, y: 0 },
  });
  function updateURL() {
    history.replaceState(
      history.state,
      "",
      active === "work" ? "/os/" : "/os/?app=" + (active ?? ""),
    );
  }
  function open(id) {
    menu = "";
    stack = [...stack.filter((key) => key !== id), id];
    minimized = minimized.filter((key) => key !== id);
    updateURL();
  }
  function hide(id, keep = false) {
    menu = "";
    if (!id) return;
    drag = null;
    stack = stack.filter((key) => key !== id);
    if (keep) minimized.push(id);
    else {
      if (id === "work") project = null;
      frames[id] = { x: 0, y: 0 };
    }
    updateURL();
  }
  function zoom(id) {
    if (!id) return;
    frames[id] = { x: 0, y: 0, full: !frames[id].full };
    menu = "";
  }
  function grab(e, id) {
    if (e.target.closest("button") || frames[id].full || innerWidth < 760)
      return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const box = e.currentTarget.parentElement.getBoundingClientRect();
    drag = {
      id,
      x: e.clientX,
      y: e.clientY,
      left: box.left,
      top: box.top,
      dx: frames[id].x,
      dy: frames[id].y,
      width: box.width,
      height: box.height,
    };
  }
  function move(e) {
    if (!drag) return;
    const rect = area.getBoundingClientRect(),
      d = drag;
    const left = Math.max(
      rect.left,
      Math.min(rect.right - d.width, d.left + e.clientX - d.x),
    );
    const top = Math.max(
      rect.top,
      Math.min(rect.bottom - d.height, d.top + e.clientY - d.y),
    );
    frames[d.id].x = d.dx + left - d.left;
    frames[d.id].y = d.dy + top - d.top;
  }
  function reset() {
    for (const key in apps) frames[key] = { x: 0, y: 0 };
    menu = "";
  }
  function keyboard(e) {
    if (e.key === "Escape") {
      if (menu) menu = "";
      else if (active === "work" && project) project = null;
      else hide(active);
    }
  }
  let mounted = $state(false);
  $effect(() => {
    if (!mounted || drag) return;
    remember({
      route: "/os/",
      stack,
      minimized,
      list,
      wallpaper,
      frames,
      project: project?.repo,
      width: innerWidth,
      height: innerHeight,
    });
  });
  onMount(() => {
    const params = new URLSearchParams(location.search);
    const initial = params.get("app");
    if (params.has("resume")) {
      const saved = lastSession();
      const valid = (ids) =>
        Array.isArray(ids) && ids.every((id) => Object.hasOwn(apps, id));
      if (valid(saved.stack) && valid(saved.minimized)) {
        stack = [...new Set(saved.stack)];
        minimized = [...new Set(saved.minimized)].filter(
          (id) => !stack.includes(id),
        );
        project = projects.find((item) => item.repo === saved.project) ?? null;
        list = !!saved.list;
        wallpaper = saved.wallpaper !== false;
        for (const id in apps) {
          const frame = saved.frames?.[id];
          if (!frame) continue;
          if (
            saved.width === innerWidth &&
            saved.height === innerHeight &&
            Number.isFinite(frame.x) &&
            Number.isFinite(frame.y)
          )
            frames[id] = frame;
          else frames[id].full = !!frame.full;
        }
      }
    }
    mounted = true;
    if (initial === "") stack = [];
    else if (Object.hasOwn(apps, initial)) stack = [initial];
    function tick() {
      const now = new Date();
      time = now.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
      });
      date = now.toLocaleDateString("en-US", { dateStyle: "full" });
    }
    tick();
    const timer = setInterval(tick, 10000);
    return () => clearInterval(timer);
  });
</script>

<svelte:window
  onkeydown={keyboard}
  onresize={reset}
  onpointerdown={(e) => {
    if (!e.target.closest("header")) menu = "";
  }}
/>
<main>
  {#if wallpaper}<Wallpaper />{/if}
  <header>
    {#each menus as name}
      <div class="menu">
        <button
          class="toggle"
          aria-expanded={menu === name}
          onclick={() => (menu = menu === name ? "" : name)}
          onpointerenter={() => {
            if (menu && menu !== "date") menu = name;
          }}
        >
          {#if name === "Rick OS"}<img src="/rb.svg" alt="Rick OS" /><strong
              aria-hidden="true">Rick OS</strong
            >{:else}{name}{/if}
        </button>
        {#if menu === name}
          <div class="options">
            {#if name === "Rick OS"}
              <button onclick={() => open("profile")}><User />About Rick</button
              >
              <a href={resume.url}><GitHub />GitHub <External /></a>
              <a href="/"><Power />Shut down</a>
            {:else if name === "File"}
              {#each Object.entries(apps) as [id, label]}
                {@const Icon = icons[id]}
                <button
                  onclick={() => {
                    if (id === "work") project = null;
                    open(id);
                  }}><Icon />Open {label}</button
                >
              {/each}
              <button disabled={!active} onclick={() => hide(active)}
                ><X />Close window</button
              >
            {:else if name === "View"}
              <button
                onclick={() => {
                  list = false;
                  project = null;
                  open("work");
                }}
                ><Grid />Icon view {#if !list}<Check />{/if}</button
              >
              <button
                onclick={() => {
                  list = true;
                  project = null;
                  open("work");
                }}
                ><List />List view {#if list}<Check />{/if}</button
              >
              <button
                onclick={() => {
                  wallpaper = !wallpaper;
                  menu = "";
                }}>{wallpaper ? "Hide" : "Show"} wallpaper</button
              >
            {:else}
              <button disabled={!active} onclick={() => hide(active, true)}
                ><Minus />Minimize</button
              >
              <button disabled={!active} onclick={() => zoom(active)}
                ><Expand />{frames[active]?.full
                  ? "Restore"
                  : "Maximize"}</button
              >
              <button onclick={reset}>Arrange windows</button>
              {#each [...stack, ...minimized] as id}
                <button onclick={() => open(id)}
                  >{apps[id]}
                  {#if active === id}<Check />{/if}</button
                >
              {/each}
            {/if}
          </div>
        {/if}
      </div>
    {/each}
    <div class="menu clock">
      <button
        class="toggle"
        aria-expanded={menu === "date"}
        onclick={() => (menu = menu === "date" ? "" : "date")}
        ><Calendar /><time>{time}</time></button
      >
      {#if menu === "date"}<div class="options date">{date}</div>{/if}
    </div>
  </header>
  <div class="area" bind:this={area}>
    {#each stack as id, index (id)}
      {@const frame = frames[id]}
      <section
        class={[id, { full: frame.full, active: id === active }]}
        aria-label={apps[id]}
        style:z-index={index + 1}
        style:--x={frame.x + "px"}
        style:--y={frame.y + "px"}
        onpointerdown={() => {
          if (active !== id) open(id);
        }}
        onfocusin={() => {
          if (active !== id) open(id);
        }}
      >
        <div
          role="group"
          class="bar"
          ondblclick={(e) => {
            if (!e.target.closest("button")) zoom(id);
          }}
          onpointerdown={(e) => grab(e, id)}
          onpointermove={move}
          onlostpointercapture={() => (drag = null)}
        >
          <h1>
            {id === "work" ? (project?.name ?? "Selected work") : apps[id]}
          </h1>
          <button
            aria-label="Minimize"
            title="Minimize"
            onclick={() => hide(id, true)}><Minus weight="bold" /></button
          >
          <button
            aria-label={frame.full ? "Restore" : "Maximize"}
            onclick={() => zoom(id)}
            >{#if frame.full}<Shrink />{:else}<Expand />{/if}</button
          >
          <button
            aria-label="Close window"
            title="Close"
            onclick={() => hide(id)}><X weight="bold" /></button
          >
        </div>
        {#if id === "work" && project}
          <article>
            <button onclick={() => (project = null)}
              ><Left /> All projects</button
            >
            <p>{project.description}</p>
            <a href={"https://github.com/RickBarretto/" + project.repo}
              >View on GitHub <External /></a
            >
          </article>
        {:else if id === "work"}
          <div class={["files", { list }]}>
            {#each projects as item, i}
              <button onclick={() => (project = item)}>
                <span class="disk" style:--disk={item.color} aria-hidden="true"
                  ><span>0{i + 1}</span></span
                >
                {item.name}
              </button>
            {/each}
          </div>
          <footer>
            {projects.length} items
            <button
              aria-label={list ? "Icon view" : "List view"}
              onclick={() => (list = !list)}
              >{#if list}<Grid />{:else}<List />{/if}</button
            >
          </footer>
        {:else if id === "profile"}
          <article>
            <h2>Rick Barretto</h2>
            <p>
              I’m a software developer in Brazil. I work on the Arturo
              programming language and lead software projects at EcompJr.
            </p>
            <a href={resume.url}>{resume.label}<External /></a>
          </article>
        {:else}
          <article>
            {#each posts as post}<a href={post.url}>{post.title} <Right /></a
              >{/each}
          </article>
          <footer>
            {posts.length}
            {posts.length === 1 ? "post" : "posts"}
          </footer>
        {/if}
      </section>
    {/each}
  </div>
  <nav aria-label="Dock" class="dock">
    {#each Object.entries(apps) as [id, label]}
      {@const Icon = icons[id]}
      <button
        aria-label={label}
        aria-pressed={active === id}
        class={{ running: stack.includes(id) || minimized.includes(id) }}
        style:--color={palette[id]}
        onclick={() => (active === id ? hide(id, true) : open(id))}
      >
        <Icon weight="duotone" /><span>{label}</span>
      </button>
    {/each}
    <a href={resume.url} aria-label="GitHub" style:--color="#dfd6c8"
      ><GitHub weight="fill" /><span>GitHub</span></a
    >
    <a href="/" aria-label="Home" style:--color="#ff7030"
      ><Power weight="bold" /><span>Home</span></a
    >
  </nav>
</main>

<style>
  main {
    --paper: #f6e9d6;
    position: fixed;
    inset: 0;
    overflow: clip;
    display: grid;
    grid-template-rows: auto minmax(0, 1fr) auto;
    background: repeating-linear-gradient(#0002 0 1px, transparent 1px 4px),
      radial-gradient(at bottom right, #234330, #091912 80%);
  }
  header,
  section,
  .options {
    background: var(--paper);
    position: relative;
  }
  header,
  header button,
  header a,
  .bar,
  .bar button,
  article a,
  article button,
  footer,
  footer button,
  nav,
  nav > * {
    display: flex;
    align-items: center;
  }
  header {
    padding: 0 2%;
    border-bottom: 2px solid;
    z-index: 10;
    font-size: clamp(15px, 1.4vw, 23px);
  }
  .menu {
    position: relative;
  }
  .clock {
    margin-left: auto;
  }
  .toggle {
    padding: 0.72em 0.9em;
    gap: 0.6em;
  }
  .toggle img {
    width: 2em;
  }
  strong {
    font: 750 1.18em var(--sans);
  }
  .toggle:hover,
  .toggle[aria-expanded="true"],
  .options :is(a, button):is(:hover, :focus-visible):not(:disabled) {
    color: #fff9ee;
    background: #231e19;
    text-decoration: none;
  }
  .toggle:is(:hover, [aria-expanded="true"]) img {
    filter: invert(1);
  }
  .options {
    position: absolute;
    top: 100%;
    min-width: 14em;
    white-space: nowrap;
    padding: 5px;
    border: 2px solid;
    border-radius: 0 0 8px 8px;
    box-shadow: 3px 5px 0 #0007;
    font-size: clamp(15px, 1.2vw, 22px);
    max-height: 80dvh;
    overflow: auto;
    scrollbar-width: none;
  }
  .options button,
  .options a {
    width: 100%;
    gap: 0.7em;
    padding: 0.55em 0.8em;
  }
  .options button:disabled {
    opacity: 0.45;
    cursor: default;
  }
  .date {
    right: 0;
    padding: 1em;
  }
  .area {
    position: relative;
    min-height: 0;
    margin: 1.6dvh 1.5vw;
  }
  section {
    position: absolute;
    top: 50%;
    left: 41%;
    translate: -50% -50%;
    width: min(70vw, 106dvh, 1100px);
    border: 3px solid;
    border-radius: 10px;
    box-shadow: 0 12px 45px #0008;
    overflow: clip;
    transform: translate(var(--x), var(--y));
    animation: appear 0.2s ease-out;
    display: flex;
    flex-direction: column;
    max-height: 100%;
  }
  section.profile,
  section.blog {
    left: 55%;
    width: min(64vw, 760px);
  }
  section.blog {
    left: 48%;
  }
  section.full {
    left: 50%;
    width: 100%;
    height: 100%;
  }
  .full .bar {
    cursor: default;
  }
  section:not(.active) .bar {
    background: #bfb6a7;
  }
  :global(html[data-boot]) section {
    animation: none;
  }
  @keyframes appear {
    from {
      scale: 0.96;
      opacity: 0;
    }
  }
  .bar {
    cursor: move;
    touch-action: none;
    border-bottom: 2px solid;
    padding: 7px;
    user-select: none;
    gap: 7px;
  }
  .bar:before,
  .bar:after {
    content: "";
    background: repeating-linear-gradient(
      currentColor 0 1px,
      transparent 1px 4px
    );
    height: 26px;
    width: 1em;
  }
  .bar:after {
    flex: 1;
  }
  h1 {
    margin: 0 0.3em;
    font-size: clamp(17px, 1.9vw, 32px);
  }
  .bar button {
    order: 1;
    justify-content: center;
    border: 2px solid;
    font-size: 21px;
    width: 32px;
    height: 32px;
  }
  .bar button:hover {
    background: #ff782b;
  }
  .files,
  article {
    overflow: auto;
    scrollbar-width: none;
    overscroll-behavior: contain;
  }
  .files {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    padding: min(5%, 5dvh) 5%;
    gap: 5%;
    align-items: center;
  }
  .full .files {
    width: min(100%, 103dvh);
    margin: auto;
  }
  .files button {
    font-size: clamp(15px, 1.8vw, 28px);
  }
  .files.list {
    display: flex;
    align-items: stretch;
    flex-direction: column;
    padding: 1em 5%;
    gap: 0;
  }
  .list button {
    display: flex;
    align-items: center;
    gap: 1em;
    padding: 0.55em 0.3em;
  }
  .list button + button {
    border-top: 1px solid #ae9985;
  }
  .list .disk {
    width: 1.75em;
    margin: 0;
  }
  .list .disk span {
    color: transparent;
  }
  .disk {
    display: block;
    position: relative;
    aspect-ratio: 1;
    margin-bottom: 1em;
    background: linear-gradient(115deg, #fff3, transparent 50%, #0002),
      var(--disk);
    border-radius: 6%;
    box-shadow:
      inset 1px 2px 3px #fff7,
      0 0.15em #231505ac,
      0 0.55em 0.7em #33130055;
    transition: transform 0.2s;
  }
  button:hover .disk,
  button:focus-visible .disk {
    transform: translateY(-6%) rotate(-3deg);
  }
  .disk:before {
    content: "";
    position: absolute;
    top: 0;
    left: 23%;
    width: 57%;
    height: 39%;
    border-radius: 0 0 10% 10%;
    background: repeating-linear-gradient(#ffffff17 0 1px, transparent 1px 3px),
      linear-gradient(105deg, #89847e, #fffcf3, #9c968b);
    box-shadow:
      -0.3em 0 #0003,
      0 0.12em 0.15em #0004;
  }
  .disk:after {
    content: "";
    position: absolute;
    top: 5%;
    left: 61%;
    width: 12%;
    height: 27%;
    background: var(--disk);
    box-shadow: inset 2px 2px 4px #0009;
  }
  .disk span {
    position: absolute;
    inset: 44% 12% 0;
    text-align: left;
    padding: 2% 5%;
    background: repeating-linear-gradient(#f5e6d1 0 19%, #d7c6b0 19% 20%);
    border-radius: 8% 8% 0 0;
    box-shadow: inset 1px 1px 3px #0004;
  }
  footer {
    padding: 0.45em 1em;
    border-top: 2px solid;
    justify-content: space-between;
  }
  footer button {
    font-size: 1.45em;
    padding: 0.1em;
  }
  article {
    padding: 5%;
    font-size: clamp(17px, 1.6vw, 27px);
  }
  article p {
    font: 450 1.1em/1.5 var(--sans);
    max-width: 58ch;
  }
  article h2 {
    margin: 0;
  }
  article a + a {
    margin-top: 1.2em;
  }
  article a,
  article button {
    gap: 0.6em;
    text-decoration: underline;
    text-underline-offset: 5px;
    width: fit-content;
    margin: 0.6em 0;
  }
  .dock {
    position: relative;
    z-index: 5;
    justify-self: center;
    gap: 0.32em;
    padding: 0.18em 0.24em 0.28em;
    font-size: clamp(38px, min(5vw, 8dvh), 80px);
    margin: 0 0 3dvh;
    background: linear-gradient(#fff7edec, #dbcab6e8);
    border: 1px solid #fff;
    border-radius: 0.36em;
    box-shadow:
      0 0.08em #ad9276,
      0 0.2em 0.4em #0008;
    backdrop-filter: blur(12px);
  }
  .dock > * {
    position: relative;
    justify-content: center;
    width: 1.12em;
    height: 1.06em;
    border-radius: 0.22em;
    background: linear-gradient(#fff4, transparent), var(--color);
    box-shadow:
      inset 0 2px 2px #fffd,
      0 0.07em color-mix(in srgb, var(--color), black 38%),
      0 0.12em 0.13em #0005;
    transition: transform 0.16s;
    transform-origin: bottom;
  }
  .dock :global(svg) {
    width: 0.78em;
    height: 0.78em;
  }
  .dock a:last-child {
    margin-left: 0.14em;
  }
  .dock a:last-child:before {
    content: "";
    position: absolute;
    right: calc(100% + 0.22em);
    height: 95%;
    border-left: 1px solid #877663;
  }
  .dock span {
    position: absolute;
    bottom: 130%;
    background: var(--paper);
    padding: 0.35em 0.75em;
    border: 1px solid;
    border-radius: 5px;
    font-size: 15px;
    opacity: 0;
    pointer-events: none;
  }
  .dock .running:after {
    content: "";
    position: absolute;
    top: calc(100% + 0.12em);
    width: 0.105em;
    height: 0.105em;
    background: #1f1a13;
    border-radius: 50%;
  }
  .dock :is(button, a):is(:hover, :focus-visible) {
    transform: translateY(-0.08em) scale(1.14);
  }
  .dock :is(button, a):is(:hover, :focus-visible) span {
    opacity: 1;
  }
  .dock :is(button, a):active {
    transform: translateY(0.06em);
  }
  @media (max-width: 759px) {
    header {
      font-size: clamp(12px, 3.5vw, 16px);
      padding: 0 1vw;
    }
    strong,
    .clock :global(svg) {
      display: none;
    }
    .toggle {
      padding: 1.15em 0.6em;
    }
    .options {
      position: fixed;
      top: 3.5em;
      left: 2%;
      right: 2%;
      font-size: 16px;
    }
    section:not(.active) {
      display: none;
    }
    section.work,
    section.profile,
    section.blog {
      left: 50%;
      width: 96%;
      transform: none;
    }
    .bar {
      cursor: auto;
      gap: 4px;
    }
    .bar:before {
      display: none;
    }
    h1 {
      font-size: clamp(15px, 4.5vw, 20px);
    }
    .files {
      padding: 10% 4%;
    }
    .disk span {
      font-size: 12px;
    }
    .dock {
      font-size: min(11.7vw, 6.6dvh);
    }
  }
  @media (max-height: 540px) and (orientation: landscape) {
    header {
      font-size: 13px;
    }
    .toggle {
      padding: 0.45em 0.8em;
    }
    section.work {
      width: min(75vw, 119dvh);
    }
    section.full {
      width: 100%;
    }
    .bar {
      padding: 3px;
    }
    .bar button {
      width: 25px;
      height: 25px;
    }
    .files {
      padding: 2dvh 6%;
    }
    .files button {
      font-size: 13px;
    }
    footer {
      font-size: 12px;
      padding: 0.1em 1em;
    }
    article {
      padding: 2% 4%;
      font-size: 15px;
    }
    .dock {
      font-size: 9dvh;
    }
  }
</style>
