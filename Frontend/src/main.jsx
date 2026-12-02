import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import 'bootstrap/dist/css/bootstrap.min.css';
import 'bootstrap-icons/font/bootstrap-icons.css';
import 'react-toastify/dist/ReactToastify.css';
import './index.css';
import App from './App.jsx';
import QueryProvider from './providers/QueryProvider.jsx';
import { ThemeProvider } from './context/ThemeContext.jsx';
import ToastHost from './components/common/ToastHost/ToastHost.jsx';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <QueryProvider>
      <ThemeProvider>
        <App />
        <ToastHost />
      </ThemeProvider>
    </QueryProvider>
  </StrictMode>,
)
