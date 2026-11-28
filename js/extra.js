import {
  asRows, col, colorFor, dataTable, el, fmt, mountShareList, mountStackedBar,
  num, pivotRows, section, shareValue,
} from "./ui.js";

const DATE = ["date", "day", "dt"];
const WEEK = ["week", "week_start", "period"];
const AGENT = ["agent", "bot", "name"];
const COUNT = ["messages", "count", "message_count", "messages_searchtranscripts", "n", "hits", "value", "runs", "mentions", "primary_count"];
const MESSAGE_METRICS = ["finn_messages", "bot_messages_to_finn", "bot_to_bot_in", "bot_to_bot_out", "routine_runs", "background_completions", "delegations_started", "system_prompts"];

function rowsOf(file) {
  return asRows(file.data) || [];
}

function textOf(value) {
  if (value == null) return "";
  return String(value);
}

function tableFromRows(rows) {
  if (!rows.length) return null;
  const headers = Object.keys(rows[0]);
  return dataTable(headers, rows.map((row) => headers.map((header) => textOf(row[header]))));
}

function generic(file, note) {
  const view = section({
    id: fileId(file.name),
    nav: titleFromName(file.name),
    kicker: "Data file",
    title: titleFromName(file.name),
    lede: `Read from data/${file.name}.`,
  });
  const panel = el("div", { class: "panel" });
  if (note) panel.append(el("p", { class: "note" }, [note]));
  const rows = rowsOf(file);
  if (rows.length) panel.append(tableFromRows(rows));
  else if (file.kind === "json") panel.append(jsonTree(file.data));
  else panel.append(el("p", { class: "empty" }, ["This file has no rows."]));
  view.body.append(panel);
  return view;
}

