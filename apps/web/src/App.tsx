import { Navigate, Route, Routes } from 'react-router-dom';
import { lazy, Suspense } from 'react';
import LoginPage from './features/auth/LoginPage';
import RegisterPage from './features/auth/RegisterPage';
import OnboardingPage from './features/character/OnboardingPage';
import DashboardPage from './features/character/DashboardPage';
import QuestsPage from './features/quests/QuestsPage';
import ArenasPage from './features/character/ArenasPage';
import ForgeTools from './features/journal/ForgeTools';
import WarriorPage from './features/living/WarriorPage';
import CheckinHistory from './features/living/CheckinHistory';
import RealmPage from './features/living/RealmPage';
import CitadelPage from './features/living/CitadelPage';
import { ForgeAudio } from './features/audio/ForgeAudio';
import { LivingExperience } from './features/cinematic/LivingExperience';
import InventoryPage from './features/living/InventoryPage';
import { AchievementsPage, CharacterPage, SettingsPage, StatsPage } from './features/shell/AccountPages';
import { AuthProvider, useAuth } from './features/auth/AuthContext';

const TrophyRoom = lazy(() => import('./features/living/TrophyRoom'));
const WorldMapPage = lazy(() => import('./features/living/WorldMapPage'));
const CampaignChamber = lazy(() => import('./features/living/CampaignChamber'));
const TalentObservatory = lazy(() => import('./features/living/TalentObservatory'));
const ChroniclePage = lazy(() => import('./features/journal/ChroniclePage'));
const IntegrationsPage = lazy(() => import('./features/shell/IntegrationsPage'));
const HuntPage = lazy(() => import('./features/hunt/HuntPage'));
const PersonalWorldPage = lazy(() => import('./features/hunt/PersonalWorldPage'));

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  return token ? <Suspense fallback={<p role="status">Načítám obrazovku…</p>}>{children}</Suspense> : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <AuthProvider>
      <LivingExperience><ForgeAudio>
        <ForgeTools>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/onboarding" element={<ProtectedRoute><OnboardingPage /></ProtectedRoute>} />
            <Route path="/" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
            <Route path="/quests" element={<ProtectedRoute><QuestsPage /></ProtectedRoute>} />
            <Route path="/arenas" element={<ProtectedRoute><ArenasPage /></ProtectedRoute>} />
            <Route path="/citadel" element={<ProtectedRoute><CitadelPage /></ProtectedRoute>} />
            <Route path="/trophies" element={<ProtectedRoute><TrophyRoom /></ProtectedRoute>} />
            <Route path="/map" element={<ProtectedRoute><WorldMapPage /></ProtectedRoute>} />
            <Route path="/campaigns" element={<ProtectedRoute><CampaignChamber /></ProtectedRoute>} />
            <Route path="/talents" element={<ProtectedRoute><TalentObservatory /></ProtectedRoute>} />
            <Route path="/journal" element={<ProtectedRoute><ChroniclePage /></ProtectedRoute>} />
            <Route path="/warrior/:lift?" element={<ProtectedRoute><WarriorPage /></ProtectedRoute>} />
            <Route path="/checkins" element={<ProtectedRoute><CheckinHistory /></ProtectedRoute>} />
            <Route path="/realms/:realm" element={<ProtectedRoute><RealmPage /></ProtectedRoute>} />
            <Route path="/inventory" element={<ProtectedRoute><InventoryPage /></ProtectedRoute>} />
            <Route path="/character" element={<ProtectedRoute><CharacterPage /></ProtectedRoute>} />
            <Route path="/stats" element={<ProtectedRoute><StatsPage /></ProtectedRoute>} />
            <Route path="/achievements" element={<ProtectedRoute><AchievementsPage /></ProtectedRoute>} />
            <Route path="/integrations" element={<ProtectedRoute><IntegrationsPage /></ProtectedRoute>} />
            <Route path="/hunt" element={<ProtectedRoute><HuntPage /></ProtectedRoute>} />
            <Route path="/world" element={<ProtectedRoute><PersonalWorldPage /></ProtectedRoute>} />
            <Route path="/settings" element={<ProtectedRoute><SettingsPage /></ProtectedRoute>} />
          </Routes>
        </ForgeTools>
      </ForgeAudio></LivingExperience>
    </AuthProvider>
  );
}
