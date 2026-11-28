const d3 = window.d3;

export const NAMED_COLORS = {
  "The Wolf": "#e4a15a",
  Starlinker: "#7eb6d6",
  "Top G": "#e07a6a",
  Santa: "#d6456a",
  "JAWS LUVR": "#3cbfa0",
  "Travel Agent": "#8fa86a",
  "Sports Bot": "#a497e0",
  Basketballer: "#a497e0",
  "206 Tracker": "#5ec8d8",
  Mechatronics: "#d4a08c",
  "4chan": "#8d887f",
  "Deleted bots, group chats and other people's bots": "#6a655e",
  Routines: "#e2a04a",
  "Chats with the user": "#8fb4d4",
  "Bot-to-Bot": "#d86b9a",
};
const PALETTE = ["#e4a15a", "#7eb6d6", "#e07a6a", "#d6456a", "#3cbfa0", "#8fa86a", "#a497e0", "#5ec8d8", "#d4a08c", "#d08a4c", "#9bb0c8", "#c47eae"];

export const TYPE_COLOR = {
  user_direct: "#f3efe4",
  routine_run: "#e2a04a",
  routine_triggered: "#e2a04a",
  bot_to_bot: "#d86b9a",
  background_task: "#7ea36b",
  system: "#8d8880",
};
const TYPE_LABEL = {
  user_direct: "Direct asks",
  routine_run: "Routine runs",
  routine_triggered: "Routine runs",
  bot_to_bot: "Bot to bot",
  background_task: "Background tasks",
  system: "System",
};
const TYPE_ORDER = ["user_direct", "routine_run", "bot_to_bot", "background_task", "system"];

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function el(tag, attrs, children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs || {})) {
    if (value == null || value === false) continue;
    if (key === "class") node.className = value;
    else if (key === "hidden") node.hidden = true;
    else node.setAttribute(key, value);
  }
  for (const child of children || []) {
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export function fmt(n) {
  if (typeof n !== "number" || !Number.isFinite(n)) return "—";
  return n.toLocaleString("en-US");
}

export function num(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string") return null;
  const text = value.trim();
  if (!text || text.startsWith("<")) return null;
  const parsed = Number(text.replace(/[%$,]/g, ""));
  return Number.isFinite(parsed) ? parsed : null;
}

export function shareValue(raw) {
  const text = String(raw ?? "").trim();
  if (!text) return null;
  if (text.startsWith("<")) {
    const ceiling = Number(text.slice(1).replace("%", ""));
    return { label: text, value: Number.isFinite(ceiling) ? ceiling : 1, capped: true };
  }
  const parsed = Number(text.replace("%", ""));
  if (!Number.isFinite(parsed)) return null;
  return { label: text.includes("%") ? text : String(parsed), value: parsed, capped: false };
}

export function colorFor(name, index = 0) {
  return NAMED_COLORS[name] || PALETTE[index % PALETTE.length];
}

export function typeLabel(key) {
  return TYPE_LABEL[key] || key;
}

export function typeColor(key, index = 0) {
  return TYPE_COLOR[key] || PALETTE[index % PALETTE.length];
}

export function typeOrder(obj) {
  const keys = Object.keys(obj || {});
  const ordered = TYPE_ORDER.filter((key) => keys.includes(key));
  for (const key of keys) if (!ordered.includes(key)) ordered.push(key);
  return ordered;
}

export function parseISODate(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  if (!match) return null;
  return { y: +match[1], m: +match[2], d: +match[3], iso: `${match[1]}-${match[2]}-${match[3]}` };
}

export function formatRange(start, end) {
  const a = parseISODate(start);
  const b = parseISODate(end);
  if (!a || !b) return [start, end].filter(Boolean).join(" – ");
  if (a.y === b.y && a.m === b.m) return `${a.d}–${b.d} ${MONTHS[a.m - 1]} ${a.y}`;
  if (a.y === b.y) return `${a.d} ${MON[a.m - 1]} – ${b.d} ${MON[b.m - 1]} ${a.y}`;
  return `${a.d} ${MON[a.m - 1]} ${a.y} – ${b.d} ${MON[b.m - 1]} ${b.y}`;
}

export function formatDay(iso) {
  const date = parseISODate(iso);
  if (!date) return String(iso ?? "");
  return `${MON[date.m - 1]} ${date.d}`;
}

export function formatGenerated(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(String(iso || ""));
  if (!match) return String(iso || "");
  return `${+match[3]} ${MON[+match[2] - 1]} ${match[1]}, ${match[4]}:${match[5]}`;
}

export function eachDate(start, end) {
  const a = parseISODate(start);
  const b = parseISODate(end);
  if (!a || !b) return [];
  const out = [];
  let y = a.y;
  let m = a.m;
  let d = a.d;
  while (out.length < 800) {
    const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    out.push(iso);
    if (iso === b.iso) break;
    const next = new Date(Date.UTC(y, m - 1, d + 1));
    y = next.getUTCFullYear();
    m = next.getUTCMonth() + 1;
    d = next.getUTCDate();
  }
  return out;
}

export function agentOrder(usage) {
  const names = [];
  const add = (name) => {
    if (name && !names.includes(name)) names.push(name);
  };
  (usage?.coverage?.agents_counted || []).forEach(add);
  Object.keys(usage?.per_agent_totals || {}).forEach(add);
  Object.keys(usage?.per_day?.messages_searchtranscripts || {}).forEach(add);
  return names;
}

export function col(row, names) {
  if (!row || typeof row !== "object") return undefined;
  const keys = Object.keys(row);
  for (const name of names) {
    const hit = keys.find((key) => key.trim().toLowerCase() === name.toLowerCase());
    if (hit != null && row[hit] !== "") return row[hit];
  }
  return undefined;
}

export function asRows(data) {
  if (Array.isArray(data)) return data.every((row) => row && typeof row === "object") ? data : null;
  if (data && typeof data === "object") {
    if (Array.isArray(data.rows)) return data.rows;
    if (Array.isArray(data.data)) return data.data;
    const values = Object.values(data);
    if (values.length && values.every((value) => value == null || typeof value !== "object")) return [data];
  }
  return null;
}

export function parseCSV(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const source = String(text).replace(/^\uFEFF/, "");
  for (let i = 0; i < source.length; i++) {
    const char = source[i];
    if (quoted) {
      if (char === '"') {
        if (source[i + 1] === '"') {
          cell += '"';
          i += 1;
        } else quoted = false;
      } else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (char !== "\r") cell += char;
  }
  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }
  const kept = rows.filter((cells) => cells.some((value) => String(value).trim() !== ""));
  if (kept.length < 2) return [];
  const headers = kept[0].map((header) => header.trim());
  return kept.slice(1).map((cells) => {
    const record = {};
    headers.forEach((header, index) => {
      if (header) record[header] = String(cells[index] ?? "").trim();
    });
    return record;
  });
}

export function section({ id, nav, kicker, title, lede }) {
  const node = el("section", { id, class: "block" });
  node.append(el("p", { class: "kicker" }, [kicker]));
  node.append(el("h2", {}, [title]));
  if (lede) node.append(el("p", { class: "lede" }, [lede]));
  const body = el("div", { class: "stack" });
  node.append(body);
  return { id, nav, el: node, body };
}

export function dataTable(headers, rows, caption) {
  const wrap = el("div", { class: "table-wrap" });
  const table = el("table", { class: "data" });
  if (caption) table.append(el("caption", {}, [caption]));
  const thead = el("thead");
  thead.append(el("tr", {}, headers.map((header) => el("th", { scope: "col" }, [header]))));
  const tbody = el("tbody");
  for (const row of rows) {
    tbody.append(el("tr", {}, row.map((cell, index) => el(index === 0 ? "th" : "td", index === 0 ? { scope: "row" } : {}, [cell]))));
  }
  table.append(thead, tbody);
  wrap.append(table);
  return wrap;
}

let tipNode;
function ensureTip() {
  if (!tipNode) {
    tipNode = el("div", { class: "tip", hidden: true, role: "tooltip" });
    document.body.append(tipNode);
  }
  return tipNode;
}

export function showTip(x, y, build) {
  const tip = ensureTip();
  tip.replaceChildren();
  build(tip);
  tip.hidden = false;
  tip.style.left = "0px";
  tip.style.top = "0px";
  const rect = tip.getBoundingClientRect();
  tip.style.left = `${Math.max(8, Math.min(x + 14, window.innerWidth - rect.width - 8))}px`;
  tip.style.top = `${Math.max(8, Math.min(y + 14, window.innerHeight - rect.height - 8))}px`;
}

export function hideTip() {
  if (tipNode) tipNode.hidden = true;
}

export function watchWidth(node, draw) {
  let last = -1;
  const run = () => {
    const width = node.clientWidth;
    if (width < 20 || Math.abs(width - last) < 2) return;
    last = width;
    draw(width);
  };
  run();
  requestAnimationFrame(run);
  const observer = new ResizeObserver(run);
  observer.observe(node);
  return observer;
}

export function mountStackedBar(host, spec) {
  host.replaceChildren();
  const labels = spec.labels || [];
  const series = (spec.series || []).filter((item) => item.values.some((value) => value > 0));
  if (!labels.length || !series.length) {
    host.append(el("p", { class: "empty" }, [spec.empty || "Nothing to plot."]));
    return;
  }
  const enabled = new Set(series.map((item) => item.name));
  let normalize = false;
  const bar = el("div", { class: "controls" });
  if (spec.allowNormalize) {
    const seg = el("div", { class: "seg", role: "group", "aria-label": "Scale" });
    for (const [id, label] of [["volume", "Volume"], ["mix", "Share"]]) {
      const button = el("button", { type: "button", "aria-pressed": id === "volume" ? "true" : "false" }, [label]);
      button.addEventListener("click", () => {
        normalize = id === "mix";
        for (const peer of seg.querySelectorAll("button")) peer.setAttribute("aria-pressed", String(peer === button));
        draw(plot.clientWidth);
      });
      seg.append(button);
    }
    bar.append(seg);
  }
  const legend = el("div", { class: "legend" });
  for (const item of series) {
    const button = el("button", { type: "button", "aria-pressed": "true" }, [
      el("i", { class: "swatch", style: `background:${item.color}` }),
      item.name,
    ]);
    button.addEventListener("click", () => {
      if (enabled.has(item.name)) enabled.delete(item.name);
      else enabled.add(item.name);
      button.setAttribute("aria-pressed", String(enabled.has(item.name)));
      draw(plot.clientWidth);
    });
    legend.append(button);
  }
  const plot = el("div", { class: "plot" });
  host.append(bar, legend, plot);

  function draw(width) {
    plot.replaceChildren();
    const active = series.filter((item) => enabled.has(item.name));
    if (!active.length) {
      plot.append(el("p", { class: "empty" }, ["Select a series in the legend."]));
      return;
    }
    const height = spec.height || 300;
    const margin = { top: 12, right: 8, bottom: labels.length > 8 ? 58 : 36, left: 44 };
    const totals = labels.map((_, index) => active.reduce((sum, item) => sum + (item.values[index] || 0), 0));
    const stacked = active.map((item) => ({
      ...item,
      values: item.values.map((value, index) => {
        if (!normalize) return value;
        return totals[index] ? (value / totals[index]) * 100 : 0;
      }),
    }));
    const raw = Math.max(...totals, 0);
    const yMax = normalize ? 100 : raw * 1.08 || 1;
    const svg = d3.select(plot).append("svg").attr("role", "img").attr("aria-label", spec.aria || spec.yLabel || "Stacked bar chart").attr("width", width).attr("height", height);
    const innerW = width - margin.left - margin.right;
    const innerH = height - margin.top - margin.bottom;
    const x = d3.scaleBand().domain(labels).range([margin.left, margin.left + innerW]).padding(0.28);
    const y = d3.scaleLinear().domain([0, yMax]).nice().range([margin.top + innerH, margin.top]);
    if (!normalize && raw > 0 && y.domain()[1] > raw * 1.35) y.domain([0, raw]);
    svg.append("g").attr("class", "grid").attr("transform", `translate(${margin.left},0)`).call(d3.axisLeft(y).ticks(4).tickSize(-innerW).tickFormat(""));
    const layers = [];
    for (let index = 0; index < labels.length; index++) {
      let cursor = 0;
      layers.push(stacked.map((item) => {
        const y0 = cursor;
        cursor += item.values[index] || 0;
        return { name: item.name, color: item.color, y0, y1: cursor };
      }));
    }
    const layerG = svg.append("g");
    labels.forEach((label, index) => {
      for (const part of layers[index]) {
        layerG.append("rect")
          .attr("x", x(label))
          .attr("y", y(part.y1))
          .attr("width", x.bandwidth())
          .attr("height", Math.max(0, y(part.y0) - y(part.y1)))
          .attr("fill", part.color);
      }
    });
    const step = labels.length > 18 ? Math.ceil(labels.length / 12) : 1;
    const ticks = labels.filter((_, index) => index % step === 0);
    svg.append("g").attr("class", "axis").attr("transform", `translate(0,${margin.top + innerH})`).call(d3.axisBottom(x).tickValues(ticks).tickFormat((label) => spec.formatLabel ? spec.formatLabel(label) : label).tickSizeOuter(0))
      .selectAll("text").attr("transform", labels.length > 8 ? "rotate(-40)" : null).style("text-anchor", labels.length > 8 ? "end" : "middle");
    svg.append("g").attr("class", "axis").attr("transform", `translate(${margin.left},0)`).call(d3.axisLeft(y).ticks(4).tickFormat((value) => normalize ? `${value}%` : d3.format("~s")(value)));
    svg.append("g").selectAll("rect.hit").data(labels).join("rect")
      .attr("fill", "transparent")
      .attr("x", (label) => x(label))
      .attr("y", margin.top)
      .attr("width", x.bandwidth())
      .attr("height", innerH)
      .on("mousemove", (event, label) => {
        const index = labels.indexOf(label);
        showTip(event.clientX, event.clientY, (tip) => {
          tip.append(el("strong", {}, [spec.formatLabel ? spec.formatLabel(label) : label]));
          for (const item of series) {
            const value = item.values[index] || 0;
            if (!value && !enabled.has(item.name)) continue;
            const line = el("p", {}, []);
            line.append(el("i", { class: "swatch", style: `background:${item.color}` }), ` ${item.name}  ${fmt(value)}`);
            tip.append(line);
          }
          tip.append(el("p", { class: "muted" }, [`Total ${fmt(totals[index])}`]));
        });
      })
      .on("mouseleave", hideTip);
  }
  watchWidth(plot, draw);
}

export function heatColor(t) {
  const from = [26, 30, 24];
  const to = [242, 197, 123];
  if (t <= 0) return "rgb(26,30,24)";
  const u = Math.sqrt(t);
  return `rgb(${from.map((channel, index) => Math.round(channel + (to[index] - channel) * u)).join(",")})`;
}

export function mountHeat(host, spec) {
  host.replaceChildren();
  const rows = spec.rows || [];
  const cols = spec.cols || [];
  const values = spec.values || [];
  if (!rows.length || !cols.length) {
    host.append(el("p", { class: "empty" }, ["No grid in this file."]));
    return;
  }
  const flat = values.flat().filter((value) => typeof value === "number");
  const max = Math.max(...flat, 0);
  const cell = spec.cell || 22;
  const labelW = spec.labelW || 44;
  const labelH = 18;
  const totalW = 36;
  const width = labelW + cols.length * cell + (spec.rowTotals ? totalW : 0) + 8;
  const height = labelH + rows.length * cell + 28;
  const svg = d3.select(host).append("svg").attr("class", "heat").attr("role", "img").attr("aria-label", spec.aria || "Heatmap").attr("width", width).attr("height", height);
  cols.forEach((colLabel, index) => {
    if (spec.colTick && !spec.colTick(colLabel, index)) return;
    svg.append("text").attr("class", "label").attr("x", labelW + index * cell + cell / 2).attr("y", 12).attr("text-anchor", "middle").text(colLabel);
  });
  rows.forEach((rowLabel, row) => {
    svg.append("text").attr("class", "label").attr("x", labelW - 6).attr("y", labelH + row * cell + cell * 0.68).attr("text-anchor", "end").text(rowLabel);
    let total = 0;
    cols.forEach((_, column) => {
      const value = values[row]?.[column] || 0;
      total += value;
      svg.append("rect")
        .attr("x", labelW + column * cell)
        .attr("y", labelH + row * cell)
        .attr("width", cell - 2)
        .attr("height", cell - 2)
        .attr("rx", 3)
        .attr("fill", heatColor(max ? value / max : 0))
        .append("title").text(`${rowLabel} ${cols[column]}: ${value}`);
      svg.append("rect")
        .attr("x", labelW + column * cell)
        .attr("y", labelH + row * cell)
        .attr("width", cell - 2)
        .attr("height", cell - 2)
        .attr("fill", "transparent")
        .on("mousemove", (event) => {
          showTip(event.clientX, event.clientY, (tip) => {
            tip.append(el("strong", {}, [`${rowLabel} · ${cols[column]}`]));
            tip.append(el("p", {}, [spec.format ? spec.format(value, rowLabel, cols[column]) : fmt(value)]));
          });
        })
        .on("mouseleave", hideTip);
    });
    if (spec.rowTotals) {
      svg.append("text").attr("class", "label").attr("x", labelW + cols.length * cell + 4).attr("y", labelH + row * cell + cell * 0.68).text(fmt(total));
    }
  });
  if (max > 0) {
    const legend = svg.append("g").attr("transform", `translate(${labelW}, ${height - 12})`);
    for (let index = 0; index < 8; index++) {
      legend.append("rect").attr("x", index * 14).attr("y", -8).attr("width", 14).attr("height", 8).attr("fill", heatColor(index / 7));
    }
    legend.append("text").attr("class", "label").attr("x", 120).attr("y", 0).text(`0 to ${fmt(max)}`);
  }
}

export function mountShareList(host, items) {
  host.replaceChildren();
  if (!items.length) {
    host.append(el("p", { class: "empty" }, ["No shares in this file."]));
    return;
  }
  const max = Math.max(...items.map((item) => item.value), 1);
  let capped = false;
  for (const item of items) {
    const width = Math.max(item.value > 0 ? 2 : 0, (item.value / max) * 100);
    const row = el("div", { class: "share" });
    row.append(el("span", {}, [item.label]));
    const track = el("div", { class: "track" });
    track.append(el("span", { class: item.capped ? "fill hatch" : "fill", style: `width:${width}%;background:${item.color}` }));
    row.append(track, el("b", { class: "num" }, [item.text]));
    host.append(row);
    if (item.capped) capped = true;
  }
  if (capped) host.append(el("p", { class: "note" }, ["A value reported as “<1%” is drawn at that ceiling. The file does not give an exact share."]));
}

export function pivotRows(rows, pick) {
  const labels = [];
  const names = [];
  const grid = new Map();
  let skipped = 0;
  for (const row of rows) {
    const x = pick.x(row);
    const series = pick.series(row);
    const value = pick.value(row);
    if (x == null || series == null || value == null) {
      skipped += 1;
      continue;
    }
    if (!labels.includes(x)) labels.push(x);
    if (!names.includes(series)) names.push(series);
    if (!grid.has(series)) grid.set(series, new Map());
    const bucket = grid.get(series);
    bucket.set(x, (bucket.get(x) || 0) + value);
  }
  return {
    skipped,
    labels,
    series: names.map((name, index) => ({
      name,
      color: pick.color ? pick.color(name, index) : colorFor(name, index),
      values: labels.map((label) => grid.get(name).get(label) || 0),
    })),
  };
}
