# User Registration Troubleshooting Guide

## 🚨 **Issue: Orphaned User Records**

### **Symptoms**

1. **Error on first registration attempt:**
   ```
   "Profile was not created by trigger after maximum retries"
   ```

2. **Error on second attempt with same email:**
   ```
   "A user with this email address has already been registered"
   ```

3. **Frontend behavior:**
   - User does NOT appear in "utilisateurs" tab
   - User DOES appear in Bolt backend/settings
   - User cannot login

---

## 🔍 **Root Cause**

### **What Happens:**

```
User Registration Flow:
┌─────────────────────────────────────────┐
│ 1. Frontend: supabase.auth.signUp()    │
└──────────────┬──────────────────────────┘
               ↓
┌─────────────────────────────────────────┐
│ 2. Auth user created in auth.users ✅   │
└──────────────┬──────────────────────────┘
               ↓
┌─────────────────────────────────────────┐
│ 3. Trigger: handle_new_user() fires     │
│    - Insert into users table            │
│    - Insert into candidates table       │
└──────────────┬──────────────────────────┘
               ↓
     ⏱️ TIMEOUT OR ERROR ❌
               ↓
┌─────────────────────────────────────────┐
│ 4. Frontend retry logic (5-10 attempts) │
│    Checks if profile exists...          │
└──────────────┬──────────────────────────┘
               ↓
     Profile still not found ❌
               ↓
┌─────────────────────────────────────────┐
│ 5. Error: "Profile was not created..."  │
└─────────────────────────────────────────┘

Result: Auth user exists, but no profile = "Orphaned User"
```

### **Why Trigger Fails:**

1. **High Database Load** - Concurrent operations slow down trigger execution
2. **Network Latency** - Delays between auth schema and public schema operations
3. **Lock Contention** - Multiple simultaneous registrations competing for locks
4. **Transaction Delays** - Complex foreign key validation takes time
5. **Resource Constraints** - Insufficient database resources during peak load

---

## ✅ **Resolution Steps**

### **Step 1: Identify Orphaned Users**

Run this SQL query in Supabase Dashboard → SQL Editor:

```sql
-- Find auth users without corresponding profiles
SELECT
  au.id,
  au.email,
  au.created_at,
  au.raw_user_meta_data->>'first_name' AS first_name,
  au.raw_user_meta_data->>'last_name' AS last_name,
  'ORPHANED - No profile' AS status
FROM auth.users au
LEFT JOIN public.users u ON au.id = u.id
WHERE u.id IS NULL
ORDER BY au.created_at DESC;
```

**Expected Output:**

If orphaned users exist, you'll see records like:
```
id                                   | email              | created_at           | status
-------------------------------------|-------------------|----------------------|--------------------
2f160440-4a8c-41e4-b718-28421e185556 | user@example.com  | 2025-12-13 15:09:04 | ORPHANED - No profile
```

If no orphaned users: `0 rows returned` ✅

---

### **Step 2: Delete Orphaned Auth Users (Recommended)**

This allows users to re-register cleanly:

```sql
-- Delete orphaned auth users
DELETE FROM auth.users
WHERE id IN (
  SELECT au.id
  FROM auth.users au
  LEFT JOIN public.users u ON au.id = u.id
  WHERE u.id IS NULL
)
RETURNING id, email;
```

**What This Does:**
- ✅ Removes auth records without profiles
- ✅ Allows users to re-register with fresh accounts
- ✅ Cleans up database inconsistencies

**Alternative: Create Profiles Manually** (Not Recommended)

Only use if users have important data associated with their auth records:

```sql
-- Manually create profile for specific orphaned user
INSERT INTO public.users (
  id,
  email,
  first_name,
  last_name,
  role_system,
  created_at
)
SELECT
  au.id,
  au.email,
  COALESCE(au.raw_user_meta_data->>'first_name', ''),
  COALESCE(au.raw_user_meta_data->>'last_name', ''),
  'Candidate'::user_role,
  NOW()
FROM auth.users au
WHERE au.id = 'USER_ID_HERE'
ON CONFLICT (id) DO NOTHING;

-- Also create candidate record
INSERT INTO public.candidates (
  user_id,
  first_name,
  last_name,
  email,
  status,
  created_at
)
SELECT
  au.id,
  COALESCE(au.raw_user_meta_data->>'first_name', ''),
  COALESCE(au.raw_user_meta_data->>'last_name', ''),
  au.email,
  'CV reçu',
  NOW()
FROM auth.users au
WHERE au.id = 'USER_ID_HERE'
ON CONFLICT (user_id) DO NOTHING;
```