function fileId(name) {
  return "file-" + name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function titleFromName(name) {
  const base = name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
  return base.charAt(0).toUpperCase() + base.slice(1);
}

function jsonTree(value, depth = 0) {
  if (value == null || ["string", "number", "boolean"].includes(typeof value)) {
    return el("p", {}, [textOf(value)]);
  }
  if (Array.isArray(value)) {
    if (!value.length) return el("p", { class: "empty" }, ["Empty list."]);
    if (value.every((item) => item && typeof item === "object" && !Array.isArray(item))) {
      return tableFromRows(value.slice(0, 500));
    }
    const list = el("ul");
    for (const item of value.slice(0, 200)) list.append(el("li", {}, [jsonTree(item, depth + 1)]));
    return list;
  }
  const list = el("dl");
  for (const [key, item] of Object.entries(value).slice(0, 80)) {
    list.append(el("dt", {}, [key]));
    const dd = el("dd");
    dd.append(depth > 3 ? el("span", {}, [typeof item === "object" ? "…" : textOf(item)]) : jsonTree(item, depth + 1));
    list.append(dd);
  }
  return list;
}

function renderMessages(file) {
  const weekly = /week/i.test(file.name);
  const rows = rowsOf(file);
  if (rows[0] && MESSAGE_METRICS.some((metric) => col(rows[0], [metric]) != null)) {
    return renderMessageMetrics(file, rows, weekly);
  }
  const pivot = pivotRows(rows, {
    x: (row) => textOf(col(row, weekly ? WEEK.concat(DATE) : DATE.concat(WEEK)) || ""),
    series: (row) => textOf(col(row, AGENT) || ""),
    value: (row) => num(col(row, COUNT)),
  });
  pivot.labels = pivot.labels.filter(Boolean);
  pivot.series = pivot.series.filter((item) => item.name);
  if (!pivot.labels.length || !pivot.series.length) return generic(file, "Expected columns for period, agent, and a count. Showing the file as stored.");
  const view = section({
    id: fileId(file.name),
    nav: weekly ? "Weekly messages" : "Daily file",
    kicker: "Ongoing series",
    title: weekly ? "Messages by week" : "Messages by day",
    lede: `Per-agent message counts from data/${file.name}. This is separate from the transcript extract above.`,
  });
  const panel = el("div", { class: "panel" });
  const chart = el("div");
  panel.append(chart);
  if (pivot.skipped) panel.append(el("p", { class: "note" }, [`${fmt(pivot.skipped)} rows were skipped because a period, agent, or count was missing.`]));
  view.body.append(panel);
  mountStackedBar(chart, {
    labels: pivot.labels,
    series: pivot.series,
    allowNormalize: true,
    aria: weekly ? "Weekly messages stacked by agent" : "Daily messages stacked by agent",
    formatLabel: (label) => label,
  });
  return view;
}

function renderTopicTrends(file) {
  const rows = rowsOf(file);
  const pivot = pivotRows(rows, {
    x: (row) => textOf(col(row, WEEK.concat(DATE)) || ""),
    series: (row) => textOf(col(row, ["topic", "label"]) || ""),
    value: (row) => num(col(row, ["mentions", "count", "hits", "n", "value"])),
  });
  pivot.labels = pivot.labels.filter(Boolean);
  pivot.series = pivot.series.filter((item) => item.name);
  if (!pivot.labels.length || !pivot.series.length) return generic(file, "Expected week, topic, and count columns. Showing the file as stored.");
  let series = pivot.series;
  let note = "";
  if (series.length > 8) {
    const ranked = [...series].sort((a, b) => sum(b.values) - sum(a.values));
    const top = ranked.slice(0, 8);
    const rest = ranked.slice(8);
    const other = {
      name: "All other labels",
      color: "#6f6a62",
      values: pivot.labels.map((_, index) => rest.reduce((total, item) => total + (item.values[index] || 0), 0)),
    };
    series = other.values.some((value) => value > 0) ? top.concat(other) : top;
    note = `The chart shows the 8 labels with the most hits in this file. “All other labels” is their remaining sum (${fmt(rest.length)} labels).`;
  }
  const view = section({
    id: fileId(file.name),
    nav: "Topic trends",
    kicker: "Ongoing series",
    title: "Topic trends",
    lede: `Weekly keyword hits from data/${file.name}.`,
  });
  const panel = el("div", { class: "panel" });
  const chart = el("div");
  panel.append(chart);
  if (note) panel.append(el("p", { class: "note" }, [note]));
  view.body.append(panel);
  mountStackedBar(chart, { labels: pivot.labels, series, aria: "Topic counts by week" });
  return view;
}

function renderRequestTypes(file) {
  const rows = rowsOf(file);
  const pivot = pivotRows(rows, {
    x: (row) => textOf(col(row, AGENT) || ""),
    series: (row) => textOf(col(row, ["request_type", "type", "turn_type", "kind"]) || ""),
    value: (row) => num(col(row, ["primary_count", "count", "n", "turns", "value"])),
    color: (name, index) => colorFor(name, index),
  });
  if (!pivot.labels.length || !pivot.series.length) return generic(file, "Expected agent, request type, and count columns. Showing the file as stored.");
  const view = section({
    id: fileId(file.name),
    nav: "Request types",
    kicker: "Ongoing series",
    title: "Request types",
    lede: `Counts by agent from data/${file.name}.`,
  });
  const panel = el("div", { class: "panel" });
  const chart = el("div");
  panel.append(chart);
  view.body.append(panel);
  mountStackedBar(chart, {
    labels: pivot.labels,
    series: pivot.series,
    allowNormalize: true,
    aria: "Request types stacked by agent",
  });
  return view;
}

function routineRecords(file) {
  const data = file.data;
  const rows = rowsOf(file);
  if (rows.length && col(rows[0], ["routine", "name"])) return rows;
  if (data && typeof data === "object" && !Array.isArray(data)) {
    const out = [];
    for (const [agent, value] of Object.entries(data)) {
      if (Array.isArray(value)) {
        for (const item of value) {
          if (item && typeof item === "object") out.push({ agent, ...item });
        }
      } else if (value && typeof value === "object") {
        for (const [routine, runs] of Object.entries(value)) out.push({ agent, routine, runs });
      }
    }
    if (out.length) return out;
  }
  return rows;
}

function renderRoutines(file) {
  const rows = routineRecords(file);
  const cleaned = rows.map((row) => ({
    agent: textOf(col(row, AGENT) || ""),
    routine: textOf(col(row, ["routine", "name"]) || ""),
    runs: num(col(row, ["runs", "count", "n", "routine_run_count"])),
    share: col(row, ["share", "percent", "pct"]),
  })).filter((row) => row.agent || row.routine);
  if (!cleaned.length) return generic(file);
  const view = section({
    id: fileId(file.name),
    nav: "Routines",
    kicker: "Ongoing series",
    title: "Routines",
    lede: `Routine counts from data/${file.name}. Shares are shown only when the file includes them.`,
  });
  const panel = el("div", { class: "panel" });
  const headers = ["Agent", "Routine", "Runs"];
  if (cleaned.some((row) => row.share != null)) headers.push("Share");
  panel.append(dataTable(headers, cleaned.map((row) => {
    const cells = [row.agent, row.routine, row.runs == null ? "" : fmt(row.runs)];
    if (headers.length === 4) cells.push(row.share == null ? "" : textOf(row.share));
    return cells;
  })));
  view.body.append(panel);
  return view;
}

function shareItems(file) {
  const rows = rowsOf(file);
  if (rows.length && (col(rows[0], ["share", "percent", "pct"]) != null || col(rows[0], ["name", "bot", "agent", "label"]) != null)) {
    return rows.map((row, index) => {
      const raw = col(row, ["share", "percent", "pct", "value"]);
      const parsed = shareValue(raw);
      if (!parsed) return null;
      const label = textOf(col(row, ["name", "bot", "agent", "label", "routine"]) || `Row ${index + 1}`);
      return { label, text: parsed.label, value: parsed.value, capped: parsed.capped, color: colorFor(label, index) };
    }).filter(Boolean);
  }
  if (file.data && typeof file.data === "object" && !Array.isArray(file.data)) {
    return Object.entries(file.data).map(([label, raw], index) => {
      if (raw && typeof raw === "object") return null;
      const parsed = shareValue(raw);
      if (!parsed) return null;
      return { label, text: parsed.label, value: parsed.value, capped: parsed.capped, color: colorFor(label, index) };
    }).filter(Boolean);
  }
  return [];
}

function renderShares(file) {
  const rows = rowsOf(file);
  if (rows.length > 12 && col(rows[0], ["activity"]) != null && col(rows[0], ["period", "snapshot"]) != null) {
    const view = section({
      id: fileId(file.name),
      nav: "Usage shares",
      kicker: "Ongoing series",
      title: "Usage shares",
      lede: `Each row is a reported share from data/${file.name}. “<1%” is stored as written.`,
    });
    view.body.append(el("div", { class: "panel" }, [tableFromRows(rows)]));
    return view;
  }
  const items = shareItems(file);
  if (!items.length) return generic(file, "Expected a name and a share. Showing the file as stored.");
  const view = section({
    id: fileId(file.name),
    nav: "Usage shares",
    kicker: "Ongoing series",
    title: "Usage shares",
    lede: `Shares as stored in data/${file.name}.`,
  });
  const panel = el("div", { class: "panel" });
  mountShareList(panel, items);
  view.body.append(panel);
  return view;
}

const OUTCOME_FIELDS = [
  ["corrections", ["corrections", "correction"], "count"],
  ["that's wrong", ["thats_wrong"], "count"],
  ["re-asks", ["reasks", "re_asks", "re-asks", "reask"], "count"],
  ["abandoned asks", ["abandoned", "abandoned_asks"], "count"],
  ["status checks", ["status_checks"], "count"],
  ["tasks reopened", ["tasks_reopened"], "count"],
  ["minutes to done", ["median_minutes_task_to_done"], "minutes"],
  ["minutes to result", ["median_minutes_to_result", "median_minutes_delegation_to_result", "minutes_to_result", "median_minutes", "time_to_result"], "minutes"],
];

function renderOutcomes(file) {
  const rows = rowsOf(file);
  if (!rows.length) return generic(file);
  const wide = OUTCOME_FIELDS.filter(([, names]) => rows.some((row) => col(row, names) != null));
  const view = section({
    id: fileId(file.name),
    nav: "Outcomes",
    kicker: "Outcomes",
    title: "Corrections, re-asks, and time to result",
    lede: `Outcome signals from data/${file.name}. Counts and minutes are not drawn on the same axis.`,
  });
  const panel = el("div", { class: "panel" });
  if (wide.length && rows.some((row) => col(row, AGENT) != null)) {
    const agents = [];
    for (const row of rows) {
      const agent = textOf(col(row, AGENT) || "");
      if (agent && !agents.includes(agent)) agents.push(agent);
    }
    const counts = wide.filter((field) => field[2] === "count");
    const times = wide.filter((field) => field[2] === "minutes");
    if (counts.length) {
      panel.append(el("h3", {}, ["Counts"]));
      const chart = el("div");
      panel.append(chart);
      mountStackedBar(chart, {
        labels: agents,
        series: counts.map(([label, names], index) => ({
          name: label,
          color: colorFor(label, index),
          values: agents.map((agent) => {
            const row = rows.find((item) => textOf(col(item, AGENT) || "") === agent);
            return num(col(row, names)) || 0;
          }),
        })),
        aria: "Outcome counts by agent",
      });
    }
    if (times.length) {
      panel.append(el("h3", {}, ["Minutes to result"]));
      panel.append(dataTable(
        ["Agent", ...times.map(([label]) => label)],
        agents.map((agent) => {
          const row = rows.find((item) => textOf(col(item, AGENT) || "") === agent);
          return [agent, ...times.map(([, names]) => {
            const value = col(row, names);
            const parsed = num(value);
            return parsed == null ? textOf(value) : fmt(parsed);
          })];
        }),
      ));
    }
  } else if (rows.some((row) => col(row, ["signal", "metric"]) != null)) {
    const pivot = pivotRows(rows, {
      x: (row) => textOf(col(row, AGENT) || col(row, ["signal", "metric"]) || ""),
      series: (row) => textOf(col(row, ["signal", "metric"]) || ""),
      value: (row) => num(col(row, ["count", "value", "n"])),
    });
    const chart = el("div");
    panel.append(chart);
    if (pivot.labels.length && pivot.series.length) {
      mountStackedBar(chart, { labels: pivot.labels, series: pivot.series, aria: "Outcome signals" });
    } else panel.append(tableFromRows(rows));
  } else panel.append(tableFromRows(rows));
  view.body.append(panel);
  return view;
}

function renderProjects(file) {
  const rows = rowsOf(file);
  const view = section({
    id: fileId(file.name),
    nav: "Projects",
    kicker: "Outcomes",
    title: "Projects started and shipped",
    lede: `From data/${file.name}.`,
  });
  const panel = el("div", { class: "panel" });
  const hasCounts = rows.some((row) => col(row, ["started", "projects_started", "n_started"]) != null || col(row, ["shipped", "projects_shipped", "n_shipped"]) != null);
  if (hasCounts) {
    const labels = [];
    const started = [];
    const shipped = [];
    for (const row of rows) {
      const label = textOf(col(row, ["week", "period", "project", "name"]) || "Total");
      labels.push(label);
      started.push(num(col(row, ["started", "projects_started", "n_started"])) || 0);
      shipped.push(num(col(row, ["shipped", "projects_shipped", "n_shipped"])) || 0);
    }
    const chart = el("div");
    panel.append(chart);
    mountStackedBar(chart, {
      labels,
      series: [
        { name: "Started", color: "#7eb6d6", values: started },
        { name: "Shipped", color: "#e4a15a", values: shipped },
      ].filter((item) => item.values.some((value) => value > 0)),
      aria: "Projects started and shipped",
    });
    panel.append(el("p", { class: "note" }, ["Started and shipped are whatever those columns count in the file. They are not assumed to be a subset of each other."]));
  } else if (rows.some((row) => col(row, ["status", "outcome"]) != null)) {
    const counts = new Map();
    for (const row of rows) {
      const status = textOf(col(row, ["status", "outcome"]) || "unspecified");
      counts.set(status, (counts.get(status) || 0) + 1);
    }
    const labels = [...counts.keys()];
    const chart = el("div");
    panel.append(chart);
    mountStackedBar(chart, {
      labels,
      series: [{ name: "Projects", color: "#e4a15a", values: labels.map((label) => counts.get(label)) }],
      aria: "Projects by status",
    });
  } else if (rows.length) panel.append(tableFromRows(rows));
  else return generic(file);
  view.body.append(panel);
  return view;
}

function renderCloud(file) {
  const rows = rowsOf(file);
  const fields = [
    ["Runs", ["runs", "cloud_runs", "n"]],
    ["Launches ok", ["launches_ok"]],
    ["Launches failed", ["launches_failed"]],
    ["Follow-ups", ["follow_up_replies"]],
    ["Status checks", ["status_checks"]],
    ["Cancels", ["cancels"]],
    ["PRs opened", ["prs_opened", "opened", "prs"]],
    ["PRs merged", ["prs_merged", "merged"]],
    ["PRs closed", ["prs_closed", "closed"]],
  ].filter(([, names]) => rows.some((row) => col(row, names) != null));
  if (!rows.length || !fields.length) return generic(file, "Expected run or pull-request counts. Showing the file as stored.");
  const labels = rows.map((row, index) => textOf(col(row, ["week", "period", "date"]) || (rows.length === 1 ? "Total" : `Row ${index + 1}`)));
  const view = section({
    id: fileId(file.name),
    nav: "Cloud runs",
    kicker: "Outcomes",
    title: "Cloud agent runs and pull requests",
    lede: `From data/${file.name}.`,
  });
  const panel = el("div", { class: "panel" });
  const chart = el("div");
  panel.append(chart);
  mountStackedBar(chart, {
    labels,
    series: fields.map(([label, names], index) => ({
      name: label,
      color: colorFor(label, index),
      values: rows.map((row) => num(col(row, names)) || 0),
    })),
    aria: "Cloud agent runs and pull request outcomes",
  });
  view.body.append(panel);
  return view;
}

function renderMisroutes(file) {
  const rows = rowsOf(file).map((row) => ({
    from: textOf(col(row, ["from", "from_agent", "source"]) || ""),
    to: textOf(col(row, ["to", "to_agent", "target"]) || col(row, ["agent"]) || ""),
    count: num(col(row, ["count", "n", "weight"])),
  })).filter((row) => row.from && row.to && row.count != null);
  if (!rows.length) return generic(file, "Expected from, to, and count columns. Showing the file as stored.");
  rows.sort((a, b) => b.count - a.count);
  const view = section({
    id: fileId(file.name),
    nav: "Misroutes",
    kicker: "Outcomes",
    title: "Cross-bot misroutes",
    lede: `Pair counts from data/${file.name}.`,
  });
  const panel = el("div", { class: "panel" });
  const max = Math.max(...rows.map((row) => row.count), 1);
  for (const row of rows) {
    const line = el("div", { class: "share" });
    line.append(el("span", {}, [`${row.from} → ${row.to}`]));
    const track = el("div", { class: "track" });
    track.append(el("span", { class: "fill", style: `width:${(row.count / max) * 100}%;background:#d86b9a` }));
    line.append(track, el("b", { class: "num" }, [fmt(row.count)]));
    panel.append(line);
  }
  const all = rowsOf(file);
  if (all.length > rows.length) {
    const more = el("details");
    more.append(el("summary", {}, ["All misroute rows"]));
    more.append(tableFromRows(all));
    panel.append(more);
  }
  view.body.append(panel);
  return view;
}

function safeUrl(url) {
  const text = String(url || "").trim();
  if (/^(https?:|mailto:)/i.test(text)) return text;
  if (/^[a-z0-9./#?&=_%~+-]+$/i.test(text) && !text.includes("..")) return text;
  return null;
}

function fillInline(parent, text) {
  const re = /\*\*([^*]+)\*\*|\*([^*]+)\*|`([^`]+)`|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let match;
  while ((match = re.exec(text))) {
    if (match.index > last) parent.append(document.createTextNode(text.slice(last, match.index)));
    if (match[1] != null) parent.append(el("strong", {}, [match[1]]));
    else if (match[2] != null) parent.append(el("em", {}, [match[2]]));
    else if (match[3] != null) parent.append(el("code", {}, [match[3]]));
    else if (match[4] != null) {
      const href = safeUrl(match[5]);
      const link = el("a", href ? { href } : {}, [match[4]]);
      if (href && /^https?:/i.test(href)) {
        link.setAttribute("target", "_blank");
        link.setAttribute("rel", "noopener noreferrer");
      }
      parent.append(link);
    }
    last = match.index + match[0].length;
  }
  if (last < text.length) parent.append(document.createTextNode(text.slice(last)));
}

function renderMarkdown(host, markdown, skipTitle) {
  const lines = String(markdown).replace(/\r\n/g, "\n").split("\n");
  let i = 0;
  let emitted = false;
  let skippedTitle = false;
  const prose = el("div", { class: "prose" });
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) {
      i += 1;
      continue;
    }
    if (line.startsWith("```")) {
      const buf = [];
      i += 1;
      while (i < lines.length && !lines[i].startsWith("```")) {
        buf.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      prose.append(el("pre", {}, [el("code", {}, [buf.join("\n")])]));
      emitted = true;
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      if (skipTitle && !skippedTitle && heading[1].length === 1) {
        skippedTitle = true;
        i += 1;
        continue;
      }
      const tag = `h${Math.min(4, heading[1].length + 1)}`;
      const node = el(tag);
      fillInline(node, heading[2]);
      prose.append(node);
      emitted = true;
      i += 1;
      continue;
    }
    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      prose.append(el("hr"));
      i += 1;
      continue;
    }
    if (line.includes("|") && i + 1 < lines.length && /^\s*\|?\s*:?-{3,}/.test(lines[i + 1])) {
      const split = (value) => value.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
      const headers = split(line);
      i += 2;
      const body = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
        body.push(split(lines[i]));
        i += 1;
      }
      const table = el("table", { class: "data" });
      table.append(el("thead", {}, [el("tr", {}, headers.map((header) => {
        const cell = el("th", { scope: "col" });
        fillInline(cell, header);
        return cell;
      }))]));
      const tbody = el("tbody");
      for (const cells of body) {
        tbody.append(el("tr", {}, cells.map((cell) => {
          const td = el("td");
          fillInline(td, cell);
          return td;
        })));
      }
      table.append(tbody);
      prose.append(el("div", { class: "table-wrap" }, [table]));
      emitted = true;
      continue;
    }
    if (/^>\s?/.test(line)) {
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i])) {
        buf.push(lines[i].replace(/^>\s?/, ""));
        i += 1;
      }
      const quote = el("blockquote");
      fillInline(quote, buf.join(" "));
      prose.append(quote);
      emitted = true;
      continue;
    }
    if (/^\s*[-*]\s+/.test(line)) {
      const list = el("ul");
      while (i < lines.length && /^\s*[-*]\s+/.test(lines[i])) {
        const item = el("li");
        fillInline(item, lines[i].replace(/^\s*[-*]\s+/, ""));
        list.append(item);
        i += 1;
      }
      prose.append(list);
      emitted = true;
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      const list = el("ol");
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        const item = el("li");
        fillInline(item, lines[i].replace(/^\s*\d+\.\s+/, ""));
        list.append(item);
        i += 1;
      }
      prose.append(list);
      emitted = true;
      continue;
    }
    const buf = [line.trim()];
    i += 1;
    while (i < lines.length && lines[i].trim() && !/^(#{1,3}\s|```|>\s?|\s*[-*]\s+|\s*\d+\.\s+)/.test(lines[i]) && !/^\s*([-*_])\1{2,}\s*$/.test(lines[i])) {
      buf.push(lines[i].trim());
      i += 1;
    }
    const paragraph = el("p");
    fillInline(paragraph, buf.join(" "));
    prose.append(paragraph);
    emitted = true;
  }
  if (!emitted) return false;
  host.append(prose);
  return true;
}

