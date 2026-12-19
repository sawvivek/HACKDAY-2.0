import Cluster from '../models/Cluster.js';

function round2(n) {
  return Math.round(n * 100) / 100;
}

/**
 * Groups connected elevated-risk / pattern-flagged accounts into suspicious clusters.
 * Attaches clusterId onto prediction objects and optionally persists to MongoDB.
 */
export function buildSuspiciousClusters({
  graph,
  predictions,
  detectionResult,
  minClusterSize = 2,
}) {
  const predMap = new Map(predictions.map((p) => [p.accountId, p]));
  const candidateIds = new Set(
    predictions
      .filter((p) => p.flaggedForReview || p.detectedPatterns.length > 0)
      .map((p) => p.accountId)
  );

  if (candidateIds.size === 0) {
    return [];
  }

  // Build undirected adjacency among elevated candidates via direct transactions OR co-occurring findings
  const adj = new Map();
  for (const id of candidateIds) adj.set(id, new Set());

  for (const id of candidateIds) {
    const neighbors = graph.undirectedAdj.get(id);
    if (!neighbors) continue;
    for (const n of neighbors) {
      if (candidateIds.has(n)) {
        adj.get(id).add(n);
        adj.get(n).add(id);
      }
    }
  }

  for (const finding of detectionResult?.findings || []) {
    const activeMembers = finding.accountIds.filter((id) => candidateIds.has(id));
    for (let i = 1; i < activeMembers.length; i += 1) {
      adj.get(activeMembers[0]).add(activeMembers[i]);
      adj.get(activeMembers[i]).add(activeMembers[0]);
    }
  }

  const visited = new Set();
  const rawClusters = [];

  for (const seed of candidateIds) {
    if (visited.has(seed)) continue;
    const queue = [seed];
    visited.add(seed);
    const members = [];

    let head = 0;
    while (head < queue.length) {
      const curr = queue[head];
      head += 1;
      members.push(curr);

      for (const n of adj.get(curr) || []) {
        if (!visited.has(n)) {
          visited.add(n);
          queue.push(n);
        }
      }
    }

    if (members.length < minClusterSize) continue;

    const memberSet = new Set(members);
    const bankDistribution = {};
    const patternSet = new Set();
    const supportingTxnSet = new Set();

    let internalTxnsCount = 0;
    let totalAmount = 0;
    let scoreSum = 0;
    let maxScore = 0;

    const memberPreds = members
      .map((id) => predMap.get(id))
      .filter(Boolean)
      .sort((a, b) => b.riskScore - a.riskScore);

    for (const p of memberPreds) {
      bankDistribution[p.bank] = (bankDistribution[p.bank] || 0) + 1;
      for (const pat of p.detectedPatterns) patternSet.add(pat);
      for (const tid of p.supportingTransactionIds) supportingTxnSet.add(tid);
      scoreSum += p.riskScore;
      if (p.riskScore > maxScore) maxScore = p.riskScore;
    }

    // Track intra-cluster directed flows to identify entry and exit nodes
    const intraInCount = new Map(members.map((m) => [m, 0]));
    const intraOutCount = new Map(members.map((m) => [m, 0]));

    for (const m of members) {
      const outEdges = graph.outEdgesByAccount.get(m) || [];
      for (const e of outEdges) {
        if (memberSet.has(e.toAccount)) {
          internalTxnsCount += 1;
          totalAmount += e.amount;
          supportingTxnSet.add(e.transactionId);
          intraOutCount.set(m, (intraOutCount.get(m) || 0) + 1);
          intraInCount.set(e.toAccount, (intraInCount.get(e.toAccount) || 0) + 1);
        }
      }
    }

    const entryAccounts = members
      .filter((m) => (intraInCount.get(m) || 0) === 0 && (intraOutCount.get(m) || 0) > 0)
      .sort();
    const exitAccounts = members
      .filter((m) => (intraOutCount.get(m) || 0) === 0 && (intraInCount.get(m) || 0) > 0)
      .sort();

    const banksInvolved = Object.keys(bankDistribution).sort();
    const detectedPatterns = Array.from(patternSet).sort();

    rawClusters.push({
      accountIds: members.sort(),
      accountCount: members.length,
      banksInvolved,
      bankCount: banksInvolved.length,
      bankDistribution,
      transactionCount: internalTxnsCount,
      totalAmount: round2(totalAmount),
      highestRiskAccounts: memberPreds.slice(0, 5).map((p) => ({
        accountId: p.accountId,
        bank: p.bank,
        accountType: p.accountType,
        riskScore: p.riskScore,
        riskBand: p.riskBand,
      })),
      maxRiskScore: maxScore,
      avgRiskScore: round2(scoreSum / memberPreds.length),
      detectedPatterns,
      entryAccounts,
      exitAccounts,
      supportingTransactionIds: Array.from(supportingTxnSet).slice(0, 200),
      description: `Cluster of ${members.length} linked accounts across ${banksInvolved.length} banks (${detectedPatterns.join(', ') || 'elevated velocity'}) totaling $${round2(totalAmount).toLocaleString()}.`,
    });
  }

  rawClusters.sort(
    (a, b) => b.maxRiskScore - a.maxRiskScore || b.totalAmount - a.totalAmount
  );

  const clusters = rawClusters.map((c, idx) => {
    const clusterId = `CLU_${String(idx + 1).padStart(3, '0')}`;
    for (const accId of c.accountIds) {
      const pred = predMap.get(accId);
      if (pred) {
        pred.clusterId = clusterId;
      }
    }
    return {
      clusterId,
      ...c,
    };
  });

  return clusters;
}

export async function persistClusters(datasetId, clusters) {
  await Cluster.deleteMany({ datasetId });
  if (clusters.length === 0) return [];
  const docs = clusters.map((c) => ({ ...c, datasetId }));
  await Cluster.insertMany(docs, { ordered: true });
  return docs;
}
