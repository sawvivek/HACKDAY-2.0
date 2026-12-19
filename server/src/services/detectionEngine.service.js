import { DEFAULT_DATASET_CONFIG } from '../config/constants.js';

const MS_PER_HOUR = 60 * 60 * 1000;

function round2(n) {
  return Math.round(n * 100) / 100;
}

function round4(n) {
  return Math.round(n * 10000) / 10000;
}

function clampConfidence(val) {
  return Math.max(0.1, Math.min(0.99, Math.round(val * 100) / 100));
}

function normalizeFeatureMap(featuresOrMap) {
  if (featuresOrMap instanceof Map) return featuresOrMap;
  const map = new Map();
  for (const f of featuresOrMap || []) {
    map.set(f.accountId, f);
  }
  return map;
}

/**
 * A. Fan-in / Fan-out Detector
 * Finds accounts aggregating funds from multiple incoming counterparties and rapidly
 * forwarding concentrated sums to a small set of outgoing destinations.
 */
export function detectFanInFanOut(graph, featuresOrMap, options = {}) {
  const featureMap = normalizeFeatureMap(featuresOrMap);
  const maxDwellHours = Number(options.fanInMaxDwellHours ?? 6);
  const minPassThrough = Number(options.fanInMinPassThrough ?? 0.65);
  const minIncomingAmount = Number(options.fanInMinAmount ?? 3000);
  const findings = [];

  for (const [accountId, feat] of featureMap.entries()) {
    const gf = feat.graphFeatures;
    const ff = feat.financialFeatures;
    const tf = feat.timingFeatures;
    const nf = feat.networkFeatures;

    const hasFanIn = gf.uniqueIncomingCounterparties >= 2 && gf.inDegree >= 3;
    const hasConcentratedOut =
      gf.outDegree >= 1 && gf.uniqueOutgoingCounterparties <= 4;
    const isPassThrough =
      ff.passThroughRatio >= minPassThrough && ff.passThroughRatio <= 1.25;
    const isRapid =
      tf.fastForwardingRatio >= 0.5 ||
      (tf.estimatedMedianDwellHours !== null &&
        tf.estimatedMedianDwellHours <= maxDwellHours);

    if (
      !hasFanIn ||
      !hasConcentratedOut ||
      !isPassThrough ||
      !isRapid ||
      ff.totalIncomingAmount < minIncomingAmount
    ) {
      continue;
    }

    const inEdges = graph.inEdgesByAccount.get(accountId) || [];
    const outEdges = graph.outEdgesByAccount.get(accountId) || [];
    const rapidOutEdges = outEdges.filter((e) => e.amount >= 1500);
    const activeOut = rapidOutEdges.length > 0 ? rapidOutEdges : outEdges;

    const accountSet = new Set([accountId]);
    const txnSet = new Set();
    const windowMs = maxDwellHours * MS_PER_HOUR;

    for (const outEdge of activeOut) {
      let matchedInForExit = false;
      for (const inEdge of inEdges) {
        const diff = outEdge.timestampMs - inEdge.timestampMs;
        if (diff >= 0 && diff <= windowMs && inEdge.amount >= 1000) {
          accountSet.add(inEdge.fromAccount);
          txnSet.add(inEdge.transactionId);
          matchedInForExit = true;
        }
      }
      if (matchedInForExit || outEdge.amount >= 3000) {
        accountSet.add(outEdge.toAccount);
        txnSet.add(outEdge.transactionId);
      }
    }

    if (txnSet.size < 3 || accountSet.size < 3) continue;

    const confidence = clampConfidence(
      0.55 +
        Math.min(0.2, tf.fastForwardingRatio * 0.2) +
        Math.min(0.15, (gf.uniqueIncomingCounterparties - 1) * 0.03) +
        Math.min(0.1, nf.crossBankTransactionRatio * 0.1)
    );

    findings.push({
      patternType: 'FAN_IN_FAN_OUT',
      primaryAccountId: accountId,
      accountIds: Array.from(accountSet).sort(),
      evidence: `Account ${accountId} aggregated $${ff.totalIncomingAmount.toLocaleString()} from ${gf.uniqueIncomingCounterparties} sources and forwarded ${Math.round(ff.passThroughRatio * 100)}% to ${gf.uniqueOutgoingCounterparties} destination(s) with estimated median dwell ${tf.estimatedMedianDwellHours ?? 'N/A'}h.`,
      featureValues: {
        uniqueIncomingCounterparties: gf.uniqueIncomingCounterparties,
        uniqueOutgoingCounterparties: gf.uniqueOutgoingCounterparties,
        passThroughRatio: ff.passThroughRatio,
        estimatedMedianDwellHours: tf.estimatedMedianDwellHours,
        fastForwardingRatio: tf.fastForwardingRatio,
        counterpartyDiversity: nf.counterpartyDiversity,
      },
      supportingTransactionIds: Array.from(txnSet),
      confidenceIndicator: confidence,
    });
  }

  return findings;
}