---

### **Step 3: Verify Cleanup**

```sql
-- Confirm no orphaned users remain
SELECT COUNT(*) as orphaned_count
FROM auth.users au
LEFT JOIN public.users u ON au.id = u.id
WHERE u.id IS NULL;
```

**Expected:** `orphaned_count: 0` ✅

---

### **Step 4: Verify Trigger is Active**

```sql
-- Check trigger status
SELECT
  tgname AS trigger_name,
  tgenabled AS enabled,
  pg_get_triggerdef(oid) AS trigger_definition
FROM pg_trigger
WHERE tgname = 'on_auth_user_created';
```

**Expected Output:**
```
trigger_name: on_auth_user_created
enabled: O  (O = enabled, D = disabled)
trigger_definition: CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users...
```

If trigger is disabled (enabled = 'D'), enable it:

```sql
ALTER TABLE auth.users ENABLE TRIGGER on_auth_user_created;
```

---

### **Step 5: Test Registration**

1. **Clear Browser Cache** - Remove old session data
2. **Register New Test User:**
   - Use fresh email address
   - Fill all required fields
   - Wait for success message

3. **Verify User Appears:**
   - Check "utilisateurs" tab in frontend ✅
   - User should be immediately visible
   - Can login with credentials

4. **Check for Orphaned Records:**
   - Run Step 1 query again
   - Should show 0 orphaned users ✅

---

## 🛡️ **Prevention Measures**

### **1. Increased Retry Logic (Already Implemented)**

**File:** `src/contexts/AuthContext.tsx`

```typescript
// Increased from 5 to 10 retries
const maxRetries = 10;

// Increased delay from 500ms to 600ms
await new Promise((resolve) =>
  setTimeout(resolve, 600 * (retries + 1))
);
```

**Total Wait Time:** Up to ~33 seconds
- Retry 1: 600ms
- Retry 2: 1200ms
- Retry 3: 1800ms
- ...
- Retry 10: 6000ms

This gives the trigger much more time to complete successfully.

---

### **2. Trigger Exception Handling**

**Database Function:** `handle_new_user()`

The trigger includes comprehensive error handling:

```sql
EXCEPTION
  WHEN OTHERS THEN
    -- Log error but don't block auth user creation
    RAISE WARNING 'Error creating user profile for %: %', NEW.id, SQLERRM;
    RETURN NEW;
END;
```

**Benefits:**
- ✅ Auth user creation never fails
- ✅ Errors are logged for debugging
- ✅ Graceful degradation

---

### **3. Edge Function for Admin User Creation**

**File:** `supabase/functions/create-user/index.ts`

When admins create users, uses server-side Admin API:
- ✅ No session replacement
- ✅ Server-side retry logic
- ✅ Proper error handling
- ✅ Admin stays logged in

---

### **4. Cleanup Utility**

**Edge Function:** `cleanup-orphaned-users`

Regular cleanup of orphaned users:

```typescript
// List orphaned users (GET request)
const response = await fetch(
  `${SUPABASE_URL}/functions/v1/cleanup-orphaned-users`,
  {
    headers: {
      'Authorization': `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    },
  }
);

// Delete orphaned users (POST request)
const response = await fetch(
  `${SUPABASE_URL}/functions/v1/cleanup-orphaned-users`,
  {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${adminToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ delete_orphans: true }),
  }
);
```

**Recommendation:** Run weekly as maintenance task.

---

## 📊 **Monitoring & Diagnostics**

### **1. Check for Orphaned Users (Weekly)**

```sql
-- Run this query weekly
SELECT COUNT(*) as orphaned_count
FROM auth.users au
LEFT JOIN public.users u ON au.id = u.id
WHERE u.id IS NULL;
```

**Alert if:** `orphaned_count > 0`

---

### **2. Monitor Recent Registrations**

```sql
-- Check last 24 hours of registrations
SELECT
  u.email,
  u.created_at,
  u.role_system,
  'OK' as status
