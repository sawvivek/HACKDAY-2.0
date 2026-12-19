import betweennessCentrality from 'graphology-metrics/centrality/betweenness.js';
import pagerank from 'graphology-metrics/centrality/pagerank.js';
import { DEFAULT_DATASET_CONFIG } from '../config/constants.js';
import DatasetRun from '../models/DatasetRun.js';
import Feature from '../models/Feature.js';
import {
  buildGraphForDataset,
  getConnectedComponents,
  getUniqueCounterparties,
} from './graphBuilder.service.js';

const MS_PER_HOUR = 60 * 60 * 1000;
const MS_PER_DAY = 24 * MS_PER_HOUR;

function round2(n) {
  return Math.round(n * 100) / 100;
}

function round4(n) {
  return Math.round(n * 10000) / 10000;
}

function round6(n) {
  return Math.round(n * 1000000) / 1000000;
}

function computeMedian(sortedValues) {
  if (!sortedValues || sortedValues.length === 0) return null;
  const mid = Math.floor(sortedValues.length / 2);
  if (sortedValues.length % 2 === 0) {
    return (sortedValues[mid - 1] + sortedValues[mid]) / 2;
  }
  return sortedValues[mid];
}

/**
 * Documented FIFO preceding-inflow approximation for account dwell time.
 * Only matches outgoing transactions against preceding unconsumed inflows (in.ts <= out.ts).
 * Never claims exact fund lineage tracing where multiple funding sources coexist.
 */
export function estimateDwellTime(inEdges = [], outEdges = [], fastWindowHours = 4) {
  if (inEdges.length === 0 || outEdges.length === 0) {
    return {
      estimatedMedianDwellHours: null,
      estimatedAvgDwellHours: null,
      matchedFlowCount: 0,
      fastForwardingRatio: 0,
      dwellEstimationMethod: 'FIFO_PRECEDING_INFLOW_APPROXIMATION',
    };
  }

  const queue = [];
  let inIdx = 0;
  const dwellSamples = [];
  let totalMatchedAmount = 0;
  let fastMatchedAmount = 0;

  for (const outEdge of outEdges) {
    while (inIdx < inEdges.length && inEdges[inIdx].timestampMs <= outEdge.timestampMs) {
      queue.push({
        timestampMs: inEdges[inIdx].timestampMs,
        remaining: inEdges[inIdx].amount,
      });
      inIdx += 1;
    }

    let needed = outEdge.amount;
    while (needed > 1e-6 && queue.length > 0) {
      const head = queue[0];
      const consumed = Math.min(head.remaining, needed);
      const dwellHours = Math.max(0, (outEdge.timestampMs - head.timestampMs) / MS_PER_HOUR);

      dwellSamples.push(dwellHours);
      totalMatchedAmount += consumed;
      if (dwellHours <= fastWindowHours) {
        fastMatchedAmount += consumed;
      }

      head.remaining -= consumed;
      needed -= consumed;
      if (head.remaining <= 1e-6) {
        queue.shift();
      }
    }
  }

  if (dwellSamples.length === 0) {
    return {
      estimatedMedianDwellHours: null,
      estimatedAvgDwellHours: null,
      matchedFlowCount: 0,
      fastForwardingRatio: 0,
      dwellEstimationMethod: 'FIFO_PRECEDING_INFLOW_APPROXIMATION',
    };
  }

  const sortedDwells = [...dwellSamples].sort((a, b) => a - b);
  const sumDwells = sortedDwells.reduce((s, v) => s + v, 0);

  return {
    estimatedMedianDwellHours: round2(computeMedian(sortedDwells)),
    estimatedAvgDwellHours: round2(sumDwells / sortedDwells.length),
    matchedFlowCount: sortedDwells.length,
    fastForwardingRatio:
      totalMatchedAmount > 0 ? round4(fastMatchedAmount / totalMatchedAmount) : 0,
    dwellEstimationMethod: 'FIFO_PRECEDING_INFLOW_APPROXIMATION',
  };
}

/**
 * Computes global graph metrics once per graph so per-account feature calculation stays O(V+E).
 */