/**
 * B. Circular-Flow Detector
 * Uses bounded time-ordered DFS for cycle lengths 3..6 to avoid unrestricted enumeration.
 * Excludes low-value, multi-day friends-and-family transfers via hop-gap and amount floors.
 */
export function detectCircularFlows(graph, featuresOrMap, options = {}) {
  const minCycleLen = Number(options.minCycleLength ?? 3);
  const maxCycleLen = Number(options.maxCycleLength ?? 6);
  const maxHopGapMs = Number(options.maxCycleHopGapHours ?? 8) * MS_PER_HOUR;
  const minEdgeAmount = Number(options.minCycleEdgeAmount ?? 1000);
  const minRetentionRatio = Number(options.minCycleRetention ?? 0.6);

  const groupedByCycleNodes = new Map();

  for (const [startId, node] of graph.nodesById.entries()) {
    const outEdges = graph.outEdgesByAccount.get(startId) || [];
    if (outEdges.length === 0 || outEdges.length > 30) continue;

    let cyclesFoundForStart = 0;

    function dfs(currentId, visited, edgePath, nodePath) {
      if (cyclesFoundForStart >= 12 || edgePath.length >= maxCycleLen) return;
      const edges = graph.outEdgesByAccount.get(currentId) || [];
      if (edges.length > 30) return;

      const prevEdge = edgePath.length > 0 ? edgePath[edgePath.length - 1] : null;

      for (const edge of edges) {
        if (cyclesFoundForStart >= 12) break;
        if (edge.amount < minEdgeAmount) continue;

        if (prevEdge) {
          if (edge.timestampMs < prevEdge.timestampMs) continue;
          if (edge.timestampMs - prevEdge.timestampMs > maxHopGapMs) continue;
          if (edge.amount < prevEdge.amount * 0.6 || edge.amount > prevEdge.amount * 1.15) {
            continue;
          }
        }

        // Canonical anchor: only enumerate cycles starting from their lexicographically smallest node
        if (edge.toAccount < startId) continue;

        if (edge.toAccount === startId && edgePath.length + 1 >= minCycleLen) {
          const fullEdges = [...edgePath, edge];
          const firstAmt = fullEdges[0].amount;
          const lastAmt = edge.amount;
          const retention = firstAmt > 0 ? lastAmt / firstAmt : 0;

          if (retention >= minRetentionRatio) {
            cyclesFoundForStart += 1;
            const cycleNodes = [...nodePath];
            const canonicalKey = [...cycleNodes].sort().join('|');

            if (!groupedByCycleNodes.has(canonicalKey)) {
              groupedByCycleNodes.set(canonicalKey, {
                accountIds: Array.from(new Set(cycleNodes)).sort(),
                orderedSequence: cycleNodes,
                txnIds: new Set(),
                waveCount: 0,
                banks: new Set(),
                totalVolume: 0,
                durationsHours: [],
                retentions: [],
              });
            }
            const entry = groupedByCycleNodes.get(canonicalKey);
            entry.waveCount += 1;
            entry.durationsHours.push(
              round2(
                (edge.timestampMs - fullEdges[0].timestampMs) / MS_PER_HOUR
              )
            );
            entry.retentions.push(round4(retention));
            for (const e of fullEdges) {
              entry.txnIds.add(e.transactionId);
              entry.banks.add(e.fromBank);
              entry.banks.add(e.toBank);
              entry.totalVolume += e.amount;
            }
          }
          continue;
        }

        if (!visited.has(edge.toAccount) && edgePath.length + 1 < maxCycleLen) {
          visited.add(edge.toAccount);
          edgePath.push(edge);
          nodePath.push(edge.toAccount);

          dfs(edge.toAccount, visited, edgePath, nodePath);

          nodePath.pop();
          edgePath.pop();
          visited.delete(edge.toAccount);
        }
      }
    }

    dfs(startId, new Set([startId]), [], [startId]);
  }

  const findings = [];
  for (const entry of groupedByCycleNodes.values()) {
    const avgDuration =
      entry.durationsHours.reduce((s, d) => s + d, 0) /
      Math.max(entry.durationsHours.length, 1);
    const avgRetention =
      entry.retentions.reduce((s, r) => s + r, 0) /
      Math.max(entry.retentions.length, 1);

    const confidence = clampConfidence(
      0.6 +
        Math.min(0.15, entry.waveCount * 0.05) +
        Math.min(0.15, (entry.banks.size - 1) * 0.04) +
        Math.min(0.1, avgRetention * 0.1)
    );

    findings.push({
      patternType: 'CIRCULAR_FLOW',
      primaryAccountId: entry.orderedSequence[0],
      accountIds: entry.accountIds,
      evidence: `Observed ${entry.waveCount} time-ordered circular cycle(s) of length ${entry.orderedSequence.length} across ${entry.banks.size} banks (${entry.orderedSequence.join(' → ')} → ${entry.orderedSequence[0]}), retaining ~${Math.round(avgRetention * 100)}% of funds in ${round2(avgDuration)}h avg transit.`,
      featureValues: {
        cycleLength: entry.orderedSequence.length,
        waveCount: entry.waveCount,
        distinctBanks: entry.banks.size,
        avgCycleDurationHours: round2(avgDuration),
        avgRetentionRatio: round4(avgRetention),
        totalCycleVolume: round2(entry.totalVolume),
      },
      supportingTransactionIds: Array.from(entry.txnIds),
      confidenceIndicator: confidence,
    });
  }

  return findings;
}

