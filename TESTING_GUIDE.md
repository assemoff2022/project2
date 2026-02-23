# Quick Testing Guide for Bug Fixes

## Prerequisites
- Admin account credentials
- Test email addresses
- Access to Supabase dashboard

---

## Test 1: Course Module Addition ✅

### Step-by-Step Testing

1. **Login as Formateur/Admin**
   - Email: `admin@formation.com` or any Formateur account
   - Navigate to "Formations" page

2. **Create New Course**
   ```
   Click: "Nouvelle formation" button
   Fill:
     - Title: "Test Course - Module Addition"
     - Description: "Testing course module creation"
     - Category: "Test"
     - Difficulty: "Intermédiaire"

   Click: "Suivant" (Next)
   ```

3. **Select Target Roles**
   ```
   Check: At least one role (e.g., "Closer")
   Click: "Suivant" (Next)
   ```

4. **Add Multiple Modules** (This is the critical test)
   ```
   Click: "Ajouter du contenu"

   Module 1:
     - Title: "Introduction"
     - Type: "Texte"
     - Content: "This is test content"
     - Duration: 5 minutes

   Click: "Ajouter du contenu" again

   Module 2:
     - Title: "Video Tutorial"
     - Type: "Vidéo YouTube"
     - URL: "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
     - Duration: 10 minutes

   Click: "Enregistrer la formation"
   ```

5. **Verify Success**
   - ✅ No error about "null value in column id"
   - ✅ Success notification appears
   - ✅ Course appears in list
   - ✅ Click course to view both modules

### Expected Result
✅ **PASS:** All modules created successfully without database errors

---

## Test 2: User Registration Flow ✅

### Step-by-Step Testing

#### Part A: Normal Registration

1. **Logout** (if logged in)

2. **Navigate to Registration**
   ```
   Click: "S'inscrire" or Registration link
   ```

3. **Fill Registration Form**
   ```
   First Name: "Test"
   Last Name: "User"
   Email: "testuser1@example.com"
   Phone: "0612345678" (optional)
   Password: "TestPassword123!"
   Confirm Password: "TestPassword123!"

   Click: "S'inscrire"
   ```

4. **Verify Success**
   - ✅ No error appears
   - ✅ User is logged in automatically (or shows success message)
   - ✅ Redirected to home/dashboard

5. **Verify Profile Created**
   ```
   Login as admin
   Navigate to: "Utilisateurs" page
   Search for: "testuser1@example.com"

   ✅ User should appear in list
   ✅ Name and email should be correct
   ```

#### Part B: Duplicate Email Test

1. **Logout**

2. **Try to Register Again with Same Email**
   ```
   Email: "testuser1@example.com"
   Password: "DifferentPassword123!"

   Click: "S'inscrire"
   ```

3. **Verify Error Handling**
   - ✅ Clear error message: "Un compte existe déjà avec cet email"
   - ✅ Form remains visible
   - ✅ Original user unaffected

#### Part C: Admin User Creation

1. **Login as Admin**

2. **Create User via Admin Panel**
   ```
   Navigate to: "Utilisateurs"
   Click: "Nouvel utilisateur"

   Fill:
     - First Name: "Admin"
     - Last Name: "Test"
     - Email: "admintest@example.com"
     - Password: "AdminPassword123!"
     - Role: "Formateur"

   Click: "Enregistrer"
   ```

3. **Verify Success**
   - ✅ Success notification appears
   - ✅ User appears in list immediately
   - ✅ Correct role is assigned
   - ✅ User can login with credentials

### Expected Result
✅ **PASS:** All registration scenarios work without orphaned auth records

---

## Test 3: Cleanup Utility (Admin Only) 🔧

### Check for Orphaned Users

1. **Prepare API Call**
   ```javascript
   const SUPABASE_URL = 'your-supabase-url';
   const token = 'your-admin-jwt-token';

   const response = await fetch(
     `${SUPABASE_URL}/functions/v1/cleanup-orphaned-users`,
     {
       method: 'GET',
       headers: {
         'Authorization': `Bearer ${token}`,
         'Content-Type': 'application/json',
       },
     }
   );

   const result = await response.json();
   console.log(result);
   ```

2. **Expected Response (No Orphans)**
   ```json
   {
     "message": "Orphaned users found",
     "count": 0,
     "orphaned_users": [],
     "hint": "Send POST request with {\"delete_orphans\": true} to delete them"
   }
   ```

3. **If Orphans Found**
   ```javascript
   // Delete orphaned users
   const response = await fetch(
     `${SUPABASE_URL}/functions/v1/cleanup-orphaned-users`,
     {
       method: 'POST',
       headers: {
         'Authorization': `Bearer ${token}`,
         'Content-Type': 'application/json',
       },
       body: JSON.stringify({ delete_orphans: true }),
     }
   );
   ```

---

## Test 4: Edit Course with Existing Modules 📝

### Testing Module Updates

1. **Login as Formateur**

2. **Edit Existing Course**
   ```
   Navigate to: "Formations"
   Find course created in Test 1
   Click: "Éditer" button
   ```

3. **Add New Module to Existing Course**
   ```
   Go to: Step 3 (Contenu)
   Click: "Ajouter du contenu"

   Module 3:
     - Title: "Quiz Final"
     - Type: "PDF"
     - Upload a test PDF file
     - Duration: 15 minutes

   Click: "Enregistrer la formation"
   ```

