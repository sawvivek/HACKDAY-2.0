import { DirectedGraph, MultiDirectedGraph } from 'graphology';
import Account from '../models/Account.js';
import Transaction from '../models/Transaction.js';
import { BANKS } from '../config/constants.js';

function normalizeTimestampMs(ts) {
  return ts instanceof Date ? ts.getTime() : new Date(ts).getTime();
}

function round2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Builds an in-memory directed financial transaction graph from accounts and transactions.
 * Preserves every individual transaction in MultiDirectedGraph and sorted adjacency lists
 * while maintaining an aggregated DirectedGraph for visualization and centrality metrics.
 */
export function buildGraph(accounts = [], transactions = []) {
  const multiGraph = new MultiDirectedGraph();
  const aggregatedGraph = new DirectedGraph();

  const nodesById = new Map();
  const inEdgesByAccount = new Map();
  const outEdgesByAccount = new Map();
  const inNeighborsByAccount = new Map();
  const outNeighborsByAccount = new Map();
  const undirectedAdj = new Map();

  for (const acc of accounts) {
    // Only copy bank-visible identity attributes; never touch ground-truth labels
    const nodeData = {
      accountId: acc.accountId,
      bank: acc.bank,
      accountType: acc.accountType,
      openDate: acc.openDate instanceof Date ? acc.openDate : new Date(acc.openDate),
    };

    nodesById.set(acc.accountId, nodeData);
    inEdgesByAccount.set(acc.accountId, []);
    outEdgesByAccount.set(acc.accountId, []);
    inNeighborsByAccount.set(acc.accountId, new Map());
    outNeighborsByAccount.set(acc.accountId, new Map());
    undirectedAdj.set(acc.accountId, new Set());

    multiGraph.addNode(acc.accountId, nodeData);
    aggregatedGraph.addNode(acc.accountId, nodeData);
  }

  const normalizedTxns = [];
  for (const txn of transactions) {
    if (!nodesById.has(txn.fromAccount) || !nodesById.has(txn.toAccount)) {
      continue;
    }
    const timestamp =
      txn.timestamp instanceof Date ? txn.timestamp : new Date(txn.timestamp);
    const timestampMs = timestamp.getTime();
    const edgeData = {
      transactionId: txn.transactionId,
      fromAccount: txn.fromAccount,
      toAccount: txn.toAccount,
      amount: Number(txn.amount),
      timestamp,
      timestampMs,
      channel: txn.channel,
      fromBank: txn.fromBank,
      toBank: txn.toBank,
      isCrossBank: txn.fromBank !== txn.toBank,
    };
    normalizedTxns.push(edgeData);
  }

  // Chronological order guarantees sorted adjacency lists for temporal analysis
  normalizedTxns.sort((a, b) => a.timestampMs - b.timestampMs);

  for (const edge of normalizedTxns) {
    multiGraph.addDirectedEdgeWithKey(
      edge.transactionId,
      edge.fromAccount,
      edge.toAccount,
      edge
    );

    outEdgesByAccount.get(edge.fromAccount).push(edge);
    inEdgesByAccount.get(edge.toAccount).push(edge);

    undirectedAdj.get(edge.fromAccount).add(edge.toAccount);
    undirectedAdj.get(edge.toAccount).add(edge.fromAccount);

    // Update outgoing neighbor map
    const outMap = outNeighborsByAccount.get(edge.fromAccount);
    if (!outMap.has(edge.toAccount)) {
      const targetNode = nodesById.get(edge.toAccount);
      outMap.set(edge.toAccount, {
        accountId: edge.toAccount,
        bank: targetNode.bank,
        accountType: targetNode.accountType,
        transactionCount: 0,
        totalAmount: 0,
        minTimestamp: edge.timestamp,
        maxTimestamp: edge.timestamp,
        isCrossBank: edge.isCrossBank,
        transactions: [],
      });
    }
    const outSummary = outMap.get(edge.toAccount);
    outSummary.transactionCount += 1;
    outSummary.totalAmount = round2(outSummary.totalAmount + edge.amount);
    if (edge.timestamp < outSummary.minTimestamp) outSummary.minTimestamp = edge.timestamp;
    if (edge.timestamp > outSummary.maxTimestamp) outSummary.maxTimestamp = edge.timestamp;
    outSummary.transactions.push(edge);

    // Update incoming neighbor map
    const inMap = inNeighborsByAccount.get(edge.toAccount);
    if (!inMap.has(edge.fromAccount)) {
      const sourceNode = nodesById.get(edge.fromAccount);
      inMap.set(edge.fromAccount, {
        accountId: edge.fromAccount,
        bank: sourceNode.bank,
        accountType: sourceNode.accountType,
        transactionCount: 0,
        totalAmount: 0,
        minTimestamp: edge.timestamp,
        maxTimestamp: edge.timestamp,
        isCrossBank: edge.isCrossBank,
        transactions: [],
      });
    }
    const inSummary = inMap.get(edge.fromAccount);
    inSummary.transactionCount += 1;
    inSummary.totalAmount = round2(inSummary.totalAmount + edge.amount);
    if (edge.timestamp < inSummary.minTimestamp) inSummary.minTimestamp = edge.timestamp;
    if (edge.timestamp > inSummary.maxTimestamp) inSummary.maxTimestamp = edge.timestamp;
    inSummary.transactions.push(edge);

    // Update aggregated directed graph (1 edge per ordered account pair)
    if (!aggregatedGraph.hasDirectedEdge(edge.fromAccount, edge.toAccount)) {
      aggregatedGraph.addDirectedEdge(edge.fromAccount, edge.toAccount, {
        fromAccount: edge.fromAccount,
        toAccount: edge.toAccount,
        fromBank: edge.fromBank,
        toBank: edge.toBank,
        isCrossBank: edge.isCrossBank,
        transactionCount: 1,
        totalAmount: edge.amount,
        firstTimestamp: edge.timestamp,
        lastTimestamp: edge.timestamp,
        channels: [edge.channel],
        transactionIds: [edge.transactionId],
      });
    } else {
      const attrs = aggregatedGraph.getEdgeAttributes(edge.fromAccount, edge.toAccount);
      attrs.transactionCount += 1;
      attrs.totalAmount = round2(attrs.totalAmount + edge.amount);
      if (edge.timestamp < attrs.firstTimestamp) attrs.firstTimestamp = edge.timestamp;
      if (edge.timestamp > attrs.lastTimestamp) attrs.lastTimestamp = edge.timestamp;
      if (!attrs.channels.includes(edge.channel)) attrs.channels.push(edge.channel);
      attrs.transactionIds.push(edge.transactionId);
    }
  }

  return {
    multiGraph,
    aggregatedGraph,
    nodesById,
    inEdgesByAccount,
    outEdgesByAccount,
    inNeighborsByAccount,
    outNeighborsByAccount,
    undirectedAdj,
    transactions: normalizedTxns,
  };
}

