import { useCallback, useEffect, useState } from 'react';
import { Footer } from './components/Footer';
import { Navbar } from './components/Navbar';
import { AuthProvider, useAuth } from './context/AuthContext';
import { AboutPage } from './pages/AboutPage';
import { AuthPage } from './pages/AuthPage';
import { BrowsePage } from './pages/BrowsePage';
import { ContactPage } from './pages/ContactPage';
import { HomePage } from './pages/HomePage';
import { PropertyDetailPage } from './pages/PropertyDetailPage';
import { AdminDashboard } from './pages/dashboards/AdminDashboard';
import { LandlordDashboard } from './pages/dashboards/LandlordDashboard';
import { StudentDashboard } from './pages/dashboards/StudentDashboard';

function AppRoutes() {
  const { user, loading } = useAuth();
  const [locationPath, setLocationPath] = useState(
    () => window.location.pathname + window.location.search
  );

  const navigate = useCallback((to: string) => {
    window.history.pushState({}, '', to);
    setLocationPath(to);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  useEffect(() => {
    const handlePop = () => {
      setLocationPath(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, []);

  const [pathname, searchString = ''] = locationPath.split('?');
  const selectProperty = (id: number) => navigate(`/properties/${id}`);

  const isDashboard = pathname.startsWith('/dashboard');

  const renderPage = () => {
    if (pathname === '/' || pathname === '') {
      return <HomePage onNavigate={navigate} onSelectProperty={selectProperty} />;
    }
    if (pathname === '/browse') {
      return (
        <BrowsePage
          initialSearchString={searchString}
          onSelectProperty={selectProperty}
          onNavigate={navigate}
        />
      );
    }
    if (pathname.startsWith('/properties/')) {
      const id = Number(pathname.replace('/properties/', ''));
      return <PropertyDetailPage propertyId={id} onNavigate={navigate} />;
    }
    if (pathname === '/about') {
      return <AboutPage onNavigate={navigate} />;
    }
    if (pathname === '/contact') {
      return <ContactPage />;
    }
    if (pathname === '/auth') {
      return <AuthPage onNavigate={navigate} />;
    }

    if (isDashboard) {
      if (loading) {
        return (
          <div className="min-h-screen flex items-center justify-center bg-slate-50">
            <div className="text-sm font-medium text-slate-600">Loading workspace...</div>
          </div>
        );
      }
      if (!user) {
        return <AuthPage onNavigate={navigate} />;
      }
      if (pathname === '/dashboard/admin' && user.role === 'admin') {
        return <AdminDashboard onNavigate={navigate} onSelectProperty={selectProperty} />;
      }
      if (pathname === '/dashboard/landlord' && user.role === 'landlord') {
        return <LandlordDashboard onNavigate={navigate} onSelectProperty={selectProperty} />;
      }
      if (pathname === '/dashboard/student' && user.role === 'student') {
        return <StudentDashboard onNavigate={navigate} onSelectProperty={selectProperty} />;
      }

      // Role mismatch redirect to user's rightful dashboard
      if (user.role === 'admin') {
        return <AdminDashboard onNavigate={navigate} onSelectProperty={selectProperty} />;
      }
      if (user.role === 'landlord') {
        return <LandlordDashboard onNavigate={navigate} onSelectProperty={selectProperty} />;
      }
      return <StudentDashboard onNavigate={navigate} onSelectProperty={selectProperty} />;
    }

    return <HomePage onNavigate={navigate} onSelectProperty={selectProperty} />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-white">
      <Navbar currentPath={pathname} onNavigate={navigate} />
      <div className="flex-1">{renderPage()}</div>
      {!isDashboard && <Footer onNavigate={navigate} />}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
