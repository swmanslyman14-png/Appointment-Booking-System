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
          colorPrimary: '#087f8c',
          colorInfo: '#087f8c',
          colorText: '#18324b',
          colorTextSecondary: '#52677b',
          colorBgLayout: '#f2f6f8',
          borderRadius: 12,
          controlHeight: 40,
          fontFamily: '"Segoe UI", Tahoma, Arial, sans-serif',
        },
        components: {
          Button: { primaryShadow: 'none' },
          Menu: { itemBorderRadius: 12, itemSelectedBg: '#d9f2ef', itemSelectedColor: '#075d63' },
          Table: { headerBg: '#edf5f6', headerColor: '#234157', rowHoverBg: '#f2f9f8' },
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