export function precomputeGlobalGraphMetrics(graph) {
  const { accountToComponent, components } = getConnectedComponents(graph);
  const componentSizeById = new Map(components.map((c) => [c.componentId, c.size]));

  let pageRankMap = {};
  let betweennessMap = {};

  if (graph.aggregatedGraph.order > 0 && graph.aggregatedGraph.size > 0) {
    pageRankMap = pagerank(graph.aggregatedGraph, {
      getEdgeWeight: 'totalAmount',
      alpha: 0.85,
      maxIterations: 100,
    });

    // Exact Brandes unweighted betweenness is fast for <= 2000 nodes
    if (graph.aggregatedGraph.order <= 2000) {
      betweennessMap = betweennessCentrality(graph.aggregatedGraph, {
        getEdgeWeight: null,
        normalized: true,
      });
    }
  }

  return {
    accountToComponent,
    componentSizeById,
    pageRankMap,
    betweennessMap,
  };
}

export function calculateGraphFeatures(graph, accountId, precomputed = null) {
  const globals = precomputed || precomputeGlobalGraphMetrics(graph);
  const inEdges = graph.inEdgesByAccount.get(accountId) || [];
  const outEdges = graph.outEdgesByAccount.get(accountId) || [];
  const counterparties = getUniqueCounterparties(graph, accountId);

  const componentId = globals.accountToComponent.get(accountId) || 'COMP_000';
  const componentSize = globals.componentSizeById.get(componentId) || 1;

  return {
    inDegree: inEdges.length,
    outDegree: outEdges.length,
    totalDegree: inEdges.length + outEdges.length,
    uniqueIncomingCounterparties: counterparties.incomingCount,
    uniqueOutgoingCounterparties: counterparties.outgoingCount,
    totalUniqueCounterparties: counterparties.totalUniqueCount,
    betweennessCentrality: round6(globals.betweennessMap[accountId] || 0),
    pageRank: round6(globals.pageRankMap[accountId] || 0),
    connectedComponentId: componentId,
    componentSize,
  };
}

export function calculateFinancialFeatures(graph, accountId, options = {}) {
  const threshold = Number(
    options.structuringThreshold ?? DEFAULT_DATASET_CONFIG.structuringThreshold
  );
  const inEdges = graph.inEdgesByAccount.get(accountId) || [];
  const outEdges = graph.outEdgesByAccount.get(accountId) || [];

  const totalIncomingAmount = round2(inEdges.reduce((s, e) => s + e.amount, 0));
  const totalOutgoingAmount = round2(outEdges.reduce((s, e) => s + e.amount, 0));
  const netFlow = round2(totalIncomingAmount - totalOutgoingAmount);

  const inflowOutflowRatio =
    totalOutgoingAmount > 0
      ? round4(Math.min(100, totalIncomingAmount / totalOutgoingAmount))
      : totalIncomingAmount > 0
        ? 100
        : 0;

  const passThroughRatio =
    totalIncomingAmount > 0
      ? round4(Math.min(2, totalOutgoingAmount / totalIncomingAmount))
      : 0;

  const avgIncomingAmount =
    inEdges.length > 0 ? round2(totalIncomingAmount / inEdges.length) : 0;
  const avgOutgoingAmount =
    outEdges.length > 0 ? round2(totalOutgoingAmount / outEdges.length) : 0;

  const allAmounts = [...inEdges, ...outEdges].map((e) => e.amount);
  let amountStdDev = 0;
  let amountRegularity = 0;

  if (allAmounts.length > 0) {
    const mean = allAmounts.reduce((s, a) => s + a, 0) / allAmounts.length;
    const variance =
      allAmounts.reduce((s, a) => s + (a - mean) ** 2, 0) / allAmounts.length;
    amountStdDev = round2(Math.sqrt(variance));
    amountRegularity = mean > 0 ? round4(1 / (1 + amountStdDev / mean)) : 0;
  }

  const lowerStruct = threshold * 0.8;
  const upperStruct = threshold * 1.0;
  let structuringNearThresholdCount = 0;
  for (const edge of [...inEdges, ...outEdges]) {
    if (edge.amount >= lowerStruct && edge.amount < upperStruct) {
      structuringNearThresholdCount += 1;
    }
  }

  return {
    totalIncomingAmount,
    totalOutgoingAmount,
    netFlow,
    inflowOutflowRatio,
    passThroughRatio,
    avgIncomingAmount,
    avgOutgoingAmount,
    amountStdDev,
    amountRegularity,
    incomingCount: inEdges.length,
    outgoingCount: outEdges.length,
    structuringNearThresholdCount,
  };
}

