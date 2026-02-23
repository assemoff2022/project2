# Best Practices: Querying Users by Role

This document outlines best practices for querying users by `role_system` and `sub_role_id` to prevent database errors and ensure maintainability.

## The Problem

Previously, we had code that used hardcoded role lists with `.in()`:

```typescript
// ❌ BAD: Hardcoded list that may include invalid enum values
.in('role_system', ['Participant', 'Closer', 'Setter', 'Assistant Technique'])
```

This caused a database error because `"Assistant Technique"` is not a valid value in the `user_role` enum. The database rejected the query with:

```
invalid input value for enum user_role: "Assistant Technique"
```

## The Solution

### Pattern 1: Filter by sub_role_id Only (Preferred)

When loading participants for a specific sub_role, simply filter by `sub_role_id`:

```typescript
// ✅ GOOD: Simple and maintainable
const { data: users } = await supabase
  .from('users')
  .select('id, first_name, last_name, email')
  .eq('sub_role_id', subRoleId)
  .order('first_name', { ascending: true });
```

**Use this when:** You want all users assigned to a specific sub_role, regardless of their system role.

### Pattern 2: Exclude Admin/Trainer Roles

When you need to exclude administrative roles:

```typescript
// ✅ GOOD: Exclude by negation instead of inclusion
const { data: users } = await supabase
  .from('users')
  .select('id, first_name, last_name, email, sub_role_id, role_system')
  .eq('sub_role_id', subRoleId)
  .neq('role_system', 'Admin')
  .neq('role_system', 'Formateur');
```

**Use this when:** You want to exclude administrative users from participant lists.

### Pattern 3: Check for Specific Admin Roles

When checking permissions or administrative access:

```typescript
// ✅ GOOD: Direct equality checks for known values
if (user.role_system === 'Admin' || user.role_system === 'Formateur') {
  // Admin/trainer logic
}

// Or for multiple roles in SQL policies:
WHERE role_system IN ('Admin', 'Manager', 'Formateur')
```

**Use this when:** You need to check if a user has specific administrative privileges.

## Why This Matters

1. **Enum Safety**: Database enums are strictly typed. Using invalid values causes query failures.
2. **Maintainability**: Excluding roles is more resilient to changes than including them.
3. **Future-Proof**: When new sub_roles are added, queries don't need updates.
4. **Separation of Concerns**: `sub_role_id` defines specific job functions, while `role_system` defines system permissions.

## Current Valid user_role Enum Values

As of the last migration:
- Admin
- Manager
- Formateur
- Senior
- Employé
- Candidate
- Closer
- Setter
- Directeur General
- Jiji
- Communité Manager
- Participant

**Note:** Always verify current enum values in the database rather than relying on documentation:

```sql
SELECT unnest(enum_range(NULL::user_role)) as role_value;
```

## Examples from Codebase

### ✅ Good Examples

**CreateQuizModal.tsx** - Simple sub_role filter:
```typescript
const { data: participantsData } = await supabase
  .from('users')
  .select('id, first_name, last_name, email')
  .eq('sub_role_id', subRole.id)
  .order('first_name', { ascending: true });
```

**GeneralQuizTab.tsx** - Excluding admin roles:
```typescript
const { data: users } = await supabase
  .from('users')
  .select('id, first_name, last_name, email, sub_role_id, role_system')
  .eq('sub_role_id', subRole.id)
  .neq('role_system', 'Admin')
  .neq('role_system', 'Formateur');
```

### ❌ Bad Examples (DO NOT USE)

```typescript
// Don't use .in() with hardcoded participant roles
.in('role_system', ['Participant', 'Closer', 'Setter', 'Assistant Technique'])

// Don't assume role values exist without verification
.eq('role_system', 'Assistant Technique')  // This value doesn't exist!
```

## Checklist When Writing User Queries

- [ ] Do I need to filter by sub_role? Use `.eq('sub_role_id', subRoleId)`
- [ ] Do I need to exclude admins? Use `.neq('role_system', 'Admin')` and `.neq('role_system', 'Formateur')`
- [ ] Am I checking permissions? Use direct equality: `user.role_system === 'Admin'`
- [ ] Am I using `.in()` with role values? Consider if exclusion (.neq) would be safer
- [ ] Did I verify the enum value exists in the database?

## Related Files

- `src/components/simulator/CreateQuizModal.tsx` - Example of Pattern 1
- `src/components/simulator/GeneralQuizTab.tsx` - Example of Pattern 2
- `src/components/simulator/CreateCMMissionModal.tsx` - Example of Pattern 1
- `supabase/migrations/*_add_*_role_*.sql` - Enum definitions

## Summary

**Golden Rule:** When loading participants by sub_role, filter by `sub_role_id` and optionally exclude admin roles with `.neq()`. Never use hardcoded inclusion lists with `.in()` for role values unless you've verified all values exist in the enum.
