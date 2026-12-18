export type { Element as DiagramElement } from 'bpmn-js/lib/model/Types';

export interface ActivityDetails {
  id: string;
  type: string;
  name?: string;
}

export interface DiagramStats {
  activities: number;
  events: number;
  gateways: number;
  participants: number;
  lanes: number;
  connections: number;
}

export interface PaletteEntry {
  label: string;
  icon: string;
  type: string;
  action?: 'connect' | 'lane';
}

export const ZERO_STATS: DiagramStats = {
  activities: 0, events: 0, gateways: 0, participants: 0, lanes: 0, connections: 0
};
