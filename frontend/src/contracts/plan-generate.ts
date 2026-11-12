export interface PlanGenerateInput {
  name: string;
  goal: string;
  /** 周期（周），可选 */
  weeks?: number;
  /** 每天可投入小时，可选 */
  hoursPerDay?: number;
  /** 相关课程/教材，可选 */
  courses?: string;
  /** 额外说明，可选 */
  notes?: string;
}