const MAX_CACHED_GRAPHS = 5;
const graphCache = new Map();

export function invalidateGraphCache(datasetId) {
  if (!datasetId) {
    graphCache.clear();
    return;
  }
  graphCache.delete(String(datasetId));
}

/**
 * Loads Account & Transaction collections for a datasetId and constructs the graph.
 * Uses a bounded in-memory LRU cache so repeated cluster/account queries avoid
 * reloading thousands of transactions from MongoDB.
 */
export async function buildGraphForDataset(
  datasetId,
  { forceRebuild = false } = {}
) {
  const key = String(datasetId);
  if (!forceRebuild && graphCache.has(key)) {
    const cached = graphCache.get(key);
    graphCache.delete(key);
    graphCache.set(key, cached);
    return cached;
  }

  const [accounts, transactions] = await Promise.all([
    Account.find({ datasetId })
      .select('accountId bank accountType openDate -_id')
      .lean(),
    Transaction.find({ datasetId })
      .select(
        'transactionId timestamp fromAccount toAccount amount channel fromBank toBank -_id'
      )
      .sort({ timestamp: 1 })
      .lean(),
  ]);

  const graph = buildGraph(accounts, transactions);

  if (graphCache.size >= MAX_CACHED_GRAPHS) {
    const oldestKey = graphCache.keys().next().value;
    graphCache.delete(oldestKey);
  }
  graphCache.set(key, graph);

  return graph;
}

export function getIncomingNeighbours(graph, accountId) {
  const map = graph.inNeighborsByAccount.get(accountId);
  if (!map) return [];
  return Array.from(map.values()).sort((a, b) => b.totalAmount - a.totalAmount);
}

export function getOutgoingNeighbours(graph, accountId) {
  const map = graph.outNeighborsByAccount.get(accountId);
  if (!map) return [];
  return Array.from(map.values()).sort((a, b) => b.totalAmount - a.totalAmount);
}

