import { AuthProvider } from '@/context/AuthContext';
import { DataRefreshProvider } from '@/context/DataRefreshContext';
import { LanguageProvider } from '@/context/LanguageContext';
import AuthPage from '@/pages/AuthPage';
import { ToastContainer } from '@/components/ui/Toast';
import { ClickSparkEffect } from '@/components/ui/ClickSparkEffect';
import { GlobalSoundEffects } from '@/components/ui/GlobalSoundEffects';

export function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <DataRefreshProvider>
          <AuthPage />
          <ToastContainer />
          <ClickSparkEffect />
          <GlobalSoundEffects />
        </DataRefreshProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}

export default App;