export function calculateTimingFeatures(graph, accountId, options = {}) {
  const fastWindowHours = Number(options.fastWindowHours ?? 4);
  const shortWindowMs = Number(options.shortWindowHours ?? 6) * MS_PER_HOUR;

  const inEdges = graph.inEdgesByAccount.get(accountId) || [];
  const outEdges = graph.outEdgesByAccount.get(accountId) || [];
  const allTxns = [...inEdges, ...outEdges].sort((a, b) => a.timestampMs - b.timestampMs);

  const dwell = estimateDwellTime(inEdges, outEdges, fastWindowHours);

  // Sliding window max transaction count inside shortWindowHours (default 6h)
  let shortWindowTxnsCount = 0;
  let left = 0;
  for (let right = 0; right < allTxns.length; right += 1) {
    while (allTxns[right].timestampMs - allTxns[left].timestampMs > shortWindowMs) {
      left += 1;
    }
    const windowSize = right - left + 1;
    if (windowSize > shortWindowTxnsCount) {
      shortWindowTxnsCount = windowSize;
    }
  }

  // Distinct active UTC calendar dates + daily burstiness metric
  const txnsPerDay = new Map();
  for (const txn of allTxns) {
    const dayKey = txn.timestamp.toISOString().slice(0, 10);
    txnsPerDay.set(dayKey, (txnsPerDay.get(dayKey) || 0) + 1);
  }
  const activeDays = txnsPerDay.size;

  let burstiness = 0;
  if (allTxns.length >= 2) {
    const gaps = [];
    for (let i = 1; i < allTxns.length; i += 1) {
      gaps.push((allTxns[i].timestampMs - allTxns[i - 1].timestampMs) / MS_PER_HOUR);
    }
    const meanGap = gaps.reduce((s, g) => s + g, 0) / gaps.length;
    const stdGap = Math.sqrt(
      gaps.reduce((s, g) => s + (g - meanGap) ** 2, 0) / gaps.length
    );
    // Goh-Barabasi burstiness parameter B = (sigma - mu) / (sigma + mu) in [-1, 1]
    if (stdGap + meanGap > 0) {
      burstiness = round4((stdGap - meanGap) / (stdGap + meanGap));
    }
  }

  // Average positive time between an incoming txn and the next closest outgoing txn within 72h
  let avgGapInToOutHours = null;
  if (inEdges.length > 0 && outEdges.length > 0) {
    const gaps = [];
    let outPtr = 0;
    for (const inEdge of inEdges) {
      while (outPtr < outEdges.length && outEdges[outPtr].timestampMs < inEdge.timestampMs) {
        outPtr += 1;
      }
      if (outPtr < outEdges.length) {
        const gapHours = (outEdges[outPtr].timestampMs - inEdge.timestampMs) / MS_PER_HOUR;
        if (gapHours <= 72) {
          gaps.push(gapHours);
        }
      }
    }
    if (gaps.length > 0) {
      avgGapInToOutHours = round2(gaps.reduce((s, g) => s + g, 0) / gaps.length);
    }
  }

  return {
    ...dwell,
    burstiness,
    shortWindowTxnsCount,
    avgGapInToOutHours,
    activeDays,
  };
}

