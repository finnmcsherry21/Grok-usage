import { renderBudget, renderExtraFile, EXTRA_SLOTS } from "./extra.js";
import {
  agentOrder, colorFor, dataTable, eachDate, el, fmt, formatDay, formatGenerated,
  formatRange, heatColor, hideTip, mountHeat, mountShareList, mountStackedBar,
  parseCSV, parseISODate, section, shareValue, showTip, typeColor, typeLabel, typeOrder,
} from "./ui.js";

const d3 = window.d3;

async function loadCatalog() {
  try {
    const response = await fetch("data/catalog.json", { cache: "no-cache" });
    if (!response.ok) return [];
    const catalog = await response.json();
    return Array.isArray(catalog.files) ? catalog.files : [];
  } catch {
    return [];
  }
}

async function loadExtra(name) {
  const response = await fetch(`data/${name}`, { cache: "no-cache" });
  if (!response.ok) return null;
  const text = await response.text();
  if (!text.trim()) return null;
  if (name.endsWith(".md")) return { name, kind: "md", text, data: text };
  if (name.endsWith(".json")) {
    try {
      return { name, kind: "json", text, data: JSON.parse(text) };
    } catch {
      return { name, kind: "text", text, data: null };
    }
  }
  if (name.endsWith(".csv")) return { name, kind: "csv", text, data: parseCSV(text) };
  if (name.endsWith(".svg")) return { name, kind: "svg", text, data: null };
  return { name, kind: "text", text, data: null };
}

function take(bag, pred) {
  const picked = [];
  for (const item of [...bag]) {
    if (!pred(item.name)) continue;
    picked.push(item);
    bag.splice(bag.indexOf(item), 1);
  }
  return picked;
}

function viewsFor(files) {
  return files.map(renderExtraFile).filter(Boolean);
}

async function boot() {
  if (!d3) {
    document.querySelector("#status").textContent = "Charts could not load (vendor/d3.min.js).";
    return;
  }
  const status = document.querySelector("#status");
  try {
    const names = await loadCatalog();
    const response = await fetch("data/usage.json", { cache: "no-cache" });
    if (!response.ok) throw new Error(`data/usage.json returned ${response.status}`);
    const usage = await response.json();
    const extras = [];
    for (const name of names) {
      if (name === "usage.json" || name === "catalog.json") continue;
      const file = await loadExtra(name);
      if (file) extras.push(file);
    }
    render(usage, extras);
    document.body.dataset.ready = "1";
  } catch (error) {
    status.textContent = `Could not read data/usage.json (${error.message}).`;
  }
}

function render(usage, extraFiles) {
  const app = document.querySelector("#app");
  const remaining = [...extraFiles];
  const blocks = [];
  blocks.push(...viewsFor(take(remaining, EXTRA_SLOTS.afterHero)));
  blocks.push(renderTopics(usage));
  blocks.push(renderTime(usage));
  blocks.push(...viewsFor(take(remaining, EXTRA_SLOTS.afterTime)));
  blocks.push(renderAgents(usage));
  blocks.push(...viewsFor(take(remaining, EXTRA_SLOTS.afterAgents)));
  blocks.push(renderClock(usage));
  blocks.push(renderPlan(usage));
  const budgetView = renderBudget(take(remaining, (name) => name.startsWith("budget/")));
  if (budgetView) blocks.push(budgetView);
  blocks.push(...viewsFor(take(remaining, EXTRA_SLOTS.afterPlan)));
  blocks.push(...viewsFor(remaining));
  blocks.push(renderNotes(usage));
  const nav = el("nav", { class: "nav", "aria-label": "Sections" });
  for (const block of blocks) {
    nav.append(el("a", { href: `#${block.id}` }, [block.nav]));
  }
  app.replaceChildren(renderHero(usage), nav, ...blocks.map((block) => block.el), renderFooter(usage, extraFiles));
}

function renderHero(usage) {
  const days = daysIn(usage);
  const header = el("header", { class: "hero" });
  header.append(el("p", { class: "kicker" }, ["Grok Bot"]));
  header.append(el("h1", {}, [days.length ? formatRange(days[0], days[days.length - 1]) : "Usage"]));
  const bits = [usage.timezone, usage.generated_at ? `collected ${formatGenerated(usage.generated_at)}` : "", "counts only, no transcript text"].filter(Boolean);
  header.append(el("p", { class: "dek" }, [bits.join(" · ")]));
  header.append(el("a", {
    class: "setup-link",
    href: "https://github.com/finnmcsherry21/Grok-usage/blob/main/playbook/AGENT_WEB_SETUP.md",
    target: "_blank",
    rel: "noopener noreferrer",
  }, ["Set up your own agent web"]));
  const kpis = el("div", { class: "kpis" });
  const cards = [
    [usage.totals?.messages_searchtranscripts, "Messages"],
    [usage.totals?.turns_readtranscript, "Turns"],
    [usage.routine_vs_direct?.user_direct, "Direct asks"],
    [usage.routine_vs_direct?.routine_triggered, "Routine runs"],
    [usage.coverage?.agents_counted_n ?? usage.coverage?.agents_counted?.length, "Agents"],
    [usage.subscription_usage?.weekly_usage_limit?.percent_used, "Weekly limit used", "%"],
  ];
  for (const [value, label, suffix] of cards) {
    if (typeof value !== "number" || !Number.isFinite(value)) continue;
    const card = el("div", { class: "kpi" });
    card.append(el("div", { class: "n" }, [`${fmt(value)}${suffix || ""}`]), el("span", { class: "l" }, [label]));
    kpis.append(card);
  }
  header.append(kpis);
  return header;
}

