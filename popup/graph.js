const Graph = (() => {
  const WIDTH = 600;
  const HEIGHT = 340;
  const COLORS = {
    center: "#1a73e8",
    tracker: "#b3261e",
    "third-party": "#c77700"
  };

  let svg;
  let linkGroup;
  let nodeGroup;
  let simulation;
  // Kept across updates so existing nodes keep their positions.
  const nodesById = new Map();
  let links = [];

  function radiusOf(node) {
    const total = node.requests + node.cookies + node.fingerprints;
    return node.center ? 13 : Math.min(20, 4.5 + 2.4 * Math.sqrt(total));
  }

  function titleOf(node) {
    const parts = [`${node.id} (${node.center ? "this site" : node.party})`];
    if (node.requests) parts.push(`${node.requests} requests`);
    if (node.cookies) parts.push(`${node.cookies} cookies`);
    if (node.fingerprints) parts.push(`${node.fingerprints} fingerprint calls`);
    return parts.join("\n");
  }

  function domainOf(url) {
    try {
      return new URL(url).hostname;
    } catch {
      return "";
    }
  }

  function isFirstParty(domain, pageDomain) {
    if (!pageDomain) return false;
    return domain === pageDomain || domain.endsWith(`.${pageDomain}`);
  }

  function upsert(byDomain, domain, party) {
    let node = byDomain.get(domain);
    if (!node) {
      node = { id: domain, party, requests: 0, cookies: 0, fingerprints: 0 };
      byDomain.set(domain, node);
    }
    if (party === "tracker") node.party = "tracker";
    return node;
  }

  // Events -> one node per external domain, plus counts on the center node.
  function aggregate(data) {
    const center = {
      id: data.pageDomain || "this tab",
      center: true,
      party: "first-party",
      requests: 0,
      cookies: 0,
      fingerprints: 0
    };
    const byDomain = new Map();

    for (const event of data.requests) {
      if (event.party === "first-party") center.requests++;
      else if (event.domain) upsert(byDomain, event.domain, event.party).requests++;
    }
    for (const event of data.cookies) {
      if (event.party === "first-party") center.cookies++;
      else if (event.domain) upsert(byDomain, event.domain, event.party).cookies++;
    }
    for (const event of data.fingerprints) {
      const domain = domainOf(event.scriptUrl);
      if (!domain || isFirstParty(domain, data.pageDomain)) center.fingerprints++;
      else upsert(byDomain, domain, "third-party").fingerprints++;
    }

    return [center, ...byDomain.values()];
  }

  function init() {
    svg = d3
      .select("#graph")
      .attr("viewBox", `0 0 ${WIDTH} ${HEIGHT}`)
      .attr("width", WIDTH)
      .attr("height", HEIGHT);
    linkGroup = svg.append("g").attr("class", "links");
    nodeGroup = svg.append("g").attr("class", "nodes");

    simulation = d3
      .forceSimulation([])
      .force("link", d3.forceLink([]).id((d) => d.id).distance(85).strength(0.25))
      .force("charge", d3.forceManyBody().strength(-160))
      .force("collide", d3.forceCollide((d) => radiusOf(d) + 9))
      .force("x", d3.forceX(WIDTH / 2).strength(0.05))
      .force("y", d3.forceY(HEIGHT / 2).strength(0.05))
      .on("tick", tick);
  }

  function tick() {
    linkGroup
      .selectAll("line")
      .attr("x1", (d) => d.source.x)
      .attr("y1", (d) => d.source.y)
      .attr("x2", (d) => d.target.x)
      .attr("y2", (d) => d.target.y);
    nodeGroup.selectAll("g.node").attr("transform", (d) => {
      const r = radiusOf(d);
      d.x = Math.max(r, Math.min(WIDTH - r, d.x));
      d.y = Math.max(r, Math.min(HEIGHT - r, d.y));
      return `translate(${d.x},${d.y})`;
    });
  }

  // Merge fresh counts into retained nodes; drop nodes no longer present.
  function syncNodes(fresh) {
    const seen = new Set();
    for (const node of fresh) {
      seen.add(node.id);
      const existing = nodesById.get(node.id);
      if (existing) Object.assign(existing, node);
      else nodesById.set(node.id, node);
    }
    for (const id of nodesById.keys()) {
      if (!seen.has(id)) nodesById.delete(id);
    }
    return [...nodesById.values()];
  }

  function draw(nodes) {
    linkGroup
      .selectAll("line")
      .data(links, (d) => d.target.id ?? d.target)
      .join((enter) =>
        enter.append("line").attr("stroke", "#ccc").attr("stroke-width", 1)
      );

    const node = nodeGroup
      .selectAll("g.node")
      .data(nodes, (d) => d.id)
      .join((enter) => {
        const g = enter.append("g").attr("class", "node");
        g.append("title");
        g.append("circle").attr("stroke", "#fff").attr("stroke-width", 1.5);
        g.append("text")
          .attr("font-size", 9)
          .attr("text-anchor", "middle")
          .attr("fill", "#333");
        return g;
      });

    node.select("title").text(titleOf);
    node
      .select("circle")
      .attr("r", radiusOf)
      .attr("fill", (d) => (d.center ? COLORS.center : COLORS[d.party]));
    node
      .select("text")
      .attr("y", (d) => radiusOf(d) + 9)
      .text((d) => (d.id.length > 26 ? `${d.id.slice(0, 25)}…` : d.id));
  }

  function update(data) {
    if (!svg) init();

    const nodes = syncNodes(aggregate(data));
    const center = nodes.find((node) => node.center);
    center.fx = WIDTH / 2;
    center.fy = HEIGHT / 2;
    links = nodes
      .filter((node) => !node.center)
      .map((node) => ({ source: center.id, target: node.id }));

    draw(nodes);
    simulation.nodes(nodes);
    simulation.force("link").links(links);
    simulation.alpha(0.4).restart();
  }

  return { update };
})();