FROM public.users u
WHERE u.created_at > NOW() - INTERVAL '24 hours'
ORDER BY u.created_at DESC;
```

**Look for:**
- ✅ Steady registration flow
- ❌ Sudden drop in registrations (may indicate trigger issues)

---

### **3. Check Trigger Performance**

```sql
-- View recent auth user creations and their profile status
SELECT
  au.id,
  au.email,
  au.created_at as auth_created,
  u.created_at as profile_created,
  EXTRACT(EPOCH FROM (u.created_at - au.created_at)) AS delay_seconds,
  CASE
    WHEN u.id IS NULL THEN 'ORPHANED'
    WHEN EXTRACT(EPOCH FROM (u.created_at - au.created_at)) > 5 THEN 'SLOW'
    ELSE 'OK'
  END as status
FROM auth.users au
LEFT JOIN public.users u ON au.id = u.id
WHERE au.created_at > NOW() - INTERVAL '7 days'
ORDER BY au.created_at DESC;
```

**Alert if:**
- Many `SLOW` entries (delay > 5 seconds)
- Any `ORPHANED` entries

---

### **4. Database Performance Monitoring**

```sql
-- Check for slow queries
SELECT
  query,
  mean_exec_time,
  calls,
  total_exec_time
FROM pg_stat_statements
WHERE query LIKE '%handle_new_user%'
ORDER BY mean_exec_time DESC
LIMIT 10;
```

**Note:** Requires `pg_stat_statements` extension enabled.

---

### **5. Check Database Locks**

```sql
-- View current locks (run during registration issues)
SELECT
  pg_class.relname AS table_name,
  pg_locks.mode,
  pg_locks.granted,
  pg_stat_activity.query,
  pg_stat_activity.state
FROM pg_locks
JOIN pg_class ON pg_locks.relation = pg_class.oid
JOIN pg_stat_activity ON pg_locks.pid = pg_stat_activity.pid
WHERE pg_class.relname IN ('users', 'candidates', 'auth.users')
ORDER BY pg_locks.granted;
```

**Alert if:** Many `granted = false` entries indicate lock contention.

---

## 🚨 **Common Issues & Solutions**

### **Issue 1: Trigger Not Firing**

**Symptom:** All registrations create orphaned users

**Check:**
```sql
SELECT tgenabled FROM pg_trigger WHERE tgname = 'on_auth_user_created';
```

**Solution:**
```sql
ALTER TABLE auth.users ENABLE TRIGGER on_auth_user_created;
```

---

### **Issue 2: High Orphan Rate**

**Symptom:** Many registrations result in orphaned users

**Possible Causes:**
1. Database overload
2. Insufficient resources
3. Network issues

**Solutions:**
1. Upgrade database plan (more resources)
2. Optimize database indexes
3. Check Supabase status page for incidents
4. Consider implementing queue-based registration

---

### **Issue 3: Slow Trigger Execution**

**Symptom:** Profile creation takes > 5 seconds

**Diagnostic:**
```sql
-- Check table sizes
SELECT
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
FROM pg_tables
WHERE tablename IN ('users', 'candidates')
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

**Solutions:**
1. Add database indexes on frequently queried columns
2. Archive old data
3. Optimize foreign key relationships
4. Consider database vacuum

---

### **Issue 4: Users Can't Login After Registration**

**Symptom:** Registration succeeds but login fails

**Check:**
```sql
-- Verify user exists in both tables
SELECT
  au.email,
  au.email_confirmed_at,
  u.id IS NOT NULL as has_profile
FROM auth.users au
LEFT JOIN public.users u ON au.id = u.id
WHERE au.email = 'user@example.com';
```

**Possible Issues:**
- Email not confirmed (should be auto-confirmed)
- Profile doesn't exist (orphaned user)
- Incorrect password

**Solution:**
```sql
-- Force email confirmation
UPDATE auth.users
SET email_confirmed_at = NOW()
WHERE email = 'user@example.com'
AND email_confirmed_at IS NULL;
```

---

## 📚 **Related Documentation**

- **`BUGFIXES_DOCUMENTATION.md`** - Comprehensive bug fix guide
- **`ADMIN_LOGOUT_FIX.md`** - Admin user creation issue
- **`FIXES_SUMMARY.md`** - Quick reference for all fixes
- **`TESTING_GUIDE.md`** - Testing procedures

---

## 🔧 **Database Maintenance Tasks**

### **Weekly Maintenance**

