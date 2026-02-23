/*
  # Populate Comprehensive Role Permissions

  ## Overview
  This migration populates default permissions for all roles across all application tabs based on specific requirements.

  ## Permission Mapping
  Each tab has specific permissions (View, Create, Edit, Delete) for each role:
  
  ### Accueil (home)
  - All roles: View only
  
  ### Base de CV (cv_database)
  - Admin: Full access
  - Manager, Directeur General: View, Create, Edit
  - Formateur: View only
  - Others: No access
  
  ### Candidats (candidates)
  - Admin, Directeur General: Full access
  - Manager: Full access
  - Formateur: View, Create, Edit
  - Others: No access
  
  ### Postes (positions)
  - Admin: View, Edit, Delete
  - Manager, Directeur General: View, Edit
  - Formateur: View only
  - Others: No access
  
  ### Formations (trainings)
  - Admin: Full access
  - Manager, Directeur General: View, Create, Edit
  - Formateur: View, Create, Edit
  - All employee roles: View only
  
  ### Simulateurs (simulators)
  - Admin: Full access
  - Directeur General, Manager: View, Create, Edit
  - Formateur: Full access
  - All employee roles: View only
  
  ### Évaluations (evaluations)
  - Admin, Manager, Directeur General, Formateur: View, Edit
  - Others: No access
  
  ### Base de connaissances (wiki)
  - Admin, Manager, Directeur General: View, Create, Delete (can delete any)
  - All employee roles: View, Create (can edit/delete own)
  
  ### Utilisateurs (users)
  - Admin, Directeur General: Full access
  - Manager: View, Create, Edit
  - Others: No access
*/

-- Clear existing role_permissions
DELETE FROM role_permissions;

-- Permission IDs (from permissions table)
-- home: 23ca5f65-e767-43d3-ab4e-7ec981592a91
-- cv_database: e7bfb24b-9a83-44a4-ab3d-22540206c809
-- candidates: 39d6b0fe-c697-4ba6-b65f-1ffa67ada236
-- positions: 251cdcb0-2c1b-4e75-830f-dee7014ca967
-- trainings: 14afe01f-a67c-4fec-b542-df2197508647
-- simulators: 5ff2fbb9-0163-4940-a43a-5614803bac94
-- evaluations: fe3d51d5-85b9-4856-82cc-1eb0e8b2e599
-- wiki: 55695f17-124b-4b5e-b24c-dc1ff30613e8
-- users: fae4be90-6959-4061-8746-10f61a2c25fe

-- Role IDs (from roles table)
-- Admin: d8a02533-7ae4-4909-af44-5d9d4f147a8f
-- Manager: fcb8d94c-6e56-449f-bb3f-23305690bb2c
-- Directeur General: de6b982a-e1f8-471a-a0cb-a0cfd6d33e01
-- Closer: dd1a53f0-8be6-4253-a385-037a596c2e81
-- Communité Manager: 5fd2c0fd-e80a-41a7-a850-96529988f2c0
-- Formateur: cbb395e5-de0b-4795-b7ab-326e5e203dd8
-- Employé: 9fbe97f2-8db8-49ee-9249-3c425d41fd32
-- Assistant Technique: 8097ce39-e695-4093-902a-56fb5ceef252
-- Employé Closer: 3bcc6a1e-d4ac-43ff-b7b2-3273fb1e1232
-- Employé Communité Manager: f731e1cb-358c-4912-8573-75b07d50ea9b
-- Employé Assistant Technique: 1d5e107e-94a5-4a91-909c-2575349b0fc0

