import { useAuth } from '../../contexts/AuthContext';
import { LogOut, User } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export function Header() {
  const { user, signOut } = useAuth();
  const navigate = useNavigate();
  const [showMenu, setShowMenu] = useState(false);

  const handleProfileClick = () => {
    setShowMenu(false);
    navigate('/settings');
  };

  const handleSignOut = async () => {
    try {
      setShowMenu(false);
      await signOut();
    } catch (error) {
      console.error('Error during sign out:', error);
    }
  };

  const getRoleBadgeColor = (role: string) => {
    const colors: Record<string, string> = {
      Admin: 'bg-red-100 text-red-700',
      Manager: 'bg-orange-100 text-orange-700',
      Formateur: 'bg-green-100 text-green-700',
      Senior: 'bg-blue-100 text-blue-700',
      Employé: 'bg-gray-100 text-gray-700',
      Candidate: 'bg-yellow-100 text-yellow-700',
    };
    return colors[role] || 'bg-gray-100 text-gray-700';
  };

  return (
    <header className="bg-black border-b border-gray-800 px-4 lg:px-6 py-4 lg:ml-0 ml-0 sticky top-0 z-50">
      <div className="flex items-center justify-between lg:justify-between">
        {/* Mobile: Navigation icon placeholder (handled by Sidebar) */}
        <div className="w-10 lg:hidden"></div>

        {/* Desktop: Welcome text */}
        <div className="hidden lg:block">
          <h2 className="text-lg lg:text-xl font-semibold text-white">
            Bienvenue, {user?.first_name} {user?.last_name}
          </h2>
          <p className="text-sm text-gray-400">
            Deep Closer - Formation & Recrutement
          </p>
        </div>

        {/* Mobile: Centered logo */}
        <div className="flex lg:hidden justify-center flex-1">
          <img
            src="/deep_closer_sans_fond_blanc.png"
            alt="Deep Closer"
            className="h-8 object-contain"
            onError={(e) => {
              const target = e.target as HTMLImageElement;
              target.src = '/deep_closer_fond_blanc_(1).png';
            }}
          />
        </div>

        {/* Profile button - circle only on mobile, full on desktop */}
        <div className="relative">
          <button
            onClick={() => setShowMenu(!showMenu)}
            className="flex items-center gap-3 px-2 lg:px-4 py-2 rounded-lg hover:bg-gray-800 transition-colors min-h-[44px] min-w-[44px]"
          >
            <div className="text-right hidden lg:block">
              <p className="text-sm font-medium text-white">
                {user?.first_name} {user?.last_name}
              </p>
              <span
                className={`inline-block text-xs px-2 py-0.5 rounded-full ${getRoleBadgeColor(
                  user?.role_system || ''
                )}`}
              >
                {user?.role_system}
              </span>
            </div>
            <div className="w-10 h-10 bg-white rounded-full flex items-center justify-center flex-shrink-0">
              <User className="w-5 h-5 text-black" />
            </div>
          </button>

          {showMenu && (
            <>
              <div
                className="fixed inset-0 z-10"
                onClick={() => setShowMenu(false)}
              />
              <div className="absolute right-0 mt-2 w-48 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-20">
                <button
                  onClick={handleProfileClick}
                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  <User className="w-4 h-4" />
                  Profil
                </button>
                <button
                  onClick={handleSignOut}
                  className="w-full flex items-center gap-2 px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  <LogOut className="w-4 h-4" />
                  Déconnexion
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
