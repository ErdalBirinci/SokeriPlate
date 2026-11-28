import { AppProvider } from '../state/app';
import { AppWorkspace } from './AppWorkspace';

/**
 * The journal and its database layer are loaded only when the visitor opens
 * the app, so the landing page does not ship the whole product.
 */
export default function AppRoute() {
  return (
    <AppProvider>
      <AppWorkspace />
    </AppProvider>
  );
}