function daysIn(usage) {
  const set = new Set(usage.coverage?.days_with_activity || []);
  for (const days of Object.values(usage.per_day?.messages_searchtranscripts || {})) {
    Object.keys(days).forEach((day) => set.add(day));
  }
  const sorted = [...set].sort();
  if (sorted.length < 2) return sorted;
  return eachDate(sorted[0], sorted[sorted.length - 1]);
}

function messageOn(usage, agent, day) {
  const value = usage.per_day?.messages_searchtranscripts?.[agent]?.[day];
  return typeof value === "number" ? value : 0;
}

function renderTopics(usage) {
  const topics = usage.topics || [];
  const view = section({
    id: "topic-map",
    nav: "Topics",
    kicker: "01 — Topics",
    title: "What they worked on",
    lede: "Keyword labels from the extract. Node size is the hit count, ignoring routine-run notices. Lines join labels that matched in the same messages.",
  });
  const panel = el("div", { class: "panel" });
  const sameMessage = usage.topic_edges_same_message || [];
  const sameAgent = usage.topic_edges_same_agent || [];
  const minMessage = sameMessage.reduce((min, edge) => Math.min(min, edge.weight || min), Infinity);
  panel.append(el("p", { class: "note" }, [
    `${fmt(topics.length)} labels. Node size is keyword hits, not routine-run hits. ${fmt(sameMessage.length)} same-message links are stored${Number.isFinite(minMessage) ? ` (smallest weight ${fmt(minMessage)})` : ""}. ${fmt(sameAgent.length)} same-agent links count agents where both labels occur.`,
  ]));
  view.body.append(panel);
  const host = el("div");
  view.body.append(host);
  mountGraph(host, usage);
  return view;
}

function dominants(topic) {
  const entries = Object.entries(topic.per_agent || {});
  if (!entries.length) return topic.agents || [];
  const max = Math.max(...entries.map(([, count]) => count));
  return entries.filter(([, count]) => count === max).map(([agent]) => agent);
}