function renderInsights(file) {
  const text = String(file.text || "").trim();
  if (!text) return null;
  const titleMatch = /^#\s+(.+)$/m.exec(text);
  const insights = /insights\.md$/i.test(file.name);
  const title = titleMatch ? titleMatch[1].replace(/[*_`]/g, "").trim() : (insights ? "Insights" : titleFromName(file.name));
  const view = section({
    id: insights ? "insights" : fileId(file.name),
    nav: insights ? "Insights" : (/readme\.md$/i.test(file.name) ? "Schema" : title),
    kicker: "Notes",
    title,
    lede: `From data/${file.name}.`,
  });
  const panel = el("div", { class: "panel" });
  if (!renderMarkdown(panel, text, Boolean(titleMatch))) return null;
  view.body.append(panel);
  return view;
}

function sum(values) {
  return values.reduce((total, value) => total + value, 0);
}

function renderMessageMetrics(file, rows, weekly) {
  const periodNames = weekly ? ["iso_week", "week", "week_start", "date"] : ["date", "day", "iso_week", "week"];
  const labels = [];
  const sums = Object.fromEntries(MESSAGE_METRICS.map((metric) => [metric, new Map()]));
  for (const row of rows) {
    const label = textOf(col(row, periodNames) || "");
    if (!label) continue;
    if (!labels.includes(label)) labels.push(label);
    for (const metric of MESSAGE_METRICS) {
      const value = num(col(row, [metric]));
      if (value == null) continue;
      sums[metric].set(label, (sums[metric].get(label) || 0) + value);
    }
  }
  const series = MESSAGE_METRICS.filter((metric) => [...sums[metric].values()].some((value) => value > 0)).map((metric, index) => ({
    name: metric.replaceAll("_", " "),
    color: colorFor(metric, index),
    values: labels.map((label) => sums[metric].get(label) || 0),
  }));
  if (!labels.length || !series.length) return generic(file, "Expected a period and message counts. Showing the file as stored.");
  const view = section({
    id: fileId(file.name),
    nav: weekly ? "Weekly messages" : "Daily messages",
    kicker: "Ongoing series",
    title: weekly ? "Messages by week" : "Messages by day",
    lede: `Counts from data/${file.name}, summed across agents. This is separate from the transcript-search chart above.`,
  });
  const panel = el("div", { class: "panel" });
  const chart = el("div");
  panel.append(chart);
  view.body.append(panel);
  mountStackedBar(chart, {
    labels,
    series,
    allowNormalize: true,
    aria: weekly ? "Weekly message kinds" : "Daily message kinds",
  });
  return view;
}

function renderImportance(file) {
  const agents = file.data?.agents;
  if (!agents || typeof agents !== "object") return generic(file);
  const rows = Object.entries(agents)
    .map(([agent, value]) => ({ agent, ...value }))
    .filter((row) => num(row.score) != null)
    .sort((a, b) => b.score - a.score);
  if (!rows.length) return null;
  const view = section({
    id: "importance",
    nav: "Importance",
    kicker: "Scores",
    title: "Importance",
    lede: "Scores from data/importance.json. 4chan is not scored.",
  });
  const panel = el("div", { class: "panel" });
  const chart = el("div");
  panel.append(chart);
  if (file.data.formula) panel.append(el("p", { class: "note" }, [file.data.formula]));
  panel.append(dataTable(
    ["Agent", "Score", "Active days", "Direct asks", "Outputs acted on"],
    rows.map((row) => [row.agent, String(row.score), fmt(num(row.active_days) ?? 0), fmt(num(row.finn_direct_asks) ?? 0), fmt(num(row.outputs_acted_on) ?? 0)]),
  ));
  view.body.append(panel);
  mountStackedBar(chart, {
    labels: rows.map((row) => row.agent),
    series: [{ name: "Score", color: "#e4a15a", values: rows.map((row) => row.score) }],
    aria: "Importance score by agent",
    height: 280,
  });
  return view;
}

export function renderBudget(files) {
  const budgetFile = files.find((file) => /budget\.csv$/i.test(file.name));
  const actualFile = files.find((file) => /actuals\.csv$/i.test(file.name));
  if (!budgetFile || !actualFile) return null;
  const budgets = rowsOf(budgetFile).map((row) => ({
    agent: textOf(col(row, AGENT) || ""),
    budget: num(col(row, ["budget_share_pct", "budget"])),
    note: textOf(col(row, ["note"]) || ""),
  })).filter((row) => row.agent && row.budget != null);
  const actuals = rowsOf(actualFile).map((row) => ({
    week: textOf(col(row, ["iso_week", "week"]) || ""),
    agent: textOf(col(row, AGENT) || ""),
    actual: num(col(row, ["actual_share_pct", "actual"])),
    reported: textOf(col(row, ["reported"]) || ""),
    source: textOf(col(row, ["source"]) || ""),
  })).filter((row) => row.week && row.agent && row.actual != null);
  if (!budgets.length || !actuals.length) return null;
  const subscription = actuals.filter((row) => row.source.startsWith("CheckSubscription"));
  const weeks = [...new Set(subscription.map((row) => row.week))].sort();
  const latest = weeks[weeks.length - 1] || [...new Set(actuals.map((row) => row.week))].sort().pop();
  const latestRows = (subscription.length ? subscription : actuals).filter((row) => row.week === latest);
  const actualByAgent = new Map(latestRows.map((row) => [row.agent, row]));
  const items = budgets.map((row) => ({ ...row, actual: actualByAgent.get(row.agent)?.actual ?? null }));
  for (const row of latestRows) {
    if (!items.some((item) => item.agent === row.agent)) items.push({ agent: row.agent, budget: null, actual: row.actual, note: "" });
  }
  const view = section({
    id: "budget",
    nav: "Budget",
    kicker: "Plan",
    title: "Budget vs actual",
    lede: `Latest week in the file is ${latest}. Actual is the subscription share when that source is present. A bar turns red when actual is over 120% of budget.`,
  });
  const panel = el("div", { class: "panel" });
  panel.append(drawBudgetBars(items));
  const source = latestRows.find((row) => row.source)?.source;
  if (source) panel.append(el("p", { class: "note" }, [source]));
  if (weeks.length > 1) {
    panel.append(el("h3", {}, ["Subscription share by week"]));
    const chart = el("div");
    panel.append(chart);
    const agents = [...new Set(subscription.map((row) => row.agent))];
    mountStackedBar(chart, {
      labels: weeks,
      series: agents.map((agent, index) => ({
        name: agent,
        color: colorFor(agent, index),
        values: weeks.map((week) => subscription.find((row) => row.week === week && row.agent === agent)?.actual || 0),
      })),
      aria: "Subscription usage share by week and agent",
    });
  }
  const svg = files.find((file) => file.name.endsWith(".svg"));
  if (svg) {
    panel.append(el("img", { src: `data/${svg.name}`, alt: "Budget versus actual chart shipped with the dataset" }));
  }
  const history = el("details");
  history.append(el("summary", {}, ["All actual rows"]));
  history.append(dataTable(
    ["Week", "Agent", "Actual %", "Reported", "Source"],
    actuals.map((row) => [row.week, row.agent, String(row.actual), row.reported, row.source]),
  ));
  panel.append(history);
  view.body.append(panel);
  return view;
}

function drawBudgetBars(items) {
  const host = el("div", { class: "hscroll" });
  const d3 = window.d3;
  const width = 640;
  const rowH = 34;
  const labelW = 132;
  const height = 28 + items.length * rowH;
  const max = Math.max(...items.flatMap((item) => [item.budget || 0, item.actual || 0]), 1);
  const scale = (value) => ((value || 0) / max) * (width - labelW - 64);
  const short = (name) => (name.length > 18 ? `${name.slice(0, 16)}…` : name);
  const svg = d3.select(host).append("svg").attr("role", "img").attr("aria-label", "Budget share versus actual share by agent").attr("width", width).attr("height", height).attr("viewBox", `0 0 ${width} ${height}`);
  svg.append("text").attr("x", labelW).attr("y", 14).attr("fill", "#a39c90").attr("font-size", 11).text("Budget");
  svg.append("text").attr("x", labelW + 64).attr("y", 14).attr("fill", "#a39c90").attr("font-size", 11).text("Actual");
  items.forEach((item, index) => {
    const y = 24 + index * rowH;
    const label = item.note ? `${short(item.agent)} (${item.note})` : short(item.agent);
    svg.append("text").attr("x", 0).attr("y", y + 14).attr("fill", "#f3efe6").attr("font-size", 12).text(label).append("title").text(item.agent);
    if (item.budget != null) {
      svg.append("rect").attr("x", labelW).attr("y", y).attr("width", Math.max(scale(item.budget), item.budget ? 2 : 0)).attr("height", 8).attr("rx", 2).attr("fill", "#e4a15a");
    }
    if (item.actual != null) {
      const over = item.budget != null && item.actual > item.budget * 1.2;
      svg.append("rect").attr("x", labelW).attr("y", y + 12).attr("width", Math.max(scale(item.actual), item.actual ? 2 : 0)).attr("height", 8).attr("rx", 2).attr("fill", over ? "#e07a6a" : "#7eb6d6");
    }
    svg.append("text").attr("x", width - 4).attr("y", y + 16).attr("text-anchor", "end").attr("fill", "#a39c90").attr("font-size", 11).text(item.actual == null ? "" : `${item.actual}/${item.budget ?? "—"}`);
  });
  return host;
}

const ROUTES = [
  [/^messages_(daily|weekly)\./i, renderMessages],
  [/^topic_trends\./i, renderTopicTrends],
  [/^request_types\./i, renderRequestTypes],
  [/^routines\./i, renderRoutines],
  [/^usage_shares\./i, renderShares],
  [/^outcomes\./i, renderOutcomes],
  [/^projects\./i, renderProjects],
  [/^cloud_runs\./i, renderCloud],
  [/^misroutes\./i, renderMisroutes],
  [/(^|\/)importance\.json$/i, renderImportance],
  [/(^|\/)insights\.md$/i, renderInsights],
  [/\.md$/i, renderInsights],
];

export function renderExtraFile(file) {
  if (!file || file.kind === "empty") return null;
  try {
    const route = ROUTES.find(([pattern]) => pattern.test(file.name));
    return (route ? route[1](file) : generic(file)) || null;
  } catch {
    return generic(file, "This file could not be charted, so it is shown as stored.");
  }
}

export const EXTRA_SLOTS = {
  afterHero: (name) => /(^|\/)insights\.md$/i.test(name),
  afterTime: (name) => /^(messages_|topic_trends\.)/i.test(name),
  afterAgents: (name) => /^(request_types\.|routines\.|importance\.json$)/i.test(name),
  afterPlan: (name) => /^(usage_shares\.|outcomes\.|projects\.|cloud_runs\.|misroutes\.)/i.test(name),
};