-- Admin Role - Full access to everything
INSERT INTO role_permissions (role_id, permission_id, can_view, can_create, can_edit, can_delete) VALUES
  ('d8a02533-7ae4-4909-af44-5d9d4f147a8f', '23ca5f65-e767-43d3-ab4e-7ec981592a91', true, false, false, false), -- home
  ('d8a02533-7ae4-4909-af44-5d9d4f147a8f', 'e7bfb24b-9a83-44a4-ab3d-22540206c809', true, true, true, true),     -- cv_database
  ('d8a02533-7ae4-4909-af44-5d9d4f147a8f', '39d6b0fe-c697-4ba6-b65f-1ffa67ada236', true, true, true, true),     -- candidates
  ('d8a02533-7ae4-4909-af44-5d9d4f147a8f', '251cdcb0-2c1b-4e75-830f-dee7014ca967', true, false, true, true),    -- positions
  ('d8a02533-7ae4-4909-af44-5d9d4f147a8f', '14afe01f-a67c-4fec-b542-df2197508647', true, true, true, true),     -- trainings
  ('d8a02533-7ae4-4909-af44-5d9d4f147a8f', '5ff2fbb9-0163-4940-a43a-5614803bac94', true, true, true, true),     -- simulators
  ('d8a02533-7ae4-4909-af44-5d9d4f147a8f', 'fe3d51d5-85b9-4856-82cc-1eb0e8b2e599', true, false, true, false),   -- evaluations
  ('d8a02533-7ae4-4909-af44-5d9d4f147a8f', '55695f17-124b-4b5e-b24c-dc1ff30613e8', true, true, false, true),    -- wiki
  ('d8a02533-7ae4-4909-af44-5d9d4f147a8f', 'fae4be90-6959-4061-8746-10f61a2c25fe', true, true, true, true);     -- users

-- Directeur General - Similar to Admin
INSERT INTO role_permissions (role_id, permission_id, can_view, can_create, can_edit, can_delete) VALUES
  ('de6b982a-e1f8-471a-a0cb-a0cfd6d33e01', '23ca5f65-e767-43d3-ab4e-7ec981592a91', true, false, false, false), -- home
  ('de6b982a-e1f8-471a-a0cb-a0cfd6d33e01', 'e7bfb24b-9a83-44a4-ab3d-22540206c809', true, true, true, false),    -- cv_database
  ('de6b982a-e1f8-471a-a0cb-a0cfd6d33e01', '39d6b0fe-c697-4ba6-b65f-1ffa67ada236', true, true, true, true),     -- candidates
  ('de6b982a-e1f8-471a-a0cb-a0cfd6d33e01', '251cdcb0-2c1b-4e75-830f-dee7014ca967', true, false, true, false),   -- positions
  ('de6b982a-e1f8-471a-a0cb-a0cfd6d33e01', '14afe01f-a67c-4fec-b542-df2197508647', true, true, true, false),    -- trainings
  ('de6b982a-e1f8-471a-a0cb-a0cfd6d33e01', '5ff2fbb9-0163-4940-a43a-5614803bac94', true, true, true, false),    -- simulators
  ('de6b982a-e1f8-471a-a0cb-a0cfd6d33e01', 'fe3d51d5-85b9-4856-82cc-1eb0e8b2e599', true, false, true, false),   -- evaluations
  ('de6b982a-e1f8-471a-a0cb-a0cfd6d33e01', '55695f17-124b-4b5e-b24c-dc1ff30613e8', true, true, false, true),    -- wiki
  ('de6b982a-e1f8-471a-a0cb-a0cfd6d33e01', 'fae4be90-6959-4061-8746-10f61a2c25fe', true, true, true, true);     -- users

-- Manager
INSERT INTO role_permissions (role_id, permission_id, can_view, can_create, can_edit, can_delete) VALUES
  ('fcb8d94c-6e56-449f-bb3f-23305690bb2c', '23ca5f65-e767-43d3-ab4e-7ec981592a91', true, false, false, false), -- home
  ('fcb8d94c-6e56-449f-bb3f-23305690bb2c', 'e7bfb24b-9a83-44a4-ab3d-22540206c809', true, true, true, false),    -- cv_database
  ('fcb8d94c-6e56-449f-bb3f-23305690bb2c', '39d6b0fe-c697-4ba6-b65f-1ffa67ada236', true, true, true, true),     -- candidates
  ('fcb8d94c-6e56-449f-bb3f-23305690bb2c', '251cdcb0-2c1b-4e75-830f-dee7014ca967', true, false, true, false),   -- positions
  ('fcb8d94c-6e56-449f-bb3f-23305690bb2c', '14afe01f-a67c-4fec-b542-df2197508647', true, true, true, false),    -- trainings
  ('fcb8d94c-6e56-449f-bb3f-23305690bb2c', '5ff2fbb9-0163-4940-a43a-5614803bac94', true, true, true, false),    -- simulators
  ('fcb8d94c-6e56-449f-bb3f-23305690bb2c', 'fe3d51d5-85b9-4856-82cc-1eb0e8b2e599', true, false, true, false),   -- evaluations
  ('fcb8d94c-6e56-449f-bb3f-23305690bb2c', '55695f17-124b-4b5e-b24c-dc1ff30613e8', true, true, false, true),    -- wiki
  ('fcb8d94c-6e56-449f-bb3f-23305690bb2c', 'fae4be90-6959-4061-8746-10f61a2c25fe', true, true, true, false);    -- users

