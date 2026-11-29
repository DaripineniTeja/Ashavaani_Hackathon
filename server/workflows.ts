export const workflowDefinitions = {
  HOUSEHOLD_VISIT: { required: ['date'], optional: ['householdCode', 'notes'] },
  MATERNAL_FOLLOW_UP: { required: ['date'], optional: ['beneficiaryName', 'notes'] },
  POSTNATAL_FOLLOW_UP: { required: ['date'], optional: ['beneficiaryName', 'notes'] },
  CHILD_HEALTH: { required: ['date'], optional: ['beneficiaryName', 'notes'] },
  IMMUNISATION_CHECK: { required: ['date'], optional: ['beneficiaryName', 'notes'] },
  NUTRITION: { required: ['date'], optional: ['beneficiaryName', 'notes'] },
  FAMILY_PLANNING_COUNSELLING: { required: ['date'], optional: ['notes'] },
  COMMUNICABLE_DISEASE_FOLLOW_UP: { required: ['date'], optional: ['notes'] },
  SCREENING: { required: ['date'], optional: ['beneficiaryName', 'notes'] },
  HEALTH_AWARENESS: { required: ['date'], optional: ['notes'] },
  REFERRAL: { required: ['date', 'destination'], optional: ['beneficiaryName', 'notes'] },
  OTHER: { required: ['notes'], optional: ['beneficiaryName', 'householdCode'] }
} as const;

export type WorkflowCategory = keyof typeof workflowDefinitions;
