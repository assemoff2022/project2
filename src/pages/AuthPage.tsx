import { LoginForm } from '../components/auth/LoginForm';

export function AuthPage() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 via-white to-blue-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center mb-4">
            <img
              src="/deep_closer_sans_fond_noir_(1).png"
              alt="Deep Closer"
              className="w-40 h-40 object-contain"
            />
          </div>
          <p className="text-gray-600">
            Plateforme de formation et gestion des talents
          </p>
        </div>

        <LoginForm />
      </div>
    </div>
  );
}
