import { Incident } from '../models/Incident.js';
import { WeatherReport } from '../models/WeatherReport.js';
import { RiskAssessment } from '../models/RiskAssessment.js';

const RISK_CATEGORY_MAP = {
  Flood: 'Flood risk',
  Fire: 'Fire incident concentration',
  'Road accident': 'Road accident hotspot',
  'Road blockage': 'Road blockage cluster',
  'Infrastructure damage': 'Infrastructure vulnerability',
  'Fallen tree': 'Weather & tree-fall hazard',
  'Medical emergency': 'Medical incident cluster',
  Other: 'General civic hazard cluster',
};

const SEVERITY_WEIGHT = { Critical: 32, High: 22, Medium: 12, Low: 6 };

export const haversineKm = ([lng1, lat1], [lng2, lat2]) => {
  const R = 6371;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

/**
 * Pure, testable DBSCAN clustering using Haversine distance on [lng, lat] pairs.
 * Groups geographically nearby incidents of the same category (no fixed grid edge effects).
 * Returns an array of clusters (each cluster is an array of incident objects).
 */
export const runDbscanClusters = (items, epsKm = 1.5, minPts = 1) => {
  const n = items.length;
  const visited = new Array(n).fill(false);
  const assigned = new Array(n).fill(false);
  const clusters = [];

  const regionQuery = (idx) => {
    const out = [];
    const cA = items[idx].coordinates.coordinates;
    for (let j = 0; j < n; j++) {
      if (items[idx].category !== items[j].category) continue;
      const dist = haversineKm(cA, items[j].coordinates.coordinates);
      if (dist <= epsKm) out.push(j);
    }
    return out;
  };

  for (let i = 0; i < n; i++) {
    if (visited[i]) continue;
    visited[i] = true;
    const neighbors = regionQuery(i);
    if (neighbors.length < minPts) continue;

    const cluster = [];
    const queue = [...neighbors];
    while (queue.length > 0) {
      const curr = queue.shift();
      if (!visited[curr]) {
        visited[curr] = true;
        const nextNeighbors = regionQuery(curr);
        if (nextNeighbors.length >= minPts) {
          for (const nn of nextNeighbors) {
            if (!queue.includes(nn)) queue.push(nn);
          }
        }
      }
      if (!assigned[curr]) {
        assigned[curr] = true;
        cluster.push(items[curr]);
      }
    }
    if (cluster.length) clusters.push(cluster);
  }
  return clusters;
};

/**
 * Pure, testable explainable risk scorer for one cluster.
 * NEVER labels a single unverified report as High/Critical area risk.
 */
export const scoreCluster = ({
  items,
  category,
  days,
  latestWeather = null,
  priorPeriodCount = 0,
  clusterId = '',
}) => {
  const reportCount = items.length;
  const verifiedCount = items.filter((i) => i.verificationStatus === 'Verified').length;
  const unverifiedCount = reportCount - verifiedCount;
  const includesDemoData = items.some((i) => i.isDemo);

  const severityDistribution = { Critical: 0, High: 0, Medium: 0, Low: 0 };
  for (const it of items) {
    if (severityDistribution[it.severity] !== undefined) severityDistribution[it.severity]++;
  }

  const timestamps = items.map((i) => new Date(i.createdAt).getTime()).filter((t) => !Number.isNaN(t));
  const firstReportedAt = timestamps.length ? new Date(Math.min(...timestamps)) : null;
  const lastReportedAt = timestamps.length ? new Date(Math.max(...timestamps)) : null;

  const coordItems = items.filter(
    (i) => Array.isArray(i.coordinates?.coordinates) && i.coordinates.coordinates.length === 2
  );
  let centerCoords = null;
  if (coordItems.length) {
    const avgLng = coordItems.reduce((s, i) => s + i.coordinates.coordinates[0], 0) / coordItems.length;
    const avgLat = coordItems.reduce((s, i) => s + i.coordinates.coordinates[1], 0) / coordItems.length;
    centerCoords = [Number(avgLng.toFixed(5)), Number(avgLat.toFixed(5))];
  }

  const scoringFactors = [];
  const freqPoints = Math.min(35, reportCount * 12);
  scoringFactors.push({
    factor: 'Incident frequency',
    points: freqPoints,
    detail: `${reportCount} report(s) within past ${days} day(s)`,
  });

  const maxSevWeight = Math.max(...items.map((i) => SEVERITY_WEIGHT[i.severity] || 10));
  const sevPoints = Math.round(maxSevWeight * 0.8);
  scoringFactors.push({
    factor: 'Peak severity weight',
    points: sevPoints,
    detail: `Highest severity recorded: ${
      severityDistribution.Critical ? 'Critical' : severityDistribution.High ? 'High' : severityDistribution.Medium ? 'Medium' : 'Low'
    }`,
  });

  const verifiedPoints = Math.min(20, verifiedCount * 10);
  scoringFactors.push({
    factor: 'Verified evidence bonus',
    points: verifiedPoints,
    detail: `${verifiedCount} verified vs ${unverifiedCount} unverified`,
  });

  let trendPoints = 0;
  let changePercent = null;
  let trendNote = 'Insufficient prior-period records for baseline comparison.';
  if (priorPeriodCount > 0) {
    changePercent = Math.round(((reportCount - priorPeriodCount) / priorPeriodCount) * 100);
    trendNote = `Compared to ${priorPeriodCount} report(s) in prior ${days}-day period (${changePercent >= 0 ? '+' : ''}${changePercent}%).`;
    if (changePercent >= 50) trendPoints = 10;
    else if (changePercent >= 20) trendPoints = 5;
  }
  scoringFactors.push({ factor: 'Frequency trend', points: trendPoints, detail: trendNote });

  let weatherPoints = 0;
  const weatherRelevant = ['Flood', 'Fallen tree', 'Road blockage'].includes(category);
  if (weatherRelevant && latestWeather) {
    if (latestWeather.riskEstimate?.level === 'High') weatherPoints = 15;
    else if (latestWeather.riskEstimate?.level === 'Elevated') weatherPoints = 9;
    else if (latestWeather.riskEstimate?.level === 'Moderate') weatherPoints = 4;
    scoringFactors.push({
      factor: 'Observed weather context',
      points: weatherPoints,
      detail: `${latestWeather.riskEstimate?.level || 'Low'} rainfall indicator (${latestWeather.precipitationMm ?? 0} mm, ${latestWeather.source})`,
    });
  }

  let rawScore = Math.min(100, freqPoints + sevPoints + verifiedPoints + trendPoints + weatherPoints);

  const singleUnverified = reportCount === 1 && verifiedCount === 0;
  if (singleUnverified) {
    rawScore = Math.min(rawScore, 39);
    scoringFactors.push({
      factor: 'Unverified safety cap',
      points: 0,
      detail: 'Capped at Moderate (39/100): a single unverified report cannot establish area-wide danger.',
    });
  }

  const riskLevel =
    rawScore >= 75 ? 'Critical' : rawScore >= 55 ? 'High' : rawScore >= 30 ? 'Moderate' : 'Low';

  const reliabilityScore = Number(
    Math.min(
      0.95,
      Math.max(0.2, 0.25 + (verifiedCount / reportCount) * 0.5 + Math.min(0.2, reportCount * 0.05))
    ).toFixed(2)
  );

  const dataSufficiency =
    verifiedCount >= 2 && reportCount >= 3 ? 'Good' : reportCount >= 2 || verifiedCount >= 1 ? 'Moderate' : 'Low';

  const areaLabel = items.find((i) => i.address)?.address || (centerCoords ? 'Stored coordinate cluster' : 'Location unavailable');
  const missingInfo = [];
  if (unverifiedCount > 0) missingInfo.push(`${unverifiedCount} contributing report(s) awaiting verification`);
  if (!coordItems.length) missingInfo.push('No GPS coordinates stored for this cluster');
  if (weatherRelevant && !latestWeather) missingInfo.push('No recent weather observation stored');
  if (priorPeriodCount === 0) missingInfo.push('No prior-period baseline records yet');

  const clusterKey = centerCoords
    ? `${category}|${centerCoords[1].toFixed(3)},${centerCoords[0].toFixed(3)}`
    : `${category}|no-gps:${areaLabel.toLowerCase().slice(0, 30)}`;

  return {
    clusterId,
    clusterKey,
    areaLabel,
    category,
    categories: [...new Set(items.map((i) => i.category))],
    riskCategoryLabel: RISK_CATEGORY_MAP[category] || 'Civic hazard cluster',
    riskLevel,
    riskScore: rawScore,
    severityDistribution,
    firstReportedAt,
    lastReportedAt,
    dataSufficiency,
    historicalComparison: {
      priorPeriodCount,
      changePercent,
      note: trendNote,
    },
    scoringFactors,
    ...(centerCoords ? { centerCoordinates: { type: 'Point', coordinates: centerCoords } } : {}),
    timeWindowDays: days,
    reportCount,
    verifiedCount,
    unverifiedCount,
    contributingReportIds: items.map((i) => i.reportId),
    weatherContext: latestWeather
      ? {
          precipitationMm: latestWeather.precipitationMm ?? null,
          riskLevel: latestWeather.riskEstimate?.level || 'Low',
          source: latestWeather.source,
          observedAt: latestWeather.observationTime,
        }
      : { precipitationMm: null, riskLevel: 'Unavailable', source: '', observedAt: null },
    explanation: {
      whatDetected: `${reportCount} ${category} report(s) grouped via DBSCAN (${coordItems.length ? 'Haversine proximity' : 'text address — no GPS'}) near ${areaLabel}.`,
      whyLevel: `Statistical score ${rawScore}/100 (${riskLevel}): ${scoringFactors.map((f) => `${f.factor} +${f.points}`).join(', ')}.`,
      missingInfo,
      uncertaintyNote:
        'Statistical indicator based on stored CivicShield reports — NOT a scientifically validated probability of disaster or official warning.',
    },
    reliabilityScore,
    includesDemoData,
    evaluatedAt: new Date(),
  };
};

export const evaluateCivicRiskClusters = async ({
  timeWindowDays = 7,
  epsKm = 1.5,
  includeDemo = true,
  persist = true,
} = {}) => {
  const days = Math.min(90, Math.max(1, Number(timeWindowDays) || 7));
  const now = Date.now();
  const since = new Date(now - days * 86400000);
  const priorSince = new Date(now - days * 2 * 86400000);

  const baseFilter = {
    verificationStatus: { $ne: 'Rejected' },
    mergedInto: { $eq: null },
  };
  if (!includeDemo) baseFilter.isDemo = false;

  const [incidents, priorIncidents, latestWeather] = await Promise.all([
    Incident.find({ ...baseFilter, createdAt: { $gte: since } })
      .select('reportId category severity verificationStatus incidentStatus coordinates address isDemo createdAt')
      .lean(),
    Incident.find({ ...baseFilter, createdAt: { $gte: priorSince, $lt: since } })
      .select('category coordinates address')
      .lean(),
    WeatherReport.findOne().sort({ createdAt: -1 }).lean(),
  ]);

  const withCoords = incidents.filter(
    (i) => Array.isArray(i.coordinates?.coordinates) && i.coordinates.coordinates.length === 2
  );
  const withoutCoords = incidents.filter(
    (i) => !Array.isArray(i.coordinates?.coordinates) || i.coordinates.coordinates.length !== 2
  );

  // Real DBSCAN clustering for GPS-tagged incidents
  const geoClusters = runDbscanClusters(withCoords, Number(epsKm) || 1.5, 1);

  // Group non-GPS incidents strictly by category + address (never inventing coordinates)
  const textGroups = new Map();
  for (const inc of withoutCoords) {
    const key = `${inc.category}|${(inc.address || 'location-unavailable').toLowerCase().trim().slice(0, 40)}`;
    if (!textGroups.has(key)) textGroups.set(key, []);
    textGroups.get(key).push(inc);
  }

  const allGroups = [...geoClusters, ...textGroups.values()];

  const evaluations = allGroups.map((items, idx) => {
    const category = items[0].category;
    const coordRef = items.find(
      (i) => Array.isArray(i.coordinates?.coordinates) && i.coordinates.coordinates.length === 2
    );
    let priorPeriodCount = 0;
    if (coordRef) {
      priorPeriodCount = priorIncidents.filter(
        (p) =>
          p.category === category &&
          Array.isArray(p.coordinates?.coordinates) &&
          p.coordinates.coordinates.length === 2 &&
          haversineKm(coordRef.coordinates.coordinates, p.coordinates.coordinates) <= (Number(epsKm) || 1.5)
      ).length;
    } else {
      const addr = (items[0].address || '').toLowerCase().trim();
      priorPeriodCount = addr
        ? priorIncidents.filter((p) => p.category === category && (p.address || '').toLowerCase().includes(addr)).length
        : 0;
    }

    return scoreCluster({
      items,
      category,
      days,
      latestWeather,
      priorPeriodCount,
      clusterId: `CL-${days}D-${String(idx + 1).padStart(2, '0')}`,
    });
  });

  evaluations.sort((a, b) => b.riskScore - a.riskScore);

  if (persist) {
    await RiskAssessment.deleteMany({
      timeWindowDays: days,
      includesDemoData: includeDemo ? { $in: [true, false] } : false,
    });
    if (evaluations.length > 0) {
      await RiskAssessment.insertMany(evaluations);
    }
  }

  return {
    algorithm: `DBSCAN (Haversine, eps=${Number(epsKm) || 1.5}km, minPts=1)`,
    timeWindowDays: days,
    includeDemo,
    evaluatedAt: new Date().toISOString(),
    clusters: evaluations,
    disclaimer:
      'Statistical risk indicators combine stored reports and available weather observations. NOT a scientifically validated disaster probability or official warning.',
  };
};