function mountGraph(host, usage) {
  const topics = usage.topics || [];
  if (!topics.length) {
    host.append(el("p", { class: "empty" }, ["No topics in this file."]));
    return;
  }
  const nodes = topics.map((topic) => {
    const tied = dominants(topic);
    return {
      id: topic.label,
      count: topic.count || 0,
      routine: topic.routine_run_count || 0,
      agents: topic.agents || [],
      perAgent: topic.per_agent || {},
      dominant: (topic.agents || tied)[0] || tied[0] || "unknown",
      tied,
    };
  });
  const byId = new Map(nodes.map((node) => [node.id, node]));
  const link = (edges, kind) => (edges || [])
    .filter((edge) => byId.has(edge.source) && byId.has(edge.target))
    .map((edge) => ({ source: byId.get(edge.source), target: byId.get(edge.target), weight: edge.weight || 0, kind }));
  const links = link(usage.topic_edges_same_message, "message").concat(link(usage.topic_edges_same_agent, "agent"));
  const radius = d3.scaleSqrt().domain([0, d3.max(nodes, (node) => node.count) || 1]).range([11, 38]);
  nodes.forEach((node) => { node.r = radius(node.count); });

  const controls = el("div", { class: "controls" });
  const search = el("input", { type: "search", placeholder: "Filter labels", "aria-label": "Filter labels" });
  const modeSeg = el("div", { class: "seg", role: "group", "aria-label": "Edge type" });
  const sliderLabel = el("label", {}, ["At least ", el("b", { id: "edge-cut" }, ["2"]), " shared"]);
  const slider = el("input", { type: "range", min: "1", max: "2", value: "1", "aria-label": "Minimum edge weight" });
  const labelsToggle = el("label", { class: "check" }, [el("input", { type: "checkbox", checked: "checked" }), "Labels"]);
  const reset = el("button", { type: "button", class: "seg" }, ["Reset view"]);
  controls.append(search, modeSeg, sliderLabel, slider, labelsToggle, reset);

  const layout = el("div", { class: "topic-layout" });
  const card = el("div", { class: "graph-card" });
  const side = el("div", { class: "topic-side" });
  layout.append(card, side);
  const legend = el("div", { class: "legend" });
  host.append(controls, layout, legend);

  const agents = [];
  for (const name of agentOrder(usage)) if (nodes.some((node) => node.agents.includes(name))) agents.push(name);
  for (const node of nodes) if (!agents.includes(node.dominant)) agents.push(node.dominant);

  let mode = "message";
  let query = "";
  let agent = null;
  let pinned = null;
  let hover = null;
  let showLabels = true;
  const cuts = {
    message: defaultCut(links.filter((item) => item.kind === "message"), 32),
    agent: defaultCut(links.filter((item) => item.kind === "agent"), 28),
  };

  function defaultCut(edges, limit) {
    const weights = edges.map((edge) => edge.weight).sort((a, b) => a - b);
    if (!weights.length) return 1;
    let cut = weights[0];
    for (const weight of weights) {
      cut = weight;
      if (weights.filter((value) => value >= weight).length <= limit) break;
    }
    return cut;
  }

  for (const [id, label] of [["message", "Same message"], ["agent", "Same agent"]]) {
    const button = el("button", { type: "button", "aria-pressed": id === "message" ? "true" : "false" }, [label]);
    button.addEventListener("click", () => {
      mode = id;
      for (const peer of modeSeg.querySelectorAll("button")) peer.setAttribute("aria-pressed", String(peer === button));
      syncSlider();
      restyle();
    });
    modeSeg.append(button);
  }
  slider.addEventListener("input", () => {
    cuts[mode] = Number(slider.value);
    sliderLabel.querySelector("b").textContent = slider.value;
    restyle();
  });
  search.addEventListener("input", () => {
    query = search.value.trim().toLowerCase();
    restyle();
    paintList();
  });
  labelsToggle.querySelector("input").addEventListener("change", (event) => {
    showLabels = event.target.checked;
    restyle();
  });

  for (const name of agents) {
    const button = el("button", { type: "button", "aria-pressed": "true" }, [
      el("i", { class: "swatch", style: `background:${colorFor(name)}` }),
      name,
    ]);
    button.addEventListener("click", () => {
      agent = agent === name ? null : name;
      for (const peer of legend.querySelectorAll("button")) {
        peer.setAttribute("aria-pressed", String(!agent || peer === button));
      }
      restyle();
      paintList();
    });
    legend.append(button);
  }

  const width = Math.max(card.clientWidth || 760, 320);
  const height = 640;
  const svg = d3.select(card).append("svg").attr("role", "img").attr("aria-label", "Topic map. Node size is keyword-hit count. Lines connect labels that co-occur.").attr("viewBox", `0 0 ${width} ${height}`);
  const g = svg.append("g");
  const zoom = d3.zoom().scaleExtent([0.45, 3]).on("zoom", (event) => g.attr("transform", event.transform));
  svg.call(zoom);
  svg.on("click", () => { pinned = null; restyle(); });

  const centers = new Map();
  const dominantsSeen = [...new Set(nodes.map((node) => node.dominant))];
  dominantsSeen.forEach((name, index) => {
    const angle = (index / dominantsSeen.length) * Math.PI * 2 - Math.PI / 2;
    const ring = Math.min(width, height) * 0.33;
    centers.set(name, { x: width / 2 + Math.cos(angle) * ring, y: height / 2 + Math.sin(angle) * ring * 0.82 });
  });
  nodes.forEach((node, index) => {
    const center = centers.get(node.dominant);
    const angle = (index / nodes.length) * Math.PI * 2;
    node.x = center.x + Math.cos(angle) * 24;
    node.y = center.y + Math.sin(angle) * 24;
  });

  const simLinks = links.filter((item) => item.kind === "message");
  const simulation = d3.forceSimulation(nodes)
    .force("link", d3.forceLink(simLinks).distance((edge) => Math.max(72, 190 - Math.sqrt(edge.weight) * 12)).strength((edge) => Math.min(0.4, 0.04 + Math.sqrt(edge.weight) / 30)))
    .force("charge", d3.forceManyBody().strength(-260))
    .force("collide", d3.forceCollide().radius((node) => node.r + 30))
    .force("x", d3.forceX((node) => centers.get(node.dominant).x).strength(0.14))
    .force("y", d3.forceY((node) => centers.get(node.dominant).y).strength(0.14))
    .stop();
  for (let step = 0; step < 360; step++) simulation.tick();

  const linkSel = g.append("g").selectAll("line").data(links).join("line")
    .attr("stroke", "rgba(243,239,230,0.45)").attr("stroke-linecap", "round");
  const nodeSel = g.append("g").selectAll("g").data(nodes).join("g").attr("cursor", "grab");
  nodeSel.append("circle").attr("class", "ring").attr("fill", "none").attr("stroke-dasharray", "3 3");
  nodeSel.append("circle").attr("class", "core");
  const labelSel = g.append("g").selectAll("text").data(nodes).join("text")
    .attr("class", "graph-label").attr("stroke", "#141712").attr("stroke-width", 4).attr("paint-order", "stroke").attr("fill", "#f3efe6")
    .style("pointer-events", "none");
  labelSel.each(function place(node) {
    const lines = labelLines(node.id);
    const text = d3.select(this);
    lines.forEach((line, index) => {
      text.append("tspan").attr("x", 0).attr("dy", index === 0 ? 0 : 13).text(line);
    });
  });
  let keptLabels = new Set(nodes.map((node) => node.id));

  function recomputeLabels() {
    const boxes = nodes.map((node) => {
      const lines = labelLines(node.id);
      const w = Math.max(...lines.map((line) => line.length)) * 6.5 + 10;
      const h = lines.length * 14 + 4;
      const sign = node.x >= width / 2 ? 1 : -1;
      const x = sign > 0 ? node.x + node.r + 6 : node.x - node.r - 6 - w;
      return { id: node.id, x, y: node.y - h / 2, w, h, count: node.count };
    }).sort((a, b) => b.count - a.count);
    const kept = new Set();
    const accepted = [];
    for (const box of boxes) {
      const hit = accepted.some((other) => box.x < other.x + other.w + 6 && box.x + box.w + 6 > other.x && box.y < other.y + other.h && box.y + box.h > other.y);
      if (!hit) {
        kept.add(box.id);
        accepted.push(box);
      }
    }
    keptLabels = kept;
  }

  function ticked() {
    linkSel.attr("x1", (edge) => edge.source.x).attr("y1", (edge) => edge.source.y).attr("x2", (edge) => edge.target.x).attr("y2", (edge) => edge.target.y);
    nodeSel.attr("transform", (node) => `translate(${node.x},${node.y})`);
    nodeSel.select(".core").attr("r", (node) => node.r).attr("fill", (node) => colorFor(node.dominant));
    nodeSel.select(".ring").attr("r", (node) => node.r + 5).attr("stroke", (node) => colorFor(node.dominant)).attr("display", (node) => node.routine > 0 ? null : "none");
    labelSel.attr("text-anchor", (node) => node.x >= width / 2 ? "start" : "end").each(function place(node) {
      const lines = this.querySelectorAll("tspan");
      const sign = node.x >= width / 2 ? 1 : -1;
      const x = node.x + sign * (node.r + 8);
      lines.forEach((tspan) => tspan.setAttribute("x", x));
      this.setAttribute("y", node.y - ((lines.length - 1) * 13) / 2 + 4);
    });
  }
  ticked();
  recomputeLabels();
  simulation.on("tick", ticked);

  nodeSel.call(d3.drag()
    .on("start", (event, node) => {
      event.sourceEvent.stopPropagation();
      if (!event.active) simulation.alphaTarget(0.25).restart();
      node.fx = node.x;
      node.fy = node.y;
    })
    .on("drag", (event, node) => { node.fx = event.x; node.fy = event.y; })
    .on("end", (event, node) => {
      if (!event.active) simulation.alphaTarget(0);
      node.fx = null;
      node.fy = null;
      recomputeLabels();
      restyle();
    }));
  nodeSel.on("click", (event, node) => {
    event.stopPropagation();
    pinned = pinned === node ? null : node;
    restyle();
    paintList();
  });
  nodeSel.on("mousemove", (event, node) => { hover = node; restyle(); showTopicTip(event, node, links); });
  nodeSel.on("mouseleave", () => { hover = null; hideTip(); restyle(); });

  function nodeOn(node) {
    if (query && !node.id.toLowerCase().includes(query)) return false;
    if (agent && !node.agents.includes(agent)) return false;
    return true;
  }
  function neighborsOf(node) {
    const set = new Set();
    for (const edge of links) {
      if (edge.kind !== mode || edge.weight < cuts[mode]) continue;
      if (edge.source === node) set.add(edge.target);
      if (edge.target === node) set.add(edge.source);
    }
    return set;
  }
  function restyle() {
    const focus = pinned || hover;
    const neighbors = focus ? neighborsOf(focus) : new Set();
    const weights = links.filter((edge) => edge.kind === mode).map((edge) => edge.weight);
    const min = weights.length ? Math.min(...weights) : 0;
    const max = weights.length ? Math.max(...weights) : 1;
    nodeSel.attr("opacity", (node) => {
      if (!nodeOn(node)) return 0.08;
      if (focus && node !== focus && !neighbors.has(node)) return 0.18;
      return 1;
    });
    labelSel.attr("display", (node) => {
      if (!showLabels || !nodeOn(node)) return "none";
      if (node === hover || node === pinned) return null;
      if (hover && neighborsOf(hover).has(node)) return null;
      if (pinned && neighborsOf(pinned).has(node)) return null;
      return keptLabels.has(node.id) ? null : "none";
    });
    linkSel
      .attr("display", (edge) => edge.kind === mode && edge.weight >= cuts[mode] && nodeOn(edge.source) && nodeOn(edge.target) && (!focus || edge.source === focus || edge.target === focus) ? null : "none")
      .attr("stroke-width", (edge) => 0.6 + Math.sqrt(edge.weight) * 0.55)
      .attr("stroke-opacity", (edge) => 0.15 + 0.5 * Math.sqrt((edge.weight - min) / (max - min || 1)));
  }
  function syncSlider() {
    const pool = links.filter((edge) => edge.kind === mode);
    const min = pool.reduce((value, edge) => Math.min(value, edge.weight), Infinity);
    const max = pool.reduce((value, edge) => Math.max(value, edge.weight), 1);
    const lo = Number.isFinite(min) ? min : 1;
    slider.min = String(lo);
    slider.max = String(Math.max(lo, max));
    slider.value = String(Math.min(Math.max(cuts[mode], lo), max));
    cuts[mode] = Number(slider.value);
    slider.disabled = lo === max;
    sliderLabel.querySelector("b").textContent = slider.value;
    sliderLabel.lastChild.textContent = mode === "agent" ? " agents" : " shared messages";
  }
  function paintList() {
    side.replaceChildren();
    const max = d3.max(nodes, (node) => node.count) || 1;
    const shown = nodes.filter(nodeOn).sort((a, b) => b.count - a.count);
    if (!shown.length) {
      side.append(el("p", { class: "empty" }, ["No labels match."]));
      return;
    }
    for (const node of shown) {
      const button = el("button", { type: "button", class: "topic-item", "aria-pressed": pinned === node ? "true" : "false" });
      button.append(el("strong", {}, [node.id]));
      const meta = [`${fmt(node.count)} hits`, node.dominant];
      if (node.tied.length > 1) meta[1] = `tie: ${node.tied.join(", ")}`;
      if (node.routine > 0) meta.push(`${fmt(node.routine)} routine hits`);
      button.append(el("div", { class: "meta" }, [meta.join(" · ")]));
      const meter = el("div", { class: "meter" });
      meter.append(el("span", { style: `width:${(node.count / max) * 100}%;background:${colorFor(node.dominant)}` }));
      button.append(meter);
      button.addEventListener("click", () => {
        pinned = pinned === node ? null : node;
        restyle();
        paintList();
      });
      button.addEventListener("mouseenter", (event) => { hover = node; restyle(); showTopicTip(event, node, links); });
      button.addEventListener("mouseleave", () => { hover = null; hideTip(); restyle(); });
      side.append(button);
    }
  }
  function fit() {
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const node of nodes) {
      minX = Math.min(minX, node.x - node.r - 150);
      maxX = Math.max(maxX, node.x + node.r + 120);
      minY = Math.min(minY, node.y - node.r - 36);
      maxY = Math.max(maxY, node.y + node.r + 36);
    }
    const scale = Math.min(1.15, width / Math.max(1, maxX - minX), height / Math.max(1, maxY - minY));
    return d3.zoomIdentity.translate((width - scale * (minX + maxX)) / 2, (height - scale * (minY + maxY)) / 2).scale(scale);
  }
  const fitted = fit();
  svg.call(zoom.transform, fitted);
  reset.addEventListener("click", () => {
    pinned = null;
    agent = null;
    search.value = "";
    query = "";
    for (const button of legend.querySelectorAll("button")) button.setAttribute("aria-pressed", "true");
    svg.transition().duration(250).call(zoom.transform, fitted);
    restyle();
    paintList();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") { pinned = null; restyle(); paintList(); }
  });
  syncSlider();
  restyle();
  paintList();
}

