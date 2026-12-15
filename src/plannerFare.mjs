// Partial quotes can contain priced components, but establish no trip total.
export function isPartialFare(fare) {
  return String(fare?.certainty || fare?.Certainty || '').toLowerCase() === 'partial'
}
