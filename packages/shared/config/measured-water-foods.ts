/**
 * Foods cooked in a measured amount of water (F20, decision 212): rice, couscous, quinoa, bulgur, polenta, also in
 * compounds ("Basmatireis", "Milchreis", "Risottoreis"). When a step names one of them, its water is an ingredient
 * with an amount, not a tool: "Reis in Wasser aufkochen" keeps the amount from the list. Potatoes, pasta, eggs and
 * vegetables are not in this list; their cooking water stays without an amount.
 *
 * Patterns are matched case-insensitively against the step text as shown.
 */
export const measuredWaterFoods: RegExp[] = [
  // "Reis", "Basmatireis", "des Milchreises"; not "Kreis", "Preis", "Greis", "Reisnudeln"
  /(?<!\p{L})\p{L}*(?<![kpg])reis(?:es)?(?!\p{L})/iu,
  /(?<!\p{L})\p{L}*(?:couscous|cous-cous|quinoa|bulgur|bulghur|polenta)s?(?!\p{L})/iu,
  // "rice", "basmati rice"; not "rice noodles", "rice paper", "rice vinegar"
  /(?<!\p{L})rice(?!\p{L})(?!\s+(?:noodles?|paper|vinegar|wine|flour|cakes?|milk))/iu,
];