function labelLines(label) {
  const words = label.split(" ");
  if (label.length <= 18 || words.length < 2) return [label];
  let best = 1;
  let bestScore = Infinity;
  for (let index = 1; index < words.length; index++) {
    const left = words.slice(0, index).join(" ");
    const right = words.slice(index).join(" ");
    const score = Math.max(left.length, right.length);
    if (score < bestScore) { bestScore = score; best = index; }
  }
  return [words.slice(0, best).join(" "), words.slice(best).join(" ")];
}

function showTopicTip(event, node, links) {
  showTip(event.clientX, event.clientY, (tip) => {
    tip.append(el("strong", {}, [node.id]));
    tip.append(el("p", {}, [`${fmt(node.count)} keyword hits`]));
    if (node.routine > 0) tip.append(el("p", {}, [`${fmt(node.routine)} routine-run hits, not in the node size`]));
    const agents = Object.entries(node.perAgent).sort((a, b) => b[1] - a[1]);
    if (agents.length) {
      tip.append(el("p", { class: "muted" }, [agents.slice(0, 6).map(([name, count]) => `${name} ${fmt(count)}`).join(" · ")]));
    }
    const related = links
      .filter((edge) => edge.kind === "message" && (edge.source === node || edge.target === node))
      .sort((a, b) => b.weight - a.weight)
      .slice(0, 5);
    for (const edge of related) {
      const other = edge.source === node ? edge.target.id : edge.source.id;
      tip.append(el("p", {}, [`${other} · ${fmt(edge.weight)} shared messages`]));
    }
  });
}

