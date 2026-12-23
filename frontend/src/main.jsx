import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import DisplayTvView from './views/DisplayTvView.jsx';
import { bacaKodeDisplay } from './lib/acaraOk.js';
import PembaruanVersi from './components/PembaruanVersi.jsx';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {/* ?display=<kode> -> layar TV Acara OK (wajib login) */}
    {bacaKodeDisplay() ? <DisplayTvView /> : <App />}
    <PembaruanVersi />
  </React.StrictMode>
);
