export const groups = [
  { id: 'fans', name: 'Fan-shaped' },
  { id: 'lobes', name: 'Lobed' },
  { id: 'needles', name: 'Needles' },
] as const;

export const specimens = [
  {
    id: 'ginkgo', parentId: 'fans', name: 'Ginkgo', latin: 'Ginkgo biloba',
    note: 'Follow the fine veins from the stalk to the rim of the fan. They fork again and again, like the branches of a miniature tree.',
  },
  {
    id: 'palm', parentId: 'fans', name: 'Fan palm', latin: 'Chamaerops humilis',
    note: 'Look for the deep cuts between the folds. Long, narrow segments spread out from a single point at the end of the stalk.',
  },
  {
    id: 'oak', parentId: 'lobes', name: 'English oak', latin: 'Quercus robur',
    note: 'Trace the rounded lobes along the leaf edge. Each one follows a vein back to the strong central rib.',
  },
  {
    id: 'maple', parentId: 'lobes', name: 'Red maple', latin: 'Acer rubrum',
    note: 'Three broad points dominate the outline. Look closer and you can see smaller teeth along the edges of each lobe.',
  },
  {
    id: 'pine', parentId: 'needles', name: 'Scots pine', latin: 'Pinus sylvestris',
    note: 'Fine pairs of blue-green needles sweep out from the twig. Notice how the tips bend away from one another.',
  },
  {
    id: 'yew', parentId: 'needles', name: 'English yew', latin: 'Taxus baccata',
    note: 'Short, flat needles form two rows along the twig. Bright red seed coverings stand out among the dark greens.',
  },
] as const;

export type Specimen = typeof specimens[number];
export type Item =
  | { id: string; name: string; parentId?: string; latin?: undefined }
  | Specimen;

export const collection: Item[] = [
  { id: 'root', name: 'Leaves' },
  ...groups.map(group => ({ ...group, parentId: 'root' })),
  ...specimens,
];
