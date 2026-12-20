const MAX_ECHO_TAG_LENGTH = 40;

function boundedTag(prefix: string, value: string) {
  const tag = `${prefix}:${value}`.trim();
  if (tag.length <= MAX_ECHO_TAG_LENGTH) return tag;
  return `${tag.slice(0, MAX_ECHO_TAG_LENGTH - 1).trimEnd()}…`;
}

export function echoTripTags(trailTitle: string, stopName: string) {
  return [boundedTag("trail", trailTitle), boundedTag("stop", stopName)];
}