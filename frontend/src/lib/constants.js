export const INCIDENT_CATEGORIES = [
  'Flood',
  'Fire',
  'Road accident',
  'Road blockage',
  'Medical emergency',
  'Infrastructure damage',
  'Fallen tree',
  'Other',
];

export const FACILITY_CATEGORIES = [
  'Hospital',
  'Ambulance',
  'Fire station',
  'Police station',
  'Shelter',
  'Blood bank',
  'NGO',
  'Community centre',
];

export const OFFICIAL_HELPLINES = [
  { label: 'National Emergency', number: '112', desc: 'All-in-one emergency helpline (India)' },
  { label: 'Fire Service', number: '101', desc: 'Official fire & smoke response' },
  { label: 'Ambulance / Medical', number: '108', desc: 'Official emergency medical transport' },
  { label: 'Police', number: '100', desc: 'Law enforcement & immediate safety' },
];

export const SEVERITY_LEVELS = ['Critical', 'High', 'Medium', 'Low'];

export const VERIFICATION_STATUSES = ['Pending', 'Verified', 'Rejected'];

export const INCIDENT_STATUSES = [
  'Submitted',
  'Under Review',
  'Verified',
  'Assigned',
  'In Progress',
  'Resolved',
  'Rejected',
];

export const SEVERITY_COLORS = {
  Critical: {
    hex: '#E5484D',
    bg: 'bg-emergency-50',
    text: 'text-emergency-700',
    border: 'border-emergency-200',
    dot: 'bg-emergency-500',
  },
  High: {
    hex: '#F97316',
    bg: 'bg-orange-50',
    text: 'text-orange-700',
    border: 'border-orange-200',
    dot: 'bg-orange-500',
  },
  Medium: {
    hex: '#EAB308',
    bg: 'bg-amber-50',
    text: 'text-amber-700',
    border: 'border-amber-200',
    dot: 'bg-amber-500',
  },
  Low: {
    hex: '#3B82F6',
    bg: 'bg-blue-50',
    text: 'text-blue-700',
    border: 'border-blue-200',
    dot: 'bg-blue-500',
  },
};

export const VERIFICATION_STYLES = {
  Verified: 'bg-teal-50 text-teal-700 border-teal-200',
  Pending: 'bg-slate-100 text-slate-700 border-slate-200',
  Rejected: 'bg-emergency-50 text-emergency-700 border-emergency-200',
};

export const STATUS_STYLES = {
  Submitted: 'bg-slate-100 text-slate-700 border-slate-200',
  'Under Review': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  Verified: 'bg-teal-50 text-teal-700 border-teal-200',
  Assigned: 'bg-sky-50 text-sky-700 border-sky-200',
  'In Progress': 'bg-amber-50 text-amber-700 border-amber-200',
  Resolved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  Rejected: 'bg-emergency-50 text-emergency-700 border-emergency-200',
};

export const ASSIGNMENT_STATUS_STYLES = {
  pending: 'bg-amber-50 text-amber-700 border-amber-200',
  accepted: 'bg-sky-50 text-sky-700 border-sky-200',
  in_progress: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  arrived: 'bg-purple-50 text-purple-700 border-purple-200',
  completed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  declined: 'bg-slate-100 text-slate-600 border-slate-200',
  reassigned: 'bg-orange-50 text-orange-700 border-orange-200',
};

export const EMERGENCY_AWARENESS = [
  {
    title: 'Urban Flooding',
    tips: [
      'Avoid walking or driving through moving or knee-deep water.',
      'Stay clear of submerged electrical poles, open drains, and underpasses.',
      'Move valuables and documents to higher floors when advisories are issued.',
    ],
  },
  {
    title: 'Fire & Smoke',
    tips: [
      'Call official emergency fire services (e.g., 101 / 112 in India) immediately.',
      'Stay low beneath smoke and evacuate via stairs — never use elevators.',
      'Keep clear of storage areas or electrical panels emitting smoke.',
    ],
  },
  {
    title: 'Medical Emergencies',
    tips: [
      'Contact official ambulance services (108 / 112) first for life-threatening symptoms.',
      'Do not move severely injured persons unless immediate danger exists.',
      'Share exact landmark details to help authorised responders locate the scene.',
    ],
  },
  {
    title: 'Fallen Trees & Blockages',
    tips: [
      'Assume downed cables near fallen branches are energized and stay back.',
      'Use hazard warnings to alert approaching vehicles only from safe pavement.',
    ],
  },
];

export const SAFETY_DISCLAIMER =
  'CivicShield AI provides community intelligence and AI-assisted triage. AI assessments are preliminary and NOT a confirmation that emergency services have been dispatched. For immediate life-safety threats, contact your official local emergency number directly.';
