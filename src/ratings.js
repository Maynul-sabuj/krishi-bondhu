// Look up the stars you gave an item, in the list from GET /api/ratings/mine.
export const findRating = (list, kind, id) => list?.ratings.find((r) => r.kind === kind && r.ref_id === id)?.stars;