function countBoundedTimeCycles(graph, startAccountId, maxDepth = 4, maxCycles = 5) {
  const maxCycleGapMs = 72 * MS_PER_HOUR;
  let cycleCount = 0;

  function dfs(currentId, visited, depth, prevTsMs) {
    if (cycleCount >= maxCycles || depth >= maxDepth) return;
    const outEdges = graph.outEdgesByAccount.get(currentId) || [];

    for (const edge of outEdges) {
      if (cycleCount >= maxCycles) return;
      if (prevTsMs !== null) {
        if (edge.timestampMs < prevTsMs) continue;
        if (edge.timestampMs - prevTsMs > maxCycleGapMs) continue;
      }

      if (edge.toAccount === startAccountId && depth >= 2) {
        cycleCount += 1;
        continue;
      }

      if (!visited.has(edge.toAccount) && depth + 1 < maxDepth) {
        visited.add(edge.toAccount);
        dfs(edge.toAccount, visited, depth + 1, edge.timestampMs);
        visited.delete(edge.toAccount);
      }
    }
  }

  dfs(startAccountId, new Set([startAccountId]), 0, null);
  return cycleCount;
}

export function calculateNetworkFeatures(graph, accountId, options = {}) {
  const relayWindowMs = Number(options.relayWindowHours ?? 4) * MS_PER_HOUR;
  const node = graph.nodesById.get(accountId);
  const inEdges = graph.inEdgesByAccount.get(accountId) || [];
  const outEdges = graph.outEdgesByAccount.get(accountId) || [];
  const totalTxns = inEdges.length + outEdges.length;

  let crossBankCount = 0;
  const banksSet = new Set(node ? [node.bank] : []);

  for (const e of inEdges) {
    if (e.isCrossBank) crossBankCount += 1;
    banksSet.add(e.fromBank);
  }
  for (const e of outEdges) {
    if (e.isCrossBank) crossBankCount += 1;
    banksSet.add(e.toBank);
  }

  const crossBankTransactionRatio =
    totalTxns > 0 ? round4(crossBankCount / totalTxns) : 0;

  // Counterparty diversity & repeat ratio across incoming + outgoing neighbors
  const pairCounts = new Map();
  for (const e of inEdges) {
    pairCounts.set(e.fromAccount, (pairCounts.get(e.fromAccount) || 0) + 1);
  }
  for (const e of outEdges) {
    pairCounts.set(e.toAccount, (pairCounts.get(e.toAccount) || 0) + 1);
  }
  const uniquePairs = pairCounts.size;
  let repeatPairs = 0;
  for (const count of pairCounts.values()) {
    if (count >= 2) repeatPairs += 1;
  }

  const counterpartyDiversity =
    totalTxns > 0 ? round4(uniquePairs / totalTxns) : 0;
  const repeatCounterpartyRatio =
    uniquePairs > 0 ? round4(repeatPairs / uniquePairs) : 0;

  const cycleMembershipCount = countBoundedTimeCycles(graph, accountId, 4, 5);

  // Two-pointer scan for time-respecting rapid relay participation (in -> out <= 4h)
  let timeRespectingPathParticipation = 0;
  let outStart = 0;
  for (const inEdge of inEdges) {
    while (outStart < outEdges.length && outEdges[outStart].timestampMs < inEdge.timestampMs) {
      outStart += 1;
    }
    for (let j = outStart; j < outEdges.length; j += 1) {
      const outEdge = outEdges[j];
      const gap = outEdge.timestampMs - inEdge.timestampMs;
      if (gap > relayWindowMs) break;
      if (
        outEdge.toAccount !== inEdge.fromAccount &&
        (inEdge.isCrossBank || outEdge.isCrossBank)
      ) {
        timeRespectingPathParticipation += 1;
        break;
      }
    }
  }

  return {
    crossBankTransactionRatio,
    distinctBanksInvolved: banksSet.size,
    counterpartyDiversity,
    repeatCounterpartyRatio,
    cycleMembershipCount,
    timeRespectingPathParticipation,
  };
}

