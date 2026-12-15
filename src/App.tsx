import { BrowserRouter } from 'react-router-dom';
import { AppRoutes } from './routes';
import { DialogHost } from '@/components/ui/dialogs';
import { Toaster } from '@/components/ui/toast';

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
      <DialogHost />
      <Toaster />
    </BrowserRouter>
  );
}
