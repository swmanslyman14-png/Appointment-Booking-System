import { App as AntApp, ConfigProvider } from 'antd';
import arEG from 'antd/locale/ar_EG';
import enUS from 'antd/locale/en_US';
import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { LanguageProvider, useLang } from './context/LanguageContext.jsx';
import './index.css';

function Root() {
  const { lang, dir } = useLang();
  return (
    <ConfigProvider direction={dir} locale={lang === 'ar' ? arEG : enUS}
      theme={{
        token: {
          colorPrimary: '#0B6E75',
          colorInfo: '#0B6E75',
          colorText: '#12263A',
          colorTextSecondary: '#52677b',
          colorBgLayout: '#F5F8F8',
          borderRadius: 10,
          controlHeight: 40,
          fontFamily: '"IBM Plex Sans Arabic", "Segoe UI", Tahoma, Arial, sans-serif',
        },
        components: {
          Button: { primaryShadow: 'none' },
          Menu: { itemBorderRadius: 10, itemSelectedBg: '#DCEFEA', itemSelectedColor: '#0B6E75' },
          Table: { headerBg: '#F5F8F8', headerColor: '#12263A', rowHoverBg: '#F5F8F8', borderColor: '#DDE6E8' },
        },
      }}>
      <AntApp>
        <AuthProvider>
          <BrowserRouter>
            <App />
          </BrowserRouter>
        </AuthProvider>
      </AntApp>
    </ConfigProvider>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <LanguageProvider>
      <Root />
    </LanguageProvider>
  </React.StrictMode>
);
