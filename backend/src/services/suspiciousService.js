import { Incident } from '../models/Incident.js';

/**
 * Flags potentially repeated, spam-like, or incomplete reports for HUMAN REVIEW.
 * Never automatically deletes reports or accuses users of fraud.
 */
export const detectSuspiciousSignals = async ({
  userId,
  excludeId = null,
  title = '',
  description = '',
  category,
  isDemo = false,
}) => {
  const flags = [];
  const tenMinAgo = new Date(Date.now() - 10 * 60 * 1000);
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);

  const baseFilter = { reportedBy: userId, isDemo: Boolean(isDemo) };
  if (excludeId) baseFilter._id = { $ne: excludeId };

  const [recentCount10m, sameTitleCount1h] = await Promise.all([
    Incident.countDocuments({ ...baseFilter, createdAt: { $gte: tenMinAgo } }),
    Incident.countDocuments({
      ...baseFilter,
      createdAt: { $gte: oneHourAgo },
      title: new RegExp(`^${title.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'),
    }),
  ]);

  if (recentCount10m >= 3) {
    flags.push({
      code: 'HIGH_SUBMISSION_RATE',
      message: `${recentCount10m} other report(s) submitted from this account within the last 10 minutes. Review for possible repeated submission.`,
      severity: 'review',
    });
  }

  if (sameTitleCount1h >= 1) {
    flags.push({
      code: 'REPEATED_TITLE',
      message: 'A report with the exact same title was submitted by this account within the last hour.',
      severity: 'review',
    });
  }

  const cleanDesc = (description || '').trim();
  if (cleanDesc.length < 25) {
    flags.push({
      code: 'LOW_DETAIL',
      message: 'Description is brief; additional context or location confirmation may be helpful.',
      severity: 'info',
    });
  }

  // Detect obvious repetition (e.g., "aaaaaa" or single word repeated many times)
  if (/(.)\1{6,}/.test(cleanDesc)) {
    flags.push({
      code: 'REPEATED_CHARACTERS',
      message: 'Description contains repeated character sequences. Verify content clarity before acting.',
      severity: 'review',
    });
  }

  if (category === 'Fire' && !/fire|smoke|flame|burn|spark|short|आग|धुआं|जल|aag|dhua/i.test(`${title} ${cleanDesc}`)) {
    flags.push({
      code: 'CATEGORY_TEXT_MISMATCH',
      message: 'Selected category is Fire, but description lacks common fire/smoke keywords. Confirm category during review.',
      severity: 'info',
    });
  }

  return flags;
};
