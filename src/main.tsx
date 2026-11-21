import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)

// 仅生产构建注册 Service Worker，避免开发时缓存干扰热更新
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    const workerUrl = new URL(`${import.meta.env.BASE_URL}sw.js`, document.baseURI)
    navigator.serviceWorker.register(workerUrl).catch((error) => console.warn('离线缓存注册失败：', error))
  })
}