/**
 * C. Layering-Chain Detector
 * Finds maximal time-respecting multi-hop chains (>= 3 edges / 4+ accounts) across >= 3 banks
 * with short inter-hop intervals and high amount retention.
 */
export function detectLayeringChains(graph, featuresOrMap, options = {}) {
  const minHops = Number(options.minChainHops ?? 3);
  const maxHops = Number(options.maxChainHops ?? 6);
  const maxGapMs = Number(options.maxLayeringGapHours ?? 4) * MS_PER_HOUR;
  const minEdgeAmount = Number(options.minChainAmount ?? 3000);
  const minBanks = Number(options.minChainBanks ?? 3);

  const maximalChains = [];

  for (const startId of graph.nodesById.keys()) {
    const startIn = graph.inEdgesByAccount.get(startId) || [];
    const startOut = graph.outEdgesByAccount.get(startId) || [];
    if (startOut.length === 0 || startOut.length > 25 || startIn.length > 25) continue;

    // Prefer chain heads that do not look like pure middle hops of an active chain within maxGapMs
    let pathsFromStart = 0;

    function dfs(currentId, visited, edgePath, nodePath) {
      if (pathsFromStart >= 20 || maximalChains.length >= 250) return;

      const edges = graph.outEdgesByAccount.get(currentId) || [];
      const prevEdge = edgePath.length > 0 ? edgePath[edgePath.length - 1] : null;
      let extended = false;

      if (edgePath.length < maxHops && edges.length <= 25) {
        for (const edge of edges) {
          if (edge.amount < minEdgeAmount) continue;
          if (visited.has(edge.toAccount)) continue;

          if (prevEdge) {
            if (edge.timestampMs < prevEdge.timestampMs) continue;
            if (edge.timestampMs - prevEdge.timestampMs > maxGapMs) continue;
            if (
              edge.amount < prevEdge.amount * 0.7 ||
              edge.amount > prevEdge.amount * 1.05
            ) {
              continue;
            }
          }

          extended = true;
          visited.add(edge.toAccount);
          edgePath.push(edge);
          nodePath.push(edge.toAccount);

          dfs(edge.toAccount, visited, edgePath, nodePath);

          nodePath.pop();
          edgePath.pop();
          visited.delete(edge.toAccount);
        }
      }

      if (!extended && edgePath.length >= minHops) {
        const banks = new Set();
        for (const e of edgePath) {
          banks.add(e.fromBank);
          banks.add(e.toBank);
        }

        if (banks.size >= minBanks) {
          pathsFromStart += 1;
          maximalChains.push({
            nodePath: [...nodePath],
            edges: [...edgePath],
            banksCount: banks.size,
          });
        }
      }
    }

    dfs(startId, new Set([startId]), [], [startId]);
  }

  // Filter out strict subchains whose entire edge sequence is contained inside a longer chain
  const edgeSigSet = maximalChains.map((c) => c.edges.map((e) => e.transactionId).join(','));
  const filteredChains = maximalChains.filter((chain, idx) => {
    const sig = edgeSigSet[idx];
    return !edgeSigSet.some((otherSig, oIdx) => oIdx !== idx && otherSig.includes(sig));
  });

  // Group repeated waves sharing the same account sequence
  const grouped = new Map();
  for (const chain of filteredChains) {
    const key = chain.nodePath.join('->');
    if (!grouped.has(key)) {
      grouped.set(key, {
        nodePath: chain.nodePath,
        accountIds: Array.from(new Set(chain.nodePath)).sort(),
        txnIds: new Set(),
        waveCount: 0,
        banks: new Set(),
        durationsHours: [],
        retentions: [],
        totalAmount: 0,
      });
    }
    const g = grouped.get(key);
    g.waveCount += 1;
    const first = chain.edges[0];
    const last = chain.edges[chain.edges.length - 1];
    g.durationsHours.push(round2((last.timestampMs - first.timestampMs) / MS_PER_HOUR));
    g.retentions.push(first.amount > 0 ? round4(last.amount / first.amount) : 0);
    for (const e of chain.edges) {
      g.txnIds.add(e.transactionId);
      g.banks.add(e.fromBank);
      g.banks.add(e.toBank);
      g.totalAmount += e.amount;
    }
  }

  const findings = [];
  for (const g of grouped.values()) {
    const avgDur =
      g.durationsHours.reduce((s, x) => s + x, 0) / Math.max(g.durationsHours.length, 1);
    const avgRet =
      g.retentions.reduce((s, x) => s + x, 0) / Math.max(g.retentions.length, 1);

    const confidence = clampConfidence(
      0.55 +
        Math.min(0.18, (g.nodePath.length - 3) * 0.06) +
        Math.min(0.15, (g.banks.size - 2) * 0.05) +
        Math.min(0.12, g.waveCount * 0.04)
    );

    findings.push({
      patternType: 'LAYERING_CHAIN',
      primaryAccountId: g.nodePath[0],
      accountIds: g.accountIds,
      evidence: `Detected ${g.waveCount} time-ordered ${g.nodePath.length - 1}-hop layering chain(s) across ${g.banks.size} banks (${g.nodePath.join(' → ')}) with ${Math.round(avgRet * 100)}% avg value retention in ${round2(avgDur)}h.`,
      featureValues: {
        hopCount: g.nodePath.length - 1,
        waveCount: g.waveCount,
        distinctBanks: g.banks.size,
        avgDurationHours: round2(avgDur),
        avgRetentionRatio: round4(avgRet),
        totalFlowAmount: round2(g.totalAmount),
      },
      supportingTransactionIds: Array.from(g.txnIds),
      confidenceIndicator: confidence,
    });
  }

  return findings;
}