export function calculateAccountHistoryFeatures(graph, accountId, options = {}) {
  const node = graph.nodesById.get(accountId);
  const inEdges = graph.inEdgesByAccount.get(accountId) || [];
  const outEdges = graph.outEdgesByAccount.get(accountId) || [];
  const allTxns = [...inEdges, ...outEdges].sort((a, b) => a.timestampMs - b.timestampMs);

  const simStartMs = new Date(
    options.simulationStartDate ?? DEFAULT_DATASET_CONFIG.simulationStartDate
  ).getTime();
  const simDays = Number(
    options.simulationDays ?? DEFAULT_DATASET_CONFIG.simulationDays
  );
  const simEndMs = options.simulationEndDate
    ? new Date(options.simulationEndDate).getTime()
    : simStartMs + simDays * MS_PER_DAY - 1000;

  const accountAgeDays = node
    ? Math.max(0, Math.round((simEndMs - node.openDate.getTime()) / MS_PER_DAY))
    : 0;

  const activeDateSet = new Set(
    allTxns.map((t) => t.timestamp.toISOString().slice(0, 10))
  );
  const daysActive = activeDateSet.size;

  const daysSinceLastActivity =
    allTxns.length > 0
      ? Math.max(
          0,
          round2(
            (simEndMs - allTxns[allTxns.length - 1].timestampMs) / MS_PER_DAY
          )
        )
      : simDays;

  // Compare first 60% of simulation window vs last 40% to detect dormant-then-active bursts
  const dormancyCutoffMs = simStartMs + 0.6 * (simEndMs - simStartMs);
  let earlyPeriodTxns = 0;
  let latePeriodTxns = 0;
  let lateVolume = 0;

  for (const t of allTxns) {
    if (t.timestampMs < dormancyCutoffMs) {
      earlyPeriodTxns += 1;
    } else {
      latePeriodTxns += 1;
      lateVolume += t.amount;
    }
  }

  const lateBurstRatio = round4((latePeriodTxns + 0.5) / (earlyPeriodTxns + 0.5));
  const suddenActivityAfterInactivity =
    accountAgeDays >= 120 &&
    earlyPeriodTxns <= 1 &&
    latePeriodTxns >= 3 &&
    lateVolume >= 5000;

  return {
    accountAgeDays,
    daysActive,
    daysSinceLastActivity,
    earlyPeriodTxns,
    latePeriodTxns,
    lateBurstRatio,
    suddenActivityAfterInactivity,
  };
}

/**
 * Pure in-memory feature computation across all nodes in a built graph.
 */
export function computeFeaturesFromGraph(graph, options = {}) {
  const globals = precomputeGlobalGraphMetrics(graph);
  const featureRecords = [];

  for (const [accountId, node] of graph.nodesById.entries()) {
    featureRecords.push({
      accountId,
      bank: node.bank,
      accountType: node.accountType,
      graphFeatures: calculateGraphFeatures(graph, accountId, globals),
      financialFeatures: calculateFinancialFeatures(graph, accountId, options),
      timingFeatures: calculateTimingFeatures(graph, accountId, options),
      networkFeatures: calculateNetworkFeatures(graph, accountId, options),
      accountHistoryFeatures: calculateAccountHistoryFeatures(
        graph,
        accountId,
        options
      ),
    });
  }

  return featureRecords;
}

/**
 * Builds the directed graph from MongoDB Account & Transaction records (never reading Labels),
 * computes all 5 feature domains for every account, and persists them in Feature collection.
 */
export async function calculateAllFeatures(datasetId, options = {}) {
  const datasetRun = await DatasetRun.findById(datasetId).lean();
  if (!datasetRun) {
    throw new Error(`DatasetRun not found for ID: ${datasetId}`);
  }

  const graph = await buildGraphForDataset(datasetId);

  const featureOptions = {
    structuringThreshold:
      options.structuringThreshold ?? datasetRun.config.structuringThreshold,
    simulationStartDate: datasetRun.config.simulationStartDate,
    simulationEndDate: datasetRun.config.simulationEndDate,
    simulationDays: datasetRun.config.simulationDays,
    fastWindowHours: options.fastWindowHours ?? 4,
    shortWindowHours: options.shortWindowHours ?? 6,
  };

  const features = computeFeaturesFromGraph(graph, featureOptions);

  await Feature.deleteMany({ datasetId });

  const docs = features.map((f) => ({ ...f, datasetId }));
  const chunkSize = 1000;
  for (let i = 0; i < docs.length; i += chunkSize) {
    await Feature.insertMany(docs.slice(i, i + chunkSize), { ordered: true });
  }

  return {
    datasetId,
    featureCount: features.length,
    features,
  };
}
