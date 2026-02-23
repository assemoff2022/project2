/*
  # Add Delete Policy for Knowledge Keywords

  1. Security
    - Add policy for users with delete permission on /wiki to delete keywords
    - Only users with 'can_delete' permission on '/wiki' module can delete keywords
*/

CREATE POLICY "Users with delete permission can delete keywords"
  ON knowledge_keywords
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 
      FROM user_permissions up
      JOIN permissions p ON p.id = up.permission_id
      WHERE up.user_id = auth.uid()
        AND p.module_path = '/wiki'
        AND up.can_delete = true
    )
  );