export function getUniqueCounterparties(graph, accountId) {
  const incoming = Array.from(
    graph.inNeighborsByAccount.get(accountId)?.keys() || []
  );
  const outgoing = Array.from(
    graph.outNeighborsByAccount.get(accountId)?.keys() || []
  );
  const allSet = new Set([...incoming, ...outgoing]);

  return {
    incoming,
    outgoing,
    all: Array.from(allSet),
    incomingCount: incoming.length,
    outgoingCount: outgoing.length,
    totalUniqueCount: allSet.size,
  };
}

/**
 * Identifies weakly connected components across all accounts using iterative BFS.
 */
export function getConnectedComponents(graph) {
  if (graph._cachedComponents) {
    return graph._cachedComponents;
  }

  const visited = new Set();
  const rawComponents = [];

  for (const accountId of graph.nodesById.keys()) {
    if (visited.has(accountId)) continue;

    const queue = [accountId];
    visited.add(accountId);
    const members = [];

    let head = 0;
    while (head < queue.length) {
      const current = queue[head];
      head += 1;
      members.push(current);

      const neighbors = graph.undirectedAdj.get(current);
      if (!neighbors) continue;
      for (const nextId of neighbors) {
        if (!visited.has(nextId)) {
          visited.add(nextId);
          queue.push(nextId);
        }
      }
    }

    const banks = new Set();
    let transactionCount = 0;
    let totalAmount = 0;

    for (const id of members) {
      const node = graph.nodesById.get(id);
      if (node) banks.add(node.bank);
      const outEdges = graph.outEdgesByAccount.get(id) || [];
      transactionCount += outEdges.length;
      for (const e of outEdges) {
        totalAmount += e.amount;
      }
    }

    rawComponents.push({
      accountIds: members.sort(),
      size: members.length,
      banks: Array.from(banks),
      bankCount: banks.size,
      transactionCount,
      totalAmount: round2(totalAmount),
    });
  }

  rawComponents.sort((a, b) => b.size - a.size || b.transactionCount - a.transactionCount);

  const accountToComponent = new Map();
  const components = rawComponents.map((comp, idx) => {
    const componentId = `COMP_${String(idx + 1).padStart(3, '0')}`;
    for (const accId of comp.accountIds) {
      accountToComponent.set(accId, componentId);
    }
    return {
      componentId,
      ...comp,
    };
  });

  const result = {
    componentCount: components.length,
    accountToComponent,
    components,
  };
  graph._cachedComponents = result;
  return result;
}

/**
 * Extracts a visualization-ready subgraph around seed accountIds.
 * Aggregates parallel edges for Cytoscape readability while preserving exact txn counts & IDs.
 */