-- Formateur
INSERT INTO role_permissions (role_id, permission_id, can_view, can_create, can_edit, can_delete) VALUES
  ('cbb395e5-de0b-4795-b7ab-326e5e203dd8', '23ca5f65-e767-43d3-ab4e-7ec981592a91', true, false, false, false), -- home
  ('cbb395e5-de0b-4795-b7ab-326e5e203dd8', 'e7bfb24b-9a83-44a4-ab3d-22540206c809', true, false, false, false),  -- cv_database
  ('cbb395e5-de0b-4795-b7ab-326e5e203dd8', '39d6b0fe-c697-4ba6-b65f-1ffa67ada236', true, true, true, false),    -- candidates
  ('cbb395e5-de0b-4795-b7ab-326e5e203dd8', '251cdcb0-2c1b-4e75-830f-dee7014ca967', true, false, false, false),  -- positions
  ('cbb395e5-de0b-4795-b7ab-326e5e203dd8', '14afe01f-a67c-4fec-b542-df2197508647', true, true, true, false),    -- trainings
  ('cbb395e5-de0b-4795-b7ab-326e5e203dd8', '5ff2fbb9-0163-4940-a43a-5614803bac94', true, true, true, true),     -- simulators
  ('cbb395e5-de0b-4795-b7ab-326e5e203dd8', 'fe3d51d5-85b9-4856-82cc-1eb0e8b2e599', true, false, true, false),   -- evaluations
  ('cbb395e5-de0b-4795-b7ab-326e5e203dd8', '55695f17-124b-4b5e-b24c-dc1ff30613e8', true, true, false, false);   -- wiki (can edit/delete own)

-- Closer
INSERT INTO role_permissions (role_id, permission_id, can_view, can_create, can_edit, can_delete) VALUES
  ('dd1a53f0-8be6-4253-a385-037a596c2e81', '23ca5f65-e767-43d3-ab4e-7ec981592a91', true, false, false, false), -- home
  ('dd1a53f0-8be6-4253-a385-037a596c2e81', '14afe01f-a67c-4fec-b542-df2197508647', true, false, false, false),  -- trainings
  ('dd1a53f0-8be6-4253-a385-037a596c2e81', '5ff2fbb9-0163-4940-a43a-5614803bac94', true, false, false, false),  -- simulators
  ('dd1a53f0-8be6-4253-a385-037a596c2e81', '55695f17-124b-4b5e-b24c-dc1ff30613e8', true, true, false, false);   -- wiki

-- Communité Manager
INSERT INTO role_permissions (role_id, permission_id, can_view, can_create, can_edit, can_delete) VALUES
  ('5fd2c0fd-e80a-41a7-a850-96529988f2c0', '23ca5f65-e767-43d3-ab4e-7ec981592a91', true, false, false, false), -- home
  ('5fd2c0fd-e80a-41a7-a850-96529988f2c0', '14afe01f-a67c-4fec-b542-df2197508647', true, false, false, false),  -- trainings
  ('5fd2c0fd-e80a-41a7-a850-96529988f2c0', '5ff2fbb9-0163-4940-a43a-5614803bac94', true, false, false, false),  -- simulators
  ('5fd2c0fd-e80a-41a7-a850-96529988f2c0', '55695f17-124b-4b5e-b24c-dc1ff30613e8', true, true, false, false);   -- wiki