function renderTime(usage) {
  const days = daysIn(usage);
  const agents = agentOrder(usage);
  const view = section({
    id: "over-time",
    nav: "Time",
    kicker: "02 — Time",
    title: "Usage over time",
    lede: "Daily message counts from transcript search, stacked by agent. The calendar uses the same totals. Routine-run notices are not in this series.",
  });
  const grid = el("div", { class: "split" });
  const chartPanel = el("div", { class: "panel" });
  chartPanel.append(el("h3", {}, ["Messages by day"]));
  const chart = el("div");
  chartPanel.append(chart);
  const series = agents.map((name, index) => ({
    name,
    color: colorFor(name, index),
    values: days.map((day) => messageOn(usage, name, day)),
  }));
  const plotted = series.reduce((sum, item) => sum + item.values.reduce((a, b) => a + b, 0), 0);
  const reported = usage.totals?.messages_searchtranscripts;
  const note = typeof reported === "number" && reported !== plotted
    ? `These bars sum to ${fmt(plotted)}. The file’s message total is ${fmt(reported)}.`
    : `These bars sum to ${fmt(plotted)} messages.`;
  chartPanel.append(el("p", { class: "note" }, [note]));
  const tableRows = days.map((day) => [formatDay(day), fmt(agents.reduce((sum, name) => sum + messageOn(usage, name, day), 0)), ...agents.map((name) => fmt(messageOn(usage, name, day)))]);
  const details = el("details");
  details.append(el("summary", {}, ["Daily message counts"]));
  details.append(dataTable(["Day", "Total", ...agents], tableRows));
  chartPanel.append(details);

  const calPanel = el("div", { class: "panel" });
  calPanel.append(el("h3", {}, ["Calendar"]));
  const calHost = el("div");
  calPanel.append(calHost, el("p", { class: "note" }, ["Days outside the first and last date in the file are left empty. A day inside the window with no messages would show 0."]));
  grid.append(chartPanel, calPanel);
  view.body.append(grid);
  mountStackedBar(chart, {
    labels: days,
    series,
    allowNormalize: true,
    formatLabel: formatDay,
    aria: "Daily messages stacked by agent",
  });
  drawCalendar(calHost, days, (day) => agents.reduce((sum, name) => sum + messageOn(usage, name, day), 0));
  return view;
}

