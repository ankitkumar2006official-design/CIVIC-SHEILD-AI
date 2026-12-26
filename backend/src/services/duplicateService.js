import { Incident } from '../models/Incident.js';
import { compareDuplicatesWithAI } from './groqService.js';

const MAX_DISTANCE_METERS = 2500; // 2.5 km proximity radius
const TIME_WINDOW_HOURS = 72;

const haversineMeters = ([lng1, lat1], [lng2, lat2]) => {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
};

const tokenize = (text) => {
  const stop = new Set([
    'the', 'and', 'for', 'with', 'near', 'from', 'that', 'this', 'have', 'has',
    'are', 'was', 'were', 'been', 'into', 'over', 'area', 'there', 'very', 'road',
    'reported', 'report', 'please', 'help',
  ]);
  return new Set(
    (text || '')
      .toLowerCase()
      .replace(/[^\p{L}\p{M}\p{N}\s]/gu, ' ')
      .split(/\s+/)
      .filter((t) => t.length > 2 && !stop.has(t))
  );
};

const jaccardSimilarity = (aText, bText) => {
  const a = tokenize(aText);
  const b = tokenize(bText);
  if (!a.size || !b.size) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
};

/**
 * Find potentially duplicate/related reports using:
 * 1) MongoDB geospatial query ($near) when coordinates exist
 * 2) Category match
 * 3) Submission time window
 * 4) Text similarity + optional Groq AI comparison
 *
 * NEVER deletes reports automatically — only returns candidate links for admin review.
 */
export const detectPotentialDuplicates = async ({
  excludeId = null,
  title = '',
  description = '',
  category,
  coordinates = null, // [lng, lat]
  address = '',
  referenceTime = null,
  isDemo = false,
}) => {
  const refMs = referenceTime ? new Date(referenceTime).getTime() : Date.now();
  const since = new Date(refMs - TIME_WINDOW_HOURS * 60 * 60 * 1000);
  const baseFilter = {
    createdAt: { $gte: since },
    verificationStatus: { $ne: 'Rejected' },
    isDemo: Boolean(isDemo), // Never mix demo and real incidents in duplicate links
  };
  if (excludeId) {
    baseFilter._id = { $ne: excludeId };
  }

  let candidates = [];

  if (Array.isArray(coordinates) && coordinates.length === 2) {
    try {
      const geoResults = await Incident.find({
        ...baseFilter,
        coordinates: {
          $near: {
            $geometry: { type: 'Point', coordinates },
            $maxDistance: MAX_DISTANCE_METERS,
          },
        },
      })
        .limit(12)
        .select('reportId title description category coordinates address createdAt severity');

      candidates = geoResults.map((doc) => ({
        doc,
        distanceMeters:
          doc.coordinates?.coordinates?.length === 2
            ? haversineMeters(coordinates, doc.coordinates.coordinates)
            : null,
      }));
    } catch (err) {
      console.warn('[DuplicateService] Geo query fallback:', err.message);
    }
  }

  // Also check same-category recent incidents (covers reports without GPS)
  if (candidates.length < 6) {
    const existingIds = new Set(candidates.map((c) => c.doc._id.toString()));
    const textCandidates = await Incident.find({
      ...baseFilter,
      category,
    })
      .sort({ createdAt: -1 })
      .limit(10)
      .select('reportId title description category coordinates address createdAt severity');

    for (const doc of textCandidates) {
      if (existingIds.has(doc._id.toString())) continue;
      let distanceMeters = null;
      if (
        Array.isArray(coordinates) &&
        coordinates.length === 2 &&
        doc.coordinates?.coordinates?.length === 2
      ) {
        distanceMeters = haversineMeters(coordinates, doc.coordinates.coordinates);
      }
      candidates.push({ doc, distanceMeters });
    }
  }

  if (!candidates.length) {
    return [];
  }

  // Attempt AI comparison first for richer multilingual/semantic detection
  const aiMatches = await compareDuplicatesWithAI({
    newReport: { category, title, description, address },
    candidates: candidates.map(({ doc, distanceMeters }) => ({
      reportId: doc.reportId,
      category: doc.category,
      title: doc.title,
      description: doc.description,
      address: doc.address,
      distanceMeters,
      createdAt: doc.createdAt,
    })),
  });

  const aiMatchMap = new Map();
  if (aiMatches) {
    for (const m of aiMatches) {
      aiMatchMap.set(m.reportId, m);
    }
  }

  const results = [];
  for (const { doc, distanceMeters } of candidates) {
    const sameCategory = doc.category === category;
    const textSim = jaccardSimilarity(`${title} ${description}`, `${doc.title} ${doc.description}`);
    const addressSim = address && doc.address ? jaccardSimilarity(address, doc.address) : 0;

    let proximityScore = 0;
    if (distanceMeters !== null) {
      if (distanceMeters <= 250) proximityScore = 1;
      else if (distanceMeters <= 750) proximityScore = 0.75;
      else if (distanceMeters <= 1500) proximityScore = 0.45;
      else if (distanceMeters <= 2500) proximityScore = 0.25;
    }

    const heuristicScore = Number(
      Math.min(
        0.99,
        (sameCategory ? 0.3 : 0) +
          proximityScore * 0.35 +
          Math.max(textSim, addressSim) * 0.45
      ).toFixed(2)
    );

    const aiMatch = aiMatchMap.get(doc.reportId);
    const finalScore = aiMatch
      ? Number(Math.max(aiMatch.similarityScore, heuristicScore).toFixed(2))
      : heuristicScore;

    const timeDiffMinutes = doc.createdAt
      ? Math.round(Math.abs(refMs - new Date(doc.createdAt).getTime()) / 60000)
      : null;

    if (finalScore >= 0.45) {
      const matchingCharacteristics = [];
      if (sameCategory) matchingCharacteristics.push(`Same category (${category})`);
      if (distanceMeters !== null && distanceMeters <= MAX_DISTANCE_METERS) {
        matchingCharacteristics.push(`${distanceMeters}m proximity`);
      }
      if (timeDiffMinutes !== null && timeDiffMinutes <= 360) {
        matchingCharacteristics.push(`Reported within ${timeDiffMinutes < 60 ? `${timeDiffMinutes}m` : `${Math.round(timeDiffMinutes / 60)}h`}`);
      }
      if (textSim >= 0.2) matchingCharacteristics.push('Shared description keywords');
      if (addressSim >= 0.3) matchingCharacteristics.push('Matching location text');
      if (aiMatch) matchingCharacteristics.push('Semantic AI match');

      results.push({
        incidentId: doc._id,
        reportId: doc.reportId,
        similarityScore: finalScore,
        distanceMeters,
        timeDiffMinutes,
        matchingCharacteristics,
        reason: aiMatch?.reason || matchingCharacteristics.join(' • ') || 'Potential related incident',
        detectionSource: aiMatch ? 'groq' : 'heuristic',
        reviewStatus: 'pending_review',
        reviewReason: '',
      });
    }
  }

  return results.sort((a, b) => b.similarityScore - a.similarityScore).slice(0, 5);
};