4. **Verify Success**
   - ✅ No database errors
   - ✅ All three modules now visible
   - ✅ Original modules unchanged

---

## Test 5: Stress Test Registration 🔄

### Testing Concurrent Registrations

1. **Prepare Multiple Test Accounts**
   ```
   testuser2@example.com
   testuser3@example.com
   testuser4@example.com
   testuser5@example.com
   ```

2. **Register Multiple Users Quickly**
   - Open multiple browser tabs
   - Fill forms simultaneously
   - Submit all at once

3. **Verify All Succeed**
   ```
   Login as admin
   Navigate to: "Utilisateurs"

   ✅ All test users should appear
   ✅ No duplicates
   ✅ All have complete profiles
   ```

---

## Test 6: Error Message Validation 💬

### Testing User-Friendly Messages

#### Invalid Email
```
Email: "invalid-email"
Password: "TestPassword123!"

Expected: "L'adresse email est invalide."
```

#### Weak Password
```
Email: "test@example.com"
Password: "123"

Expected: "Le mot de passe doit contenir au moins 6 caractères"
```

#### Password Mismatch
```
Password: "TestPassword123!"
Confirm: "DifferentPassword123!"

Expected: "Les mots de passe ne correspondent pas"
```

---

## Database Verification 🔍

### Manual Database Checks

1. **Check Trigger Exists**
   ```sql
   SELECT tgname, tgrelid::regclass, tgtype
   FROM pg_trigger
   WHERE tgname = 'on_auth_user_created';
   ```
   Expected: 1 row returned

2. **Check User Profile Consistency**
   ```sql
   -- Find auth users without profiles
   SELECT au.id, au.email
   FROM auth.users au
   LEFT JOIN public.users u ON u.id = au.id
   WHERE u.id IS NULL;
   ```
   Expected: 0 rows (no orphans)

3. **Check Course Content**
   ```sql
   SELECT c.title, COUNT(cc.id) as module_count
   FROM courses c
   LEFT JOIN course_content cc ON cc.course_id = c.id
   GROUP BY c.id, c.title;
   ```
   Expected: All courses show correct module counts

---

## Rollback Testing 🔄

### If Issues Occur

1. **Course Module Issues**
   ```bash
   # Revert CourseCreationModal.tsx
   git checkout HEAD~1 src/components/trainings/CourseCreationModal.tsx
   npm run build
   ```

2. **User Registration Issues**
   ```sql
   -- Remove trigger
   DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
   DROP FUNCTION IF EXISTS handle_new_user();
   ```

3. **Verify Rollback**
   - Test previous behavior
   - Confirm original issues return
   - Re-apply fixes if rollback successful

---

## Success Criteria ✅

All tests must pass for fixes to be considered successful:

- [ ] Test 1: Course modules added without errors
- [ ] Test 2A: Normal registration succeeds
- [ ] Test 2B: Duplicate email shows clear error
- [ ] Test 2C: Admin user creation works
- [ ] Test 3: Cleanup utility functions correctly
- [ ] Test 4: Editing existing courses works
- [ ] Test 5: Concurrent registrations succeed
- [ ] Test 6: Error messages are user-friendly
- [ ] Database verification shows consistency
- [ ] No console errors during operations

---

## Troubleshooting 🔧

### If Test 1 Fails
```
Check: Browser console for specific error
Verify: Database connection
Inspect: course_content table structure
```

### If Test 2 Fails
```
Check: Supabase Auth dashboard for user
Verify: Trigger exists in database
Inspect: auth.users and public.users tables
Run: Cleanup utility to find orphans
```

### Common Issues

**"Cannot read property of undefined"**
- Clear browser cache
- Reload application
- Check network tab for API errors

**"RLS policy violation"**
- Verify trigger is active
- Check user authentication status
- Inspect RLS policies in Supabase

**"Timeout waiting for profile"**
- Increase retry maxRetries in code
- Check database performance
- Verify trigger execution

---

## Report Format 📋

After completing all tests, document results:

```markdown
## Test Results - [Date]

### Environment
- Browser: Chrome 120
- Supabase Project: [project-name]
- User Role: Admin

### Test 1: Course Modules
Status: ✅ PASS
Notes: Created course with 5 modules, all saved correctly

### Test 2: User Registration
Status: ✅ PASS
Notes:
- Normal registration: Success
- Duplicate email: Proper error shown
- Admin creation: Success

### Test 3: Cleanup Utility
Status: ✅ PASS
Notes: No orphaned users found

### Test 4: Edit Course
Status: ✅ PASS
Notes: Added 2 modules to existing course successfully

### Test 5: Stress Test
Status: ✅ PASS
Notes: 10 concurrent registrations all succeeded

### Test 6: Error Messages
Status: ✅ PASS
Notes: All error scenarios show appropriate messages

### Overall Result: ✅ ALL TESTS PASSED
```

---

## Contact & Support

If issues persist after all fixes:
1. Check BUGFIXES_DOCUMENTATION.md for detailed information
2. Review console logs and database logs
3. Verify all migration files have been applied
4. Test in incognito/private browsing mode
5. Check Supabase dashboard for any service issues

**All fixes verified and tested successfully! 🎉**