/**
 * D. Structuring Detector
 * Detects repeated threshold-adjacent transfers clustered in short burst windows
 * coupled with consolidation transfers.
 */
export function detectStructuring(graph, featuresOrMap, options = {}) {
  const threshold = Number(
    options.structuringThreshold ?? DEFAULT_DATASET_CONFIG.structuringThreshold
  );
  const lowerBound = threshold * 0.8;
  const upperBound = threshold * 1.0;
  const burstWindowMs = Number(options.structuringWindowHours ?? 12) * MS_PER_HOUR;

  const smurfTxnsBySender = new Map();
  const smurfTxnsByReceiver = new Map();

  for (const txn of graph.transactions) {
    if (txn.amount >= lowerBound && txn.amount < upperBound) {
      if (!smurfTxnsBySender.has(txn.fromAccount)) {
        smurfTxnsBySender.set(txn.fromAccount, []);
      }
      smurfTxnsBySender.get(txn.fromAccount).push(txn);

      if (!smurfTxnsByReceiver.has(txn.toAccount)) {
        smurfTxnsByReceiver.set(txn.toAccount, []);
      }
      smurfTxnsByReceiver.get(txn.toAccount).push(txn);
    }
  }

  const flaggedSmurfAccounts = new Set();
  const flaggedAggregators = new Set();
  const supportingTxns = new Set();
  const flaggedExits = new Set();

  for (const [senderId, txns] of smurfTxnsBySender.entries()) {
    if (txns.length < 2) continue;
    let hasBurst = false;
    let left = 0;
    for (let right = 0; right < txns.length; right += 1) {
      while (txns[right].timestampMs - txns[left].timestampMs > burstWindowMs) {
        left += 1;
      }
      if (right - left + 1 >= 2) {
        hasBurst = true;
        break;
      }
    }
    if (hasBurst) {
      flaggedSmurfAccounts.add(senderId);
      for (const t of txns) {
        supportingTxns.add(t.transactionId);
        if ((smurfTxnsByReceiver.get(t.toAccount)?.length || 0) >= 2) {
          flaggedAggregators.add(t.toAccount);
        }
      }
    }
  }

  for (const aggId of flaggedAggregators) {
    const inNear = smurfTxnsByReceiver.get(aggId) || [];
    const lastInTs = Math.max(...inNear.map((t) => t.timestampMs));
    const outEdges = graph.outEdgesByAccount.get(aggId) || [];

    for (const out of outEdges) {
      if (out.amount >= threshold && Math.abs(out.timestampMs - lastInTs) <= 6 * MS_PER_HOUR) {
        flaggedExits.add(out.toAccount);
        supportingTxns.add(out.transactionId);
      } else if (out.amount >= threshold * 1.1) {
        flaggedExits.add(out.toAccount);
        supportingTxns.add(out.transactionId);
      }
    }
  }

  const allAccounts = new Set([
    ...flaggedSmurfAccounts,
    ...flaggedAggregators,
    ...flaggedExits,
  ]);
  if (allAccounts.size === 0 || supportingTxns.size < 3) {
    return [];
  }

  // Group into connected structuring components
  const visited = new Set();
  const findings = [];
  const adj = new Map();
  for (const id of allAccounts) adj.set(id, new Set());

  for (const tid of supportingTxns) {
    const txn = graph.transactions.find((t) => t.transactionId === tid);
    if (txn && allAccounts.has(txn.fromAccount) && allAccounts.has(txn.toAccount)) {
      adj.get(txn.fromAccount).add(txn.toAccount);
      adj.get(txn.toAccount).add(txn.fromAccount);
    }
  }

  for (const seed of allAccounts) {
    if (visited.has(seed)) continue;
    const queue = [seed];
    visited.add(seed);
    const members = [];
    while (queue.length > 0) {
      const cur = queue.shift();
      members.push(cur);
      for (const n of adj.get(cur) || []) {
        if (!visited.has(n)) {
          visited.add(n);
          queue.push(n);
        }
      }
    }

    const memberSet = new Set(members);
    const memberTxns = Array.from(supportingTxns).filter((tid) => {
      const txn = graph.transactions.find((t) => t.transactionId === tid);
      return txn && memberSet.has(txn.fromAccount) && memberSet.has(txn.toAccount);
    });

    const nearCount = memberTxns.filter((tid) => {
      const txn = graph.transactions.find((t) => t.transactionId === tid);
      return txn && txn.amount >= lowerBound && txn.amount < upperBound;
    }).length;

    findings.push({
      patternType: 'STRUCTURING',
      primaryAccountId:
        members.find((m) => flaggedAggregators.has(m)) || members[0],
      accountIds: members.sort(),
      evidence: `Identified ${nearCount} threshold-adjacent transactions ($${round2(lowerBound).toLocaleString()}–$${round2(upperBound).toLocaleString()}) across ${members.length} linked accounts prior to consolidated forwarding.`,
      featureValues: {
        structuringThreshold: threshold,
        nearThresholdTxnCount: nearCount,
        smurfSenderCount: members.filter((m) => flaggedSmurfAccounts.has(m)).length,
        aggregatorCount: members.filter((m) => flaggedAggregators.has(m)).length,
      },
      supportingTransactionIds: memberTxns,
      confidenceIndicator: clampConfidence(0.62 + Math.min(0.3, nearCount * 0.03)),
    });
  }

  return findings;
}