```sql
-- 1. Check for orphaned users
SELECT COUNT(*) FROM auth.users au
LEFT JOIN public.users u ON au.id = u.id
WHERE u.id IS NULL;

-- 2. Clean up orphaned users (if any found)
DELETE FROM auth.users
WHERE id IN (
  SELECT au.id FROM auth.users au
  LEFT JOIN public.users u ON au.id = u.id
  WHERE u.id IS NULL
);

-- 3. Verify trigger status
SELECT tgenabled FROM pg_trigger
WHERE tgname = 'on_auth_user_created';

-- 4. Check recent registration success rate
SELECT
  COUNT(*) as total_auth_users,
  COUNT(u.id) as users_with_profiles,
  ROUND(100.0 * COUNT(u.id) / COUNT(*), 2) as success_rate
FROM auth.users au
LEFT JOIN public.users u ON au.id = u.id
WHERE au.created_at > NOW() - INTERVAL '7 days';
```

**Expected:**
- Orphaned users: 0
- Trigger enabled: O
- Success rate: > 95%

---

### **Monthly Maintenance**

```sql
-- 1. Analyze table performance
ANALYZE auth.users;
ANALYZE public.users;
ANALYZE public.candidates;

-- 2. Reindex if needed
REINDEX TABLE public.users;
REINDEX TABLE public.candidates;

-- 3. Check database bloat
SELECT
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS total_size,
  pg_size_pretty(pg_relation_size(schemaname||'.'||tablename)) AS table_size,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename) -
                 pg_relation_size(schemaname||'.'||tablename)) AS indexes_size
FROM pg_tables
WHERE tablename IN ('users', 'candidates')
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

---

## 🎯 **Success Metrics**

### **Healthy System Indicators:**

- ✅ **Orphan Rate:** < 1% of registrations
- ✅ **Profile Creation Time:** < 2 seconds average
- ✅ **Trigger Success Rate:** > 98%
- ✅ **User Can Login:** Within 5 seconds of registration
- ✅ **No Manual Interventions:** Zero manual profile creations per week

### **Warning Signs:**

- ⚠️ **Orphan Rate:** 1-5% (investigate performance)
- ⚠️ **Profile Creation Time:** 2-5 seconds (optimize queries)
- ⚠️ **Multiple Manual Fixes:** > 2 per week (system issue)

### **Critical Issues:**

- 🚨 **Orphan Rate:** > 5% (urgent database optimization needed)
- 🚨 **Trigger Disabled:** Requires immediate fix
- 🚨 **Profile Creation Time:** > 10 seconds (system overload)

---

## 🆘 **Emergency Procedures**

### **If Registration Completely Breaks:**

1. **Immediate Check:**
   ```sql
   SELECT tgenabled FROM pg_trigger WHERE tgname = 'on_auth_user_created';
   ```

2. **If Trigger Disabled:**
   ```sql
   ALTER TABLE auth.users ENABLE TRIGGER on_auth_user_created;
   ```

3. **If Trigger Missing:**
   - Restore from latest migration
   - File: `supabase/migrations/20251212184615_fix_infinite_recursion_in_policies.sql`
   - Re-apply migration via Supabase Dashboard

4. **If Database Unresponsive:**
   - Check Supabase status page
   - Check database resource usage in dashboard
   - Consider upgrading plan if consistently at limits
   - Contact Supabase support if incidents

---

## 📞 **Support Contacts**

### **Internal Escalation:**
1. Check database logs in Supabase Dashboard
2. Review Edge Function logs
3. Check frontend console errors
4. Review this troubleshooting guide

### **External Support:**
- **Supabase Support:** https://supabase.com/support
- **Supabase Status:** https://status.supabase.com
- **Community:** https://github.com/supabase/supabase/discussions

---

## ✅ **Resolution Checklist**

When resolving an orphaned user issue:

- [ ] Identified orphaned users via SQL query
- [ ] Determined root cause (timeout/trigger failure)
- [ ] Deleted orphaned auth records OR created profiles manually
- [ ] Verified no orphaned users remain
- [ ] Confirmed trigger is enabled and functional
- [ ] Tested new registration successfully
- [ ] Documented incident (date, user count, resolution)
- [ ] Updated monitoring if new patterns emerge
- [ ] Informed affected users they can re-register

---

**Last Updated:** 2025-12-13
**Status:** ✅ Active Guide
**Maintenance:** Review quarterly or after major database changes