function drawCalendar(host, days, valueOf) {
  if (!days.length) {
    host.append(el("p", { class: "empty" }, ["No days in this file."]));
    return;
  }
  const min = days[0];
  const max = days[days.length - 1];
  const start = parseISODate(min);
  const end = parseISODate(max);
  const maxValue = Math.max(...days.map(valueOf), 0);
  const months = [];
  let y = start.y;
  let m = start.m;
  while (y < end.y || (y === end.y && m <= end.m)) {
    months.push({ y, m });
    m += 1;
    if (m === 13) { m = 1; y += 1; }
    if (months.length > 18) break;
  }
  const weekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  const monthName = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  host.replaceChildren();
  for (const month of months) {
    const first = new Date(Date.UTC(month.y, month.m - 1, 1));
    const count = new Date(Date.UTC(month.y, month.m, 0)).getUTCDate();
    const lead = first.getUTCDay();
    const cells = lead + count;
    const rows = Math.ceil(cells / 7);
    const size = 28;
    const label = 16;
    const width = 7 * size + 8;
    const height = label + rows * size + 8;
    const svg = d3.select(host).append("svg").attr("class", "cal").attr("viewBox", `0 0 ${width} ${height}`).attr("role", "img").attr("aria-label", `${monthName[month.m - 1]} ${month.y} message calendar`);
    svg.append("text").attr("x", 4).attr("y", 12).attr("fill", "#f3efe6").attr("font-size", 13).text(`${monthName[month.m - 1]} ${month.y}`);
    weekdays.forEach((name, index) => {
      svg.append("text").attr("x", 4 + index * size + size / 2).attr("y", label + 10).attr("text-anchor", "middle").attr("fill", "#a39c90").attr("font-size", 10).text(name);
    });
    for (let day = 1; day <= count; day++) {
      const iso = `${month.y}-${String(month.m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
      const index = lead + day - 1;
      const column = index % 7;
      const row = Math.floor(index / 7);
      const x = 4 + column * size;
      const y = label + 16 + row * size;
      const inside = iso >= min && iso <= max;
      const value = inside ? valueOf(iso) : null;
      svg.append("rect").attr("x", x).attr("y", y).attr("width", size - 4).attr("height", size - 6).attr("rx", 4)
        .attr("fill", inside ? heatColor(maxValue ? value / maxValue : 0) : "transparent")
        .attr("stroke", inside ? "transparent" : "rgba(243,239,230,0.12)");
      svg.append("text").attr("x", x + 4).attr("y", y + 12).attr("fill", inside && value / (maxValue || 1) > 0.72 ? "#1a140c" : "#f3efe6").attr("font-size", 10).text(String(day));
      if (inside) {
        svg.append("rect").attr("x", x).attr("y", y).attr("width", size - 4).attr("height", size - 6).attr("fill", "transparent")
          .on("mousemove", (event) => showTip(event.clientX, event.clientY, (tip) => {
            tip.append(el("strong", {}, [formatDay(iso)]));
            tip.append(el("p", {}, [`${fmt(value)} messages`]));
          }))
          .on("mouseleave", hideTip);
      }
    }
  }
}

function renderAgents(usage) {
  const view = section({
    id: "agents",
    nav: "Agents",
    kicker: "03 — Agents",
    title: "Who did the work",
    lede: "Bar length is turns. Color splits direct asks, routine runs, bot-to-bot messages, background tasks, and system prompts. The message count sits beside the name because it is a different series.",
  });
  const byType = usage.totals?.turns_by_type || {};
  const order = typeOrder(byType);
  const total = order.reduce((sum, key) => sum + (Number(byType[key]) || 0), 0);
  const summary = el("div", { class: "panel" });
  summary.append(el("h3", {}, ["Turns by type"]));
  const mix = el("div", { class: "mix", role: "img", "aria-label": "Share of turns by type" });
  for (const key of order) {
    const value = Number(byType[key]) || 0;
    if (!value || !total) continue;
    mix.append(el("i", { style: `width:${(value / total) * 100}%;background:${typeColor(key)}`, title: `${typeLabel(key)} ${fmt(value)}` }));
  }
  summary.append(mix);
  const legend = el("div", { class: "legend" });
  for (const key of order) {
    legend.append(el("span", { class: "lg" }, [el("i", { class: "swatch", style: `background:${typeColor(key)}` }), `${typeLabel(key)} ${fmt(Number(byType[key]) || 0)}`]));
  }
  summary.append(legend);
  const direct = usage.routine_vs_direct || {};
  if (typeof direct.user_direct === "number" && typeof direct.routine_triggered === "number") {
    summary.append(el("p", { class: "note" }, [`Direct asks ${fmt(direct.user_direct)} · routine runs ${fmt(direct.routine_triggered)} · bot to bot ${fmt(direct.bot_to_bot)} · background ${fmt(direct.background_task)} · system ${fmt(direct.system)}.`]));
  }
  if (usage.routine_vs_direct?.definition) {
    const more = el("details");
    more.append(el("summary", {}, ["How a turn is classified"]));
    more.append(el("p", { class: "note" }, [usage.routine_vs_direct.definition]));
    summary.append(more);
  }
  const activity = direct.usage_share_by_activity_30d;
  if (activity && typeof activity === "object") {
    summary.append(el("p", { class: "note" }, [`30-day usage share, which is not the same unit as these turns: ${Object.entries(activity).map(([key, value]) => `${key} ${value}`).join(" · ")}.`]));
  }
  view.body.append(summary);

  const panel = el("div", { class: "panel" });
  panel.append(el("h3", {}, ["Per agent"]));
  panel.append(el("p", { class: "note" }, ["Bar length is turns. Color is the turn mix. The message count is the other series and is not drawn on the bar."]));
  const agents = agentOrder(usage);
  const ranked = [...agents].sort((a, b) => (usage.per_agent_totals?.[b]?.turns_readtranscript || 0) - (usage.per_agent_totals?.[a]?.turns_readtranscript || 0));
  const maxTurns = Math.max(...ranked.map((name) => usage.per_agent_totals?.[name]?.turns_readtranscript || 0), 1);
  for (const name of ranked) {
    const row = usage.per_agent_totals?.[name];
    if (!row) continue;
    const turns = row.turns_readtranscript || 0;
    const line = el("div", { class: "agent-row" });
    const label = el("div");
    label.append(el("div", { class: "agent-name" }, [name]));
    label.append(el("div", { class: "subline" }, [`${fmt(row.messages_searchtranscripts)} messages · ${fmt(turns)} turns`]));
    const routines = Object.entries(row.routine_runs_by_routine || {}).sort((a, b) => b[1] - a[1]);
    if (routines.length) label.append(el("div", { class: "subline" }, [routines.map(([routine, count]) => `${routine} ${fmt(count)}`).join(" · ")]));
    const track = el("div", { class: "track", style: "height:16px" });
    const stack = el("div", { class: "mix", style: `width:${turns ? (turns / maxTurns) * 100 : 0}%` });
    const parts = typeOrder(row.turns_by_type || {});
    for (const key of parts) {
      const value = Number(row.turns_by_type?.[key]) || 0;
      if (!value || !turns) continue;
      stack.append(el("i", { style: `width:${(value / turns) * 100}%;background:${typeColor(key)}`, title: `${typeLabel(key)} ${fmt(value)}` }));
    }
    track.append(stack);
    line.append(label, track);
    panel.append(line);
  }
  view.body.append(panel);
  return view;
}

function renderClock(usage) {
  const grid = usage.hour_weekday_et || {};
  const view = section({
    id: "clock",
    nav: "Clock",
    kicker: "04 — Clock",
    title: "When the turns landed",
    lede: `Hour and weekday${usage.timezone ? ` in ${usage.timezone}` : ""} for turns that carried a timestamp. Routine-run notices have no clock time, so they are not in this grid.`,
  });
  const panel = el("div", { class: "panel" });
  const modes = [
    ["all_timestamped_turns", "All timestamped"],
    ["user_direct_turns", "Direct asks"],
  ].filter(([key]) => Array.isArray(grid[key]));
  const controls = el("div", { class: "controls" });
  const seg = el("div", { class: "seg", role: "group", "aria-label": "Which turns" });
  const host = el("div", { class: "hscroll" });
  const blurb = el("p", { class: "note" });
  controls.append(seg);
  panel.append(controls, host, blurb);
  let current = modes[0]?.[0];
  function draw() {
    const matrix = grid[current] || [];
    const rows = grid.weekday_order || [];
    const cols = (grid.hours || []).map((hour) => String(hour).padStart(2, "0"));
    const mismatch = matrix.length !== rows.length || matrix.some((row) => row.length !== cols.length);
    host.replaceChildren();
    if (!current || mismatch) {
      host.append(el("p", { class: "empty" }, ["The hour × weekday grid is missing or its shape does not match the weekday and hour labels."]));
      blurb.textContent = "";
      return;
    }
    let peak = { value: -1, row: "", col: "" };
    matrix.forEach((row, rowIndex) => row.forEach((value, colIndex) => {
      if (value > peak.value) peak = { value, row: rows[rowIndex], col: cols[colIndex] };
    }));
    const sum = matrix.reduce((total, row) => total + row.reduce((a, b) => a + b, 0), 0);
    mountHeat(host, {
      rows,
      cols,
      values: matrix,
      rowTotals: true,
      labelW: 36,
      colTick: (_, index) => index % 3 === 0,
      aria: "Turns by weekday and hour",
      format: (value) => `${fmt(value)} timestamped turns`,
    });
    blurb.textContent = peak.value >= 0
      ? `${fmt(sum)} turns in this grid. Busiest cell: ${peak.row} ${peak.col}:00, ${fmt(peak.value)}. Rows follow the weekday order stored in the file. Columns are hours in ${usage.timezone || "the file’s timezone"}.`
      : "";
  }
  for (const [key, label] of modes) {
    const button = el("button", { type: "button", "aria-pressed": key === current ? "true" : "false" }, [label]);
    button.addEventListener("click", () => {
      current = key;
      for (const peer of seg.querySelectorAll("button")) peer.setAttribute("aria-pressed", String(peer === button));
      draw();
    });
    seg.append(button);
  }
  draw();
  view.body.append(panel);

  const byAgent = grid.per_agent_hour_all_turns;
  const hours = grid.hours || [];
  if (byAgent && hours.length) {
    const agents = agentOrder(usage).filter((name) => Array.isArray(byAgent[name]) && byAgent[name].length === hours.length);
    if (agents.length) {
      const extra = el("div", { class: "panel" });
      extra.append(el("h3", {}, ["By agent and hour"]));
      extra.append(el("p", { class: "note" }, ["Timestamped turns summed across days. This cut is not split by weekday, and routine runs are still absent."]));
      const scroll = el("div", { class: "hscroll" });
      mountHeat(scroll, {
        rows: agents,
        cols: hours.map((hour) => String(hour).padStart(2, "0")),
        values: agents.map((name) => byAgent[name]),
        rowTotals: true,
        labelW: 108,
        colTick: (_, index) => index % 3 === 0,
        aria: "Timestamped turns by agent and hour",
        format: (value, agent, hour) => `${agent}, ${hour}:00 — ${fmt(value)} turns`,
      });
      extra.append(scroll);
      view.body.append(extra);
    }
  }
  return view;
}

function renderPlan(usage) {
  const sub = usage.subscription_usage || {};
  const view = section({
    id: "plan",
    nav: "Plan",
    kicker: "05 — Plan",
    title: "Subscription shares",
    lede: "Shares of Grok Bot usage from the subscription report. They are not the message counts in the charts above.",
  });
  const limit = sub.weekly_usage_limit || {};
  const top = el("div", { class: "panel" });
  if (sub.plan) top.append(el("span", { class: "chip" }, [sub.plan]));
  if (typeof limit.percent_used === "number") {
    top.append(el("h3", {}, [`${limit.percent_used}% of the weekly limit`]));
    const meter = el("div", { class: "meter limit" });
    meter.append(el("span", { style: `--p:${Math.min(100, Math.max(0, limit.percent_used))}%` }));
    top.append(meter);
  }
  const bits = [limit.note, limit.resets ? `Resets ${limit.resets}` : "", sub.additional_usage_credits_left != null ? `Additional usage credits left ${sub.additional_usage_credits_left}` : ""].filter(Boolean);
  if (bits.length) top.append(el("p", { class: "note" }, [bits.join(" · ")]));
  if (top.childNodes.length) view.body.append(top);

  const activity = shareObject(sub.share_by_activity, ["Routines", "Chats with the user", "Bot-to-Bot"]);
  const bots = shareObject(sub.share_by_bot);
  const split = el("div", { class: "split even" });
  if (activity.length) {
    const panel = el("div", { class: "panel" });
    panel.append(el("h3", {}, ["By activity"]));
    mountShareList(panel, activity);
    split.append(panel);
  }
  if (bots.length) {
    const panel = el("div", { class: "panel" });
    panel.append(el("h3", {}, ["By bot"]));
    mountShareList(panel, bots);
    split.append(panel);
  }
  if (split.childNodes.length) view.body.append(split);

  const routines = Array.isArray(sub.share_by_routine) ? sub.share_by_routine : [];
  const days = shareObject(sub.share_by_day_utc, [], "#e4a15a");
  const lower = el("div", { class: "split even" });
  if (routines.length) {
    const panel = el("div", { class: "panel" });
    panel.append(el("h3", {}, ["By routine"]));
    panel.append(dataTable(
      ["Routine", "Share", "State"],
      routines.map((row) => [row.routine ?? "", row.share ?? "", row.state ?? ""]),
    ));
    lower.append(panel);
  }
  if (days.length) {
    const panel = el("div", { class: "panel" });
    panel.append(el("h3", {}, ["By UTC day"]));
    panel.append(el("p", { class: "note" }, ["These are reported usage shares, not the message counts in the calendar."]));
    mountShareList(panel, days);
    lower.append(panel);
  }
  if (lower.childNodes.length) view.body.append(lower);
  if (!view.body.childNodes.length) view.body.append(el("p", { class: "empty" }, ["No subscription block in this file."]));
  return view;
}

function shareObject(obj, preferred = [], color) {
  if (!obj || typeof obj !== "object") return [];
  const keys = [...preferred.filter((key) => key in obj), ...Object.keys(obj).filter((key) => !preferred.includes(key))];
  return keys.map((key, index) => {
    const parsed = shareValue(obj[key]);
    if (!parsed) return null;
    return { label: key, text: parsed.label, value: parsed.value, capped: parsed.capped, color: color || colorFor(key, index) };
  }).filter(Boolean);
}

function renderNotes(usage) {
  const view = section({
    id: "notes",
    nav: "Notes",
    kicker: "06 — Notes",
    title: "How this was counted",
    lede: "The figures above are the aggregates in data/usage.json. Nothing on the page is estimated, and no transcript text is stored.",
  });
  const panel = el("div", { class: "panel notes" });
  const list = el("ul");
  const points = [
    "A message is user or assistant text visible to transcript search. A turn is one user-role entry: a direct ask, a bot-to-bot message, a routine-run notice, a background-task completion, or a system prompt. They are counted separately. Sessions are not a unit the tools expose.",
    "Topics are keyword hits, not labels the product assigned. One message can match several labels, so the counts do not partition the messages. The node size uses the non-routine count. Routine-run hits are stored beside it.",
    "Same-message lines count messages that matched both labels. Pairs under the collector’s cutoff are absent. Same-agent lines count agents in which both labels occur; in this extract that web is dense because a few agents touch many labels.",
    "Timestamp tags marked UTC-8 were shifted to America/New_York before the hour and weekday grids were built. Routine-run notices have no timestamp, so they are missing from the clock and from the timestamped daily table.",
    "Message totals and turn totals were taken a few minutes apart. A transcript that grew during collection can disagree. Top G’s turn table stops short of the end of its transcript; its message counts are the search totals.",
    "The collector runs inside the 4chan agent, so that agent’s own transcript is not readable. Deleted bots, group chats, and other people’s bots are not readable either. Both appear only where the subscription report gives them a share.",
    "Subscription figures are shares of Grok Bot usage over the reported window, not message counts. The weekly limit is shared with other apps on the plan. The last evening of the extract is empty because collection stopped that afternoon.",
  ];
  for (const point of points) list.append(el("li", {}, [point]));
  panel.append(list);
  const recorded = recordedNotes(usage);
  if (recorded.length) {
    const more = el("details");
    more.append(el("summary", {}, ["Wording recorded in the file"]));
    const notes = el("ul");
    for (const note of recorded) notes.append(el("li", {}, [note]));
    more.append(notes);
    panel.append(more);
  }
  view.body.append(panel);
  return view;
}

function recordedNotes(usage) {
  const notes = [];
  const units = usage.coverage?.unit_definitions || {};
  for (const [key, value] of Object.entries(units)) notes.push(`${key}: ${value}`);
  if (usage.topic_method) notes.push(usage.topic_method);
  if (usage.per_day?.note) notes.push(usage.per_day.note);
  const bins = usage.hour_weekday_et?.message_6h_bins_by_agent_day;
  if (bins?.note) notes.push(bins.note);
  for (const item of usage.coverage?.agents_unavailable || []) {
    if (item?.agent && item?.reason) notes.push(`${item.agent}: ${item.reason}`);
  }
  for (const item of usage.unavailable || []) notes.push(String(item));
  const sub = usage.subscription_usage || {};
  if (sub.source) notes.push(sub.source);
  if (sub.breakdown_window) notes.push(sub.breakdown_window);
  if (sub.weekly_usage_limit?.note) notes.push(sub.weekly_usage_limit.note);
  return notes;
}

function renderFooter(usage, extras) {
  const footer = el("footer", { class: "footer" });
  const generated = usage.generated_at ? `Extract generated ${formatGenerated(usage.generated_at)}.` : "";
  const more = extras.length ? ` Also showing ${extras.map((file) => file.name).join(", ")}.` : "";
  footer.append(el("p", {}, [`Numbers are read from data/usage.json. ${generated}${more} Replace the data files and refresh.`]));
  return footer;
}

boot();
