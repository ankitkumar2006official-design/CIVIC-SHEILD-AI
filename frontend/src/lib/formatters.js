export const formatDateTime = (value) => {
  if (!value) return '—';
  return new Date(value).toLocaleString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const formatRelativeTime = (value) => {
  if (!value) return '';
  const diffSec = Math.floor((Date.now() - new Date(value).getTime()) / 1000);
  if (diffSec < 60) return 'just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec < 604800) return `${Math.floor(diffSec / 86400)}d ago`;
  return new Date(value).toLocaleDateString();
};

export const formatCoords = (coordinates) => {
  const pair = coordinates?.coordinates;
  if (!Array.isArray(pair) || pair.length !== 2) return null;
  const [lng, lat] = pair;
  return `${lat.toFixed(5)}, ${lng.toFixed(5)}`;
};

export const hasValidCoords = (incident) => {
  const pair = incident?.coordinates?.coordinates;
  return (
    Array.isArray(pair) &&
    pair.length === 2 &&
    typeof pair[0] === 'number' &&
    typeof pair[1] === 'number' &&
    !Number.isNaN(pair[0]) &&
    !Number.isNaN(pair[1])
  );
};
