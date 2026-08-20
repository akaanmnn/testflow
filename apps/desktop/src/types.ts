/** Renderer'da kullanılan API veri tipleri (shared-types ile hizalı). */
import type {
  Environment,
  Folder,
  Run,
  RunStepResult,
  Scenario,
  Step,
  TestDataSet,
} from '@testflow/shared-types';

export type { Environment, Folder, Scenario, Step, TestDataSet };

export interface RunListItem extends Run {
  scenarioName: string;
  environmentName: string | null;
  triggeredByName: string;
}

export interface RunDetail extends RunListItem {
  steps: Step[];
  stepResults: RunStepResult[];
}

export interface Member {
  id: string;
  email: string;
  name: string;
  role: 'admin' | 'member';
  createdAt: string;
}