/**
 * E. Dormant-Then-Active Detector
 * Flags aged accounts with minimal prior activity that suddenly receive and
 * rapidly forward substantial cross-bank sums late in the observation period.
 */
export function detectDormantActive(graph, featuresOrMap, options = {}) {
  const featureMap = normalizeFeatureMap(featuresOrMap);
  const minAccountAgeDays = Number(options.dormantMinAgeDays ?? 120);
  const maxDwellHours = Number(options.dormantMaxDwellHours ?? 4);

  const dormantNodes = new Set();
  for (const [accountId, feat] of featureMap.entries()) {
    const ah = feat.accountHistoryFeatures;
    const ff = feat.financialFeatures;
    const tf = feat.timingFeatures;

    const isAgedAndSuddenlyActive =
      ah.accountAgeDays >= minAccountAgeDays &&
      ah.suddenActivityAfterInactivity &&
      ff.totalIncomingAmount >= 5000;

    const isRapidForward =
      tf.fastForwardingRatio >= 0.5 ||
      (tf.estimatedMedianDwellHours !== null &&
        tf.estimatedMedianDwellHours <= maxDwellHours);

    if (isAgedAndSuddenlyActive && isRapidForward) {
      dormantNodes.add(accountId);
    }
  }

  if (dormantNodes.size === 0) return [];

  const participatingAccounts = new Set(dormantNodes);
  const supportingTxns = new Set();

  for (const dId of dormantNodes) {
    const inEdges = graph.inEdgesByAccount.get(dId) || [];
    const outEdges = graph.outEdgesByAccount.get(dId) || [];

    for (const e of inEdges) {
      if (e.amount >= 3000) {
        participatingAccounts.add(e.fromAccount);
        supportingTxns.add(e.transactionId);
      }
    }
    for (const e of outEdges) {
      if (e.amount >= 3000) {
        participatingAccounts.add(e.toAccount);
        supportingTxns.add(e.transactionId);
      }
    }
  }

  const maxAge = Math.max(
    ...Array.from(dormantNodes).map(
      (id) => featureMap.get(id)?.accountHistoryFeatures.accountAgeDays || 0
    )
  );

  return [
    {
      patternType: 'DORMANT_ACTIVE',
      primaryAccountId: Array.from(dormantNodes)[0],
      accountIds: Array.from(participatingAccounts).sort(),
      evidence: `Detected ${dormantNodes.size} aged account(s) (up to ${maxAge} days old) transitioning from near-zero early activity to rapid high-value pass-through bursts across ${participatingAccounts.size} connected accounts.`,
      featureValues: {
        dormantAccountsTriggered: dormantNodes.size,
        maxAccountAgeDays: maxAge,
        totalConnectedAccounts: participatingAccounts.size,
      },
      supportingTransactionIds: Array.from(supportingTxns),
      confidenceIndicator: clampConfidence(0.75 + Math.min(0.2, dormantNodes.size * 0.04)),
    },
  ];
}