export function getSubgraph(graph, seedAccountIds = [], options = {}) {
  const {
    hops = 1,
    maxNodes = 160,
    aggregateEdges = true,
    bankFilter = null,
    accountTypeFilter = null,
    minTransactions = 1,
  } = options;

  const selectedIds = new Set();
  const validSeeds = seedAccountIds.filter((id) => graph.nodesById.has(id));

  if (validSeeds.length > 0) {
    const queue = validSeeds.map((id) => ({ id, depth: 0 }));
    for (const id of validSeeds) {
      selectedIds.add(id);
    }

    let head = 0;
    while (head < queue.length && selectedIds.size < maxNodes) {
      const { id, depth } = queue[head];
      head += 1;

      if (depth >= hops) continue;

      const neighbors = graph.undirectedAdj.get(id);
      if (!neighbors) continue;

      // Prioritize neighbors with higher transaction activity first
      const rankedNeighbors = Array.from(neighbors).sort((a, b) => {
        const degA =
          (graph.inEdgesByAccount.get(a)?.length || 0) +
          (graph.outEdgesByAccount.get(a)?.length || 0);
        const degB =
          (graph.inEdgesByAccount.get(b)?.length || 0) +
          (graph.outEdgesByAccount.get(b)?.length || 0);
        return degB - degA;
      });

      for (const nId of rankedNeighbors) {
        if (selectedIds.size >= maxNodes) break;
        if (!selectedIds.has(nId)) {
          selectedIds.add(nId);
          queue.push({ id: nId, depth: depth + 1 });
        }
      }
    }
  } else {
    // Default overview slice: pick highest-activity nodes matching filters
    const filteredNodes = Array.from(graph.nodesById.values()).filter((n) => {
      if (bankFilter && n.bank !== bankFilter) return false;
      if (accountTypeFilter && n.accountType !== accountTypeFilter) return false;
      return true;
    });

    filteredNodes.sort((a, b) => {
      const actA =
        (graph.inEdgesByAccount.get(a.accountId)?.length || 0) +
        (graph.outEdgesByAccount.get(a.accountId)?.length || 0);
      const actB =
        (graph.inEdgesByAccount.get(b.accountId)?.length || 0) +
        (graph.outEdgesByAccount.get(b.accountId)?.length || 0);
      return actB - actA;
    });

    for (const node of filteredNodes.slice(0, maxNodes)) {
      selectedIds.add(node.accountId);
    }
  }

  const nodes = [];
  for (const id of selectedIds) {
    const node = graph.nodesById.get(id);
    if (!node) continue;
    const inTxns = graph.inEdgesByAccount.get(id) || [];
    const outTxns = graph.outEdgesByAccount.get(id) || [];
    const inVol = inTxns.reduce((s, t) => s + t.amount, 0);
    const outVol = outTxns.reduce((s, t) => s + t.amount, 0);

    nodes.push({
      ...node,
      inDegree: inTxns.length,
      outDegree: outTxns.length,
      totalDegree: inTxns.length + outTxns.length,
      totalVolume: round2(inVol + outVol),
    });
  }

  const edges = [];
  let rawTransactionsCount = 0;

  if (aggregateEdges) {
    graph.aggregatedGraph.forEachEdge((edgeKey, attrs, source, target) => {
      if (!selectedIds.has(source) || !selectedIds.has(target)) return;
      if (attrs.transactionCount < minTransactions) return;
      rawTransactionsCount += attrs.transactionCount;
      edges.push({
        id: `${source}->${target}`,
        source,
        target,
        fromBank: attrs.fromBank,
        toBank: attrs.toBank,
        isCrossBank: attrs.isCrossBank,
        transactionCount: attrs.transactionCount,
        totalAmount: attrs.totalAmount,
        avgAmount: round2(attrs.totalAmount / attrs.transactionCount),
        firstTimestamp: attrs.firstTimestamp,
        lastTimestamp: attrs.lastTimestamp,
        channels: attrs.channels,
        transactionIds: attrs.transactionIds.slice(0, 50),
      });
    });
  } else {
    for (const id of selectedIds) {
      const outTxns = graph.outEdgesByAccount.get(id) || [];
      for (const t of outTxns) {
        if (!selectedIds.has(t.toAccount)) continue;
        rawTransactionsCount += 1;
        edges.push({
          id: t.transactionId,
          source: t.fromAccount,
          target: t.toAccount,
          transactionId: t.transactionId,
          amount: t.amount,
          timestamp: t.timestamp,
          channel: t.channel,
          fromBank: t.fromBank,
          toBank: t.toBank,
          isCrossBank: t.isCrossBank,
        });
      }
    }
  }

  return {
    nodes,
    edges,
    rawTransactionsCount,
    isAggregated: aggregateEdges,
  };
}

/**
 * Finds bounded directed paths (optionally time-respecting) from startAccountId to endAccountId.
 */
