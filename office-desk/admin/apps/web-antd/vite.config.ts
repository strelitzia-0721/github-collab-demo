import { loadEnv } from 'vite';
import { defineConfig } from '@vben/vite-config';

export default defineConfig(async ({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const eaToken = env.EA_API_TOKEN ?? '';

  return {
    application: {},
    vite: {
      resolve: {
        dedupe: ['vue-router'],
      },
      server: {
        proxy: {
          // Vben 自带的 Nitro Mock（保留菜单/字典等演示接口）
          '/api': {
            changeOrigin: true,
            rewrite: (path) => path.replace(/^\/api/, ''),
            target: 'http://localhost:5320/api',
            ws: true,
          },
          // Easy!Appointments 真实数据
          '/ea-api': {
            changeOrigin: true,
            rewrite: (path) => path.replace(/^\/ea-api/, ''),
            target: 'http://localhost:8080/api',
            configure: (proxy) => {
              // 浏览器自己带了 Authorization（登录后的 JWT）就透传，
              // 否则补上 EA 的服务端 API Token（用于只读数据接口）。
              proxy.on('proxyReq', (proxyReq, req) => {
                if (!req.headers.authorization) {
                  proxyReq.setHeader('Authorization', `Bearer ${eaToken}`);
                }
              });
            },
          },
        },
      },
    },
  };
});