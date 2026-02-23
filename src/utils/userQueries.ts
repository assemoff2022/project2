/**
 * User Query Utilities
 *
 * This module provides safe, consistent patterns for querying users.
 * See BEST_PRACTICES_USER_ROLE_QUERIES.md for detailed documentation.
 */

import { SupabaseClient } from '@supabase/supabase-js';

/**
 * Loads participants for a specific sub_role, excluding admin/trainer accounts.
 *
 * @param supabase - Supabase client instance
 * @param subRoleId - The sub_role_id to filter by
 * @returns Promise with user data or error
 *
 * @example
 * const { data, error } = await loadParticipantsBySubRole(supabase, subRoleId);
 */
export async function loadParticipantsBySubRole(
  supabase: SupabaseClient,
  subRoleId: string
) {
  return await supabase
    .from('users')
    .select('id, first_name, last_name, email, sub_role_id, role_system')
    .eq('sub_role_id', subRoleId)
    .neq('role_system', 'Admin')
    .neq('role_system', 'Formateur')
    .order('first_name', { ascending: true });
}

/**
 * Loads all users for a specific sub_role (including admins/trainers if assigned).
 *
 * @param supabase - Supabase client instance
 * @param subRoleId - The sub_role_id to filter by
 * @returns Promise with user data or error
 *
 * @example
 * const { data, error } = await loadAllUsersBySubRole(supabase, subRoleId);
 */
export async function loadAllUsersBySubRole(
  supabase: SupabaseClient,
  subRoleId: string
) {
  return await supabase
    .from('users')
    .select('id, first_name, last_name, email, sub_role_id, role_system')
    .eq('sub_role_id', subRoleId)
    .order('first_name', { ascending: true });
}

/**
 * Role system values that should be excluded from participant lists.
 * These are administrative roles that typically shouldn't appear in
 * training/quiz assignment interfaces.
 */
export const ADMIN_ROLES = ['Admin', 'Formateur'] as const;

/**
 * Checks if a user has administrative privileges.
 *
 * @param roleSystem - The user's role_system value
 * @returns true if user is an admin or trainer
 */
export function isAdminRole(roleSystem: string): boolean {
  return ADMIN_ROLES.includes(roleSystem as any);
}