export function findPaths(graph, startAccountId, endAccountId, options = {}) {
  const {
    maxDepth = 5,
    maxPaths = 20,
    timeRespecting = true,
    maxGapMs = 12 * 60 * 60 * 1000,
    minAmount = 0,
  } = options;

  if (!graph.nodesById.has(startAccountId) || !graph.nodesById.has(endAccountId)) {
    return [];
  }

  const results = [];
  const allowReturnCycle = startAccountId === endAccountId;

  function dfs(currentId, visitedSet, edgePath, accountPath) {
    if (results.length >= maxPaths) return;

    if (edgePath.length > 0 && currentId === endAccountId) {
      const banks = new Set(accountPath.map((id) => graph.nodesById.get(id)?.bank).filter(Boolean));
      const startTs = edgePath[0].timestampMs;
      const endTs = edgePath[edgePath.length - 1].timestampMs;
      const startAmt = edgePath[0].amount;
      const endAmt = edgePath[edgePath.length - 1].amount;

      results.push({
        accounts: [...accountPath],
        transactions: edgePath.map((e) => ({
          transactionId: e.transactionId,
          fromAccount: e.fromAccount,
          toAccount: e.toAccount,
          amount: e.amount,
          timestamp: e.timestamp,
          channel: e.channel,
          fromBank: e.fromBank,
          toBank: e.toBank,
        })),
        hopCount: edgePath.length,
        banksVisited: Array.from(banks),
        bankCount: banks.size,
        totalDurationHours: round2((endTs - startTs) / (60 * 60 * 1000)),
        startAmount: startAmt,
        endAmount: endAmt,
        retentionRatio: startAmt > 0 ? Math.round((endAmt / startAmt) * 10000) / 10000 : 0,
      });
      if (allowReturnCycle) return;
    }

    if (edgePath.length >= maxDepth) return;

    const outEdges = graph.outEdgesByAccount.get(currentId) || [];
    const lastEdge = edgePath.length > 0 ? edgePath[edgePath.length - 1] : null;

    for (const edge of outEdges) {
      if (results.length >= maxPaths) break;
      if (edge.amount < minAmount) continue;

      if (timeRespecting && lastEdge) {
        if (edge.timestampMs < lastEdge.timestampMs) continue;
        if (maxGapMs != null && edge.timestampMs - lastEdge.timestampMs > maxGapMs) continue;
      }

      const isTargetReturn = allowReturnCycle && edge.toAccount === endAccountId && edgePath.length >= 1;
      if (visitedSet.has(edge.toAccount) && !isTargetReturn) {
        continue;
      }

      if (!isTargetReturn) visitedSet.add(edge.toAccount);
      edgePath.push(edge);
      accountPath.push(edge.toAccount);

      dfs(edge.toAccount, visitedSet, edgePath, accountPath);

      accountPath.pop();
      edgePath.pop();
      if (!isTargetReturn) visitedSet.delete(edge.toAccount);
    }
  }

  dfs(startAccountId, new Set([startAccountId]), [], [startAccountId]);
  return results;
}

/**
 * Summarizes global structural and transaction statistics of the directed graph.
 */
export function getGraphStatistics(graph) {
  const nodeCount = graph.nodesById.size;
  const edgeCount = graph.transactions.length;
  const aggregatedEdgeCount = graph.aggregatedGraph.size;

  let totalVolume = 0;
  let crossBankEdgeCount = 0;
  let crossBankVolume = 0;

  const bankBreakdown = {};
  for (const bank of BANKS) {
    bankBreakdown[bank] = {
      accounts: 0,
      outgoingTxns: 0,
      incomingTxns: 0,
      outgoingVolume: 0,
    };
  }

  for (const node of graph.nodesById.values()) {
    if (!bankBreakdown[node.bank]) {
      bankBreakdown[node.bank] = { accounts: 0, outgoingTxns: 0, incomingTxns: 0, outgoingVolume: 0 };
    }
    bankBreakdown[node.bank].accounts += 1;
  }

  const channelBreakdown = {};
  for (const edge of graph.transactions) {
    totalVolume += edge.amount;
    if (edge.isCrossBank) {
      crossBankEdgeCount += 1;
      crossBankVolume += edge.amount;
    }
    if (bankBreakdown[edge.fromBank]) {
      bankBreakdown[edge.fromBank].outgoingTxns += 1;
      bankBreakdown[edge.fromBank].outgoingVolume = round2(
        bankBreakdown[edge.fromBank].outgoingVolume + edge.amount
      );
    }
    if (bankBreakdown[edge.toBank]) {
      bankBreakdown[edge.toBank].incomingTxns += 1;
    }
    channelBreakdown[edge.channel] = (channelBreakdown[edge.channel] || 0) + 1;
  }

  const { componentCount, components } = getConnectedComponents(graph);
  const largestComponentSize = components[0]?.size || 0;
  const possibleDirectedPairs = nodeCount > 1 ? nodeCount * (nodeCount - 1) : 1;

  return {
    nodeCount,
    edgeCount,
    aggregatedEdgeCount,
    totalVolume: round2(totalVolume),
    crossBankEdgeCount,
    crossBankRatio: edgeCount > 0 ? Math.round((crossBankEdgeCount / edgeCount) * 10000) / 10000 : 0,
    crossBankVolume: round2(crossBankVolume),
    connectedComponentCount: componentCount,
    largestComponentSize,
    avgInDegree: nodeCount > 0 ? round2(edgeCount / nodeCount) : 0,
    avgOutDegree: nodeCount > 0 ? round2(edgeCount / nodeCount) : 0,
    avgTotalDegree: nodeCount > 0 ? round2((2 * edgeCount) / nodeCount) : 0,
    density: Math.round((aggregatedEdgeCount / possibleDirectedPairs) * 1000000) / 1000000,
    bankBreakdown,
    channelBreakdown,
  };
}
