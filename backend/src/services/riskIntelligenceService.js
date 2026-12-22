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

const roundCell = (val, step = 0.02) => (Math.round(val / step) * step).toFixed(2);

/**
 * Evaluates real stored incidents across geographic cells (~2.2 km) + categories
 * combined with latest WeatherReport observations when available.
 *
 * Responsible AI rules:
 * - A SINGLE unverified report is NEVER labelled High/Critical area risk.
 * - Always produces transparent explainability (what, why, window, missing info, reliability).
 * - Never calls statistical clustering a confirmed disaster prediction.
 */
export const evaluateCivicRiskClusters = async ({
  timeWindowDays = 7,
  includeDemo = true,
  persist = true,
} = {}) => {
  const days = Math.min(90, Math.max(1, Number(timeWindowDays) || 7));
  const since = new Date(Date.now() - days * 86400000);

  const filter = {
    createdAt: { $gte: since },
    verificationStatus: { $ne: 'Rejected' },
    mergedInto: { $eq: null },
  };
  if (!includeDemo) filter.isDemo = false;

  const [incidents, latestWeather] = await Promise.all([
    Incident.find(filter)
      .select('reportId category severity verificationStatus incidentStatus coordinates address isDemo createdAt')
      .lean(),
    WeatherReport.findOne().sort({ createdAt: -1 }).lean(),
  ]);

  const groups = new Map();
  for (const inc of incidents) {
    const hasCoords =
      Array.isArray(inc.coordinates?.coordinates) && inc.coordinates.coordinates.length === 2;
    const areaKey = hasCoords
      ? `${roundCell(inc.coordinates.coordinates[1])},${roundCell(inc.coordinates.coordinates[0])}`
      : (inc.address || 'unspecified').toLowerCase().trim().slice(0, 40);

    const clusterKey = `${inc.category}|${areaKey}`;
    if (!groups.has(clusterKey)) {
      groups.set(clusterKey, {
        clusterKey,
        category: inc.category,
        items: [],
        hasCoords,
      });
    }
    groups.get(clusterKey).items.push(inc);
  }

  const evaluations = [];
  for (const grp of groups.values()) {
    const items = grp.items;
    const reportCount = items.length;
    const verifiedCount = items.filter((i) => i.verificationStatus === 'Verified').length;
    const unverifiedCount = reportCount - verifiedCount;
    const includesDemoData = items.some((i) => i.isDemo);

    // Center coordinates (average of actual stored coordinates only)
    const coordItems = items.filter(
      (i) => Array.isArray(i.coordinates?.coordinates) && i.coordinates.coordinates.length === 2
    );
    let centerCoords = null;
    if (coordItems.length) {
      const avgLng = coordItems.reduce((s, i) => s + i.coordinates.coordinates[0], 0) / coordItems.length;
      const avgLat = coordItems.reduce((s, i) => s + i.coordinates.coordinates[1], 0) / coordItems.length;
      centerCoords = [Number(avgLng.toFixed(5)), Number(avgLat.toFixed(5))];
    }

    // Frequency + Severity + Verification reliability
    const freqScore = Math.min(40, reportCount * 15);
    const maxSevWeight = Math.max(...items.map((i) => SEVERITY_WEIGHT[i.severity] || 10));
    const verifiedBonus = Math.min(20, verifiedCount * 10);

    // Weather boost applies ONLY to flood / tree / blockage categories when live observation exists
    let weatherBoost = 0;
    const weatherRelevant = ['Flood', 'Fallen tree', 'Road blockage'].includes(grp.category);
    if (weatherRelevant && latestWeather) {
      if (latestWeather.riskEstimate?.level === 'High') weatherBoost = 18;
      else if (latestWeather.riskEstimate?.level === 'Elevated') weatherBoost = 10;
      else if (latestWeather.riskEstimate?.level === 'Moderate') weatherBoost = 4;
    }

    let rawScore = Math.min(100, Math.round(freqScore + maxSevWeight * 0.8 + verifiedBonus + weatherBoost));

    // Guardrail: never label a single unverified report as High or Critical area risk
    const singleUnverified = reportCount === 1 && verifiedCount === 0;
    if (singleUnverified) {
      rawScore = Math.min(rawScore, 39);
    }

    const riskLevel =
      rawScore >= 75 ? 'Critical' : rawScore >= 55 ? 'High' : rawScore >= 30 ? 'Moderate' : 'Low';

    const reliabilityScore = Number(
      Math.min(
        0.95,
        Math.max(0.2, 0.25 + (verifiedCount / reportCount) * 0.5 + Math.min(0.2, reportCount * 0.05))
      ).toFixed(2)
    );

    const areaLabel = items.find((i) => i.address)?.address || 'Stored coordinate cluster';
    const missingInfo = [];
    if (unverifiedCount > 0) missingInfo.push(`${unverifiedCount} contributing report(s) still awaiting verification`);
    if (!coordItems.length) missingInfo.push('No GPS coordinates attached to this cluster');
    if (weatherRelevant && !latestWeather) missingInfo.push('No recent weather observation stored');

    const reasons = [
      `${reportCount} report(s) (${verifiedCount} verified, ${unverifiedCount} unverified) in past ${days} day(s)`,
      `peak severity weight from ${items.map((i) => i.severity).join('/')}`,
    ];
    if (weatherBoost > 0) {
      reasons.push(`recent Open-Meteo rainfall indicator (${latestWeather.riskEstimate.level}, ${latestWeather.precipitationMm ?? 0} mm)`);
    }
    if (singleUnverified) {
      reasons.push('capped at Moderate because a single unverified report cannot establish area-wide danger');
    }

    evaluations.push({
      clusterKey: grp.clusterKey,
      areaLabel,
      category: grp.category,
      riskCategoryLabel: RISK_CATEGORY_MAP[grp.category] || 'Civic hazard cluster',
      riskLevel,
      riskScore: rawScore,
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
        whatDetected: `${reportCount} ${grp.category} report(s) clustered near ${areaLabel}.`,
        whyLevel: `Assigned ${riskLevel} (${rawScore}/100): ${reasons.join('; ')}.`,
        missingInfo,
        uncertaintyNote:
          'Statistical indicator derived from stored CivicShield reports. Under-reporting or simulated demo records may skew relative counts.',
      },
      reliabilityScore,
      includesDemoData,
      evaluatedAt: new Date(),
    });
  }

  evaluations.sort((a, b) => b.riskScore - a.riskScore);

  if (persist && evaluations.length > 0) {
    // Replace snapshot for this exact window & demo scope cleanly
    await RiskAssessment.deleteMany({ timeWindowDays: days, includesDemoData: includeDemo ? { $in: [true, false] } : false });
    await RiskAssessment.insertMany(evaluations);
  }

  return {
    timeWindowDays: days,
    includeDemo,
    evaluatedAt: new Date().toISOString(),
    clusters: evaluations,
    disclaimer:
      'Statistical risk indicators combine stored reports and available weather observations. NOT a confirmed disaster prediction or official evacuation alert.',
  };
};
