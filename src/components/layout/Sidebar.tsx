import { NavLink } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { usePermissions } from '../../contexts/PermissionsContext';
import { useState } from 'react';
import {
  Users,
  GraduationCap,
  Briefcase,
  PlaySquare,
  ClipboardCheck,
  BookOpen,
  Database,
  UserCog,
  Menu,
  X,
} from 'lucide-react';

interface NavItem {
  to: string;
  icon: React.ElementType;
  label: string;
  moduleKey: string;
}

const navItems: NavItem[] = [
  {
    to: '/cv-database',
    icon: Database,
    label: 'Base de CV',
    moduleKey: 'cv_database',
  },
  {
    to: '/candidates',
    icon: Users,
    label: 'Candidats',
    moduleKey: 'candidates',
  },
  {
    to: '/positions',
    icon: Briefcase,
    label: 'Postes',
    moduleKey: 'positions',
  },
  {
    to: '/trainings',
    icon: GraduationCap,
    label: 'Formations',
    moduleKey: 'trainings',
  },
  {
    to: '/simulators',
    icon: PlaySquare,
    label: 'Simulateurs',
    moduleKey: 'simulators',
  },
  {
    to: '/evaluations',
    icon: ClipboardCheck,
    label: 'Évaluations',
    moduleKey: 'evaluations',
  },
  {
    to: '/wiki',
    icon: BookOpen,
    label: 'Base de connaissances',
    moduleKey: 'wiki',
  },
  {
    to: '/users',
    icon: UserCog,
    label: 'Utilisateurs',
    moduleKey: 'users',
  },
];

export function Sidebar() {
  const { user } = useAuth();
  const { canView, loading, permissions } = usePermissions();
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const visibleItems = navItems.filter((item) => {
    const hasPermission = user && !loading ? canView(item.moduleKey) : false;
    console.log(`[Sidebar] Item "${item.label}" (${item.moduleKey}):`, {
      hasUser: !!user,
      loading,
      hasPermission,
      allPermissions: permissions
    });
    return hasPermission;
  });

  return (
    <>
      <button
        onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
        className="lg:hidden fixed top-4 left-4 z-[60] p-2 bg-black text-white rounded-lg shadow-lg"
      >
        {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
      </button>

      <aside
        className={`
          ${isCollapsed ? 'w-20' : 'w-64'}
          bg-black border-r border-gray-800 min-h-screen flex flex-col
          transition-all duration-300 ease-in-out
          fixed lg:relative z-40
          ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        `}
      >
        <div className="h-[93px] px-4 border-b border-gray-800 flex justify-center items-center">
          <img
            src="/deep_closer_sans_fond_blanc.png"
            alt="Deep Closer"
            className={`${isCollapsed ? 'h-6' : 'h-8'} object-contain transition-all duration-300`}
          />
        </div>

        <div className="h-14 border-b border-gray-800 items-center justify-center hidden lg:flex">
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="text-white hover:text-gray-300 transition-colors"
            title={isCollapsed ? "Étendre le menu" : "Réduire le menu"}
          >
            <Menu className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
          {visibleItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setIsMobileMenuOpen(false)}
              className={({ isActive }) =>
                `flex items-center ${isCollapsed ? 'justify-center' : 'gap-3'}
                px-4 py-3 rounded-lg transition-all duration-200 ${
                  isActive
                    ? 'bg-white text-black shadow-lg'
                    : 'text-white hover:bg-white hover:text-black'
                }`
              }
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              {!isCollapsed && (
                <span className="font-medium text-sm">{item.label}</span>
              )}
            </NavLink>
          ))}
        </nav>
      </aside>

      {isMobileMenuOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black bg-opacity-50 z-30"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}
    </>
  );
}
