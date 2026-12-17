import { Navigate, Route, Routes } from 'react-router-dom';
import Home from './screens/Home.jsx';
import { Sos, SosActive, LocationScreen, MessageScreen, EmergencyScreen, QuickCall } from './screens/Sos.jsx';
import Contacts from './screens/Contacts.jsx';
import { FakeSetup, FakeCallScreen } from './screens/FakeCall.jsx';
import { SupportList, OrganizationDetail } from './screens/Support.jsx';
import { Safety, Language, Privacy, AccessSettings } from './screens/Info.jsx';
import SafetyGuide from './screens/SafetyGuide.jsx';
import SafetyAssistant from './screens/SafetyAssistant.jsx';
import AnonymousCommunity from './screens/AnonymousCommunity.jsx';
import HelplineDirectory from './screens/HelplineDirectory.jsx';

export default function PrivateRoutes() {
  const routes = [
    ['/home', Home], ['/support', SupportList], ['/support/:id', OrganizationDetail], ['/helplines', HelplineDirectory],
    ['/sos', Sos], ['/sos/active', SosActive], ['/location', LocationScreen], ['/message', MessageScreen],
    ['/emergency', EmergencyScreen], ['/quick-call', QuickCall], ['/contacts', Contacts], ['/community', AnonymousCommunity],
    ['/fake', FakeSetup], ['/call', FakeCallScreen], ['/safety', SafetyGuide], ['/assistant', SafetyAssistant],
    ['/language', Language], ['/privacy', Privacy], ['/access', AccessSettings], ['/safety/quick', Safety],
  ];
  return (
    <Routes>
      {routes.map(([path, Component]) => <Route key={path} path={path} element={<Component />} />)}
      <Route path="*" element={<Navigate to="/home" replace />} />
    </Routes>
  );
}
