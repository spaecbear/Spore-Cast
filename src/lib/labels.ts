import type { ContainerType, ContaminationType, EndReason, MilestoneType, Substrate } from './types';

export const CONTAINER_LABELS: Record<ContainerType, string> = {
  monotub: 'Monotub',
  shoebox: 'Shoebox tub',
  grow_bag: 'Grow bag',
  jar: 'Jar',
  bucket: 'Bucket',
  outdoor_bed: 'Outdoor bed',
};

export const SUBSTRATE_LABELS: Record<Substrate, string> = {
  coco_verm: 'Coco coir / verm',
  hardwood_sawdust: 'Hardwood sawdust',
  supplemented_hardwood: 'Supplemented hardwood',
  straw: 'Straw',
  coffee_grounds: 'Coffee grounds',
  grain: 'Grain',
  wood_chips: 'Wood chips',
};

export const MILESTONE_LABELS: Record<MilestoneType, string> = {
  first_mycelium: 'First mycelium',
  half_colonized: '50% colonized',
  fully_colonized: 'Fully colonized',
  first_pins: 'First pins',
  first_harvest: 'First harvest',
  second_flush: 'Second flush',
  batch_ended: 'Batch ended',
};

export const MILESTONE_ORDER: MilestoneType[] = [
  'first_mycelium',
  'half_colonized',
  'fully_colonized',
  'first_pins',
  'first_harvest',
  'second_flush',
  'batch_ended',
];

export const END_REASON_LABELS: Record<EndReason, string> = {
  harvested_out: 'Harvested out',
  contaminated: 'Contaminated',
  abandoned: 'Abandoned',
};

export const CONTAMINATION_LABELS: Record<ContaminationType, string> = {
  green_mold: 'Green mold',
  cobweb: 'Cobweb',
  bacterial: 'Bacterial',
  other: 'Other',
};
