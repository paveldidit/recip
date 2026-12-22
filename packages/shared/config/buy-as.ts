/**
 * Parts of a product for "Einkaufen als" (decision 253): German label for the small line under a
 * shopping row ("für 2 EL Saft, Schale") and whether the amount is shown there. Order = order in
 * that line. A part not listed here is labelled with the ingredient's name.
 */
export const buyAsParts: { id: string; label: string; showAmount: boolean }[] = [
  { id: 'juice', label: 'Saft', showAmount: true },
  { id: 'zest', label: 'Schale', showAmount: false },
  { id: 'yolk', label: 'Eigelb', showAmount: true },
  { id: 'white', label: 'Eiweiß', showAmount: true },
];

/** Before the product name of an organic row: "1 Bio-Zitrone", "2 Bio-Limetten". */
export const buyAsOrganicPrefix = 'Bio-';