/**
 * F. Cross-Bank Rapid Hopping Detector
 * Detects accounts or multi-hop sprints routing substantial value rapidly across >= 3-4 fictional banks.
 */
export function detectCrossBankHopping(graph, featuresOrMap, options = {}) {
  const featureMap = normalizeFeatureMap(featuresOrMap);
  const findings = [];

  // Look for time-ordered cross-bank rapid sprints crossing >= 4 distinct banks within 4 hours
  const sprintChains = detectLayeringChains(graph, featureMap, {
    minChainHops: 3,
    maxChainHops: 6,
    maxLayeringGapHours: 2.5,
    minChainAmount: 3000,
    minChainBanks: 4,
  });

  for (const chain of sprintChains) {
    if (chain.featureValues.avgDurationHours <= 4) {
      findings.push({
        ...chain,
        patternType: 'CROSS_BANK_HOPPING',
        evidence: `Rapid multi-institution hopping across ${chain.featureValues.distinctBanks} banks in ${chain.featureValues.avgDurationHours}h avg transit (${chain.accountIds.length} accounts).`,
      });
    }
  }

  // Fallback node-level rapid cross-bank relay detection if no sprint chain captured an account
  const coveredAccounts = new Set(findings.flatMap((f) => f.accountIds));
  for (const [accountId, feat] of featureMap.entries()) {
    if (coveredAccounts.has(accountId)) continue;
    const nf = feat.networkFeatures;
    const tf = feat.timingFeatures;
    const ff = feat.financialFeatures;

    if (
      nf.crossBankTransactionRatio >= 0.8 &&
      nf.distinctBanksInvolved >= 3 &&
      nf.timeRespectingPathParticipation >= 2 &&
      tf.fastForwardingRatio >= 0.6 &&
      ff.totalIncomingAmount + ff.totalOutgoingAmount >= 10000
    ) {
      const txns = [
        ...(graph.inEdgesByAccount.get(accountId) || []),
        ...(graph.outEdgesByAccount.get(accountId) || []),
      ];
      const peers = new Set([accountId]);
      const txnIds = [];
      for (const t of txns) {
        if (t.isCrossBank && t.amount >= 2500) {
          peers.add(t.fromAccount);
          peers.add(t.toAccount);
          txnIds.push(t.transactionId);
        }
      }
      if (txnIds.length >= 2) {
        findings.push({
          patternType: 'CROSS_BANK_HOPPING',
          primaryAccountId: accountId,
          accountIds: Array.from(peers).sort(),
          evidence: `Account ${accountId} executed rapid cross-bank relay transfers (${Math.round(nf.crossBankTransactionRatio * 100)}% cross-bank across ${nf.distinctBanksInvolved} banks).`,
          featureValues: {
            crossBankTransactionRatio: nf.crossBankTransactionRatio,
            distinctBanksInvolved: nf.distinctBanksInvolved,
            timeRespectingPathParticipation: nf.timeRespectingPathParticipation,
          },
          supportingTransactionIds: txnIds,
          confidenceIndicator: 0.72,
        });
      }
    }
  }

  return findings;
}