-- Assistant Technique
INSERT INTO role_permissions (role_id, permission_id, can_view, can_create, can_edit, can_delete) VALUES
  ('8097ce39-e695-4093-902a-56fb5ceef252', '23ca5f65-e767-43d3-ab4e-7ec981592a91', true, false, false, false), -- home
  ('8097ce39-e695-4093-902a-56fb5ceef252', '14afe01f-a67c-4fec-b542-df2197508647', true, false, false, false),  -- trainings
  ('8097ce39-e695-4093-902a-56fb5ceef252', '5ff2fbb9-0163-4940-a43a-5614803bac94', true, false, false, false),  -- simulators
  ('8097ce39-e695-4093-902a-56fb5ceef252', '55695f17-124b-4b5e-b24c-dc1ff30613e8', true, true, false, false);   -- wiki

-- Employé
INSERT INTO role_permissions (role_id, permission_id, can_view, can_create, can_edit, can_delete) VALUES
  ('9fbe97f2-8db8-49ee-9249-3c425d41fd32', '23ca5f65-e767-43d3-ab4e-7ec981592a91', true, false, false, false), -- home
  ('9fbe97f2-8db8-49ee-9249-3c425d41fd32', '14afe01f-a67c-4fec-b542-df2197508647', true, false, false, false),  -- trainings
  ('9fbe97f2-8db8-49ee-9249-3c425d41fd32', '5ff2fbb9-0163-4940-a43a-5614803bac94', true, false, false, false),  -- simulators
  ('9fbe97f2-8db8-49ee-9249-3c425d41fd32', '55695f17-124b-4b5e-b24c-dc1ff30613e8', true, true, false, false);   -- wiki

-- Employé Closer
INSERT INTO role_permissions (role_id, permission_id, can_view, can_create, can_edit, can_delete) VALUES
  ('3bcc6a1e-d4ac-43ff-b7b2-3273fb1e1232', '23ca5f65-e767-43d3-ab4e-7ec981592a91', true, false, false, false), -- home
  ('3bcc6a1e-d4ac-43ff-b7b2-3273fb1e1232', '14afe01f-a67c-4fec-b542-df2197508647', true, false, false, false),  -- trainings
  ('3bcc6a1e-d4ac-43ff-b7b2-3273fb1e1232', '5ff2fbb9-0163-4940-a43a-5614803bac94', true, false, false, false),  -- simulators
  ('3bcc6a1e-d4ac-43ff-b7b2-3273fb1e1232', '55695f17-124b-4b5e-b24c-dc1ff30613e8', true, true, false, false);   -- wiki

-- Employé Communité Manager
INSERT INTO role_permissions (role_id, permission_id, can_view, can_create, can_edit, can_delete) VALUES
  ('f731e1cb-358c-4912-8573-75b07d50ea9b', '23ca5f65-e767-43d3-ab4e-7ec981592a91', true, false, false, false), -- home
  ('f731e1cb-358c-4912-8573-75b07d50ea9b', '14afe01f-a67c-4fec-b542-df2197508647', true, false, false, false),  -- trainings
  ('f731e1cb-358c-4912-8573-75b07d50ea9b', '5ff2fbb9-0163-4940-a43a-5614803bac94', true, false, false, false),  -- simulators
  ('f731e1cb-358c-4912-8573-75b07d50ea9b', '55695f17-124b-4b5e-b24c-dc1ff30613e8', true, true, false, false);   -- wiki

-- Employé Assistant Technique
INSERT INTO role_permissions (role_id, permission_id, can_view, can_create, can_edit, can_delete) VALUES
  ('1d5e107e-94a5-4a91-909c-2575349b0fc0', '23ca5f65-e767-43d3-ab4e-7ec981592a91', true, false, false, false), -- home
  ('1d5e107e-94a5-4a91-909c-2575349b0fc0', '14afe01f-a67c-4fec-b542-df2197508647', true, false, false, false),  -- trainings
  ('1d5e107e-94a5-4a91-909c-2575349b0fc0', '5ff2fbb9-0163-4940-a43a-5614803bac94', true, false, false, false),  -- simulators
  ('1d5e107e-94a5-4a91-909c-2575349b0fc0', '55695f17-124b-4b5e-b24c-dc1ff30613e8', true, true, false, false);   -- wiki