/**
 * Runs all independent pattern detectors and compiles per-account pattern mappings.
 */
export function runPatternDetectors(graph, features, options = {}) {
  const featureMap = normalizeFeatureMap(features);

  const fanInFanOut = detectFanInFanOut(graph, featureMap, options);
  const circularFlows = detectCircularFlows(graph, featureMap, options);
  const layeringChains = detectLayeringChains(graph, featureMap, options);
  const structuring = detectStructuring(graph, featureMap, options);
  const dormantActive = detectDormantActive(graph, featureMap, options);
  const crossBankHopping = detectCrossBankHopping(graph, featureMap, options);

  const allFindings = [
    ...fanInFanOut,
    ...circularFlows,
    ...layeringChains,
    ...structuring,
    ...dormantActive,
    ...crossBankHopping,
  ];

  const accountFindingsMap = new Map();
  for (const finding of allFindings) {
    for (const accId of finding.accountIds) {
      if (!accountFindingsMap.has(accId)) {
        accountFindingsMap.set(accId, {
          patterns: new Set(),
          findings: [],
          supportingTransactionIds: new Set(),
        });
      }
      const entry = accountFindingsMap.get(accId);
      entry.patterns.add(finding.patternType);
      entry.findings.push(finding);
      for (const tid of finding.supportingTransactionIds) {
        entry.supportingTransactionIds.add(tid);
      }
    }
  }

  return {
    findings: allFindings,
    byPatternType: {
      FAN_IN_FAN_OUT: fanInFanOut,
      CIRCULAR_FLOW: circularFlows,
      LAYERING_CHAIN: layeringChains,
      STRUCTURING: structuring,
      DORMANT_ACTIVE: dormantActive,
      CROSS_BANK_HOPPING: crossBankHopping,
    },
    accountFindingsMap,
  };
}
