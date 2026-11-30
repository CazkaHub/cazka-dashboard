import fs from 'fs';
import path from 'path';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react-swc';
import tailwindcss from '@tailwindcss/vite';

function localDiagnosticLogPlugin(): Plugin {
  const logDir = path.resolve(__dirname, './logs');
  const logFile = path.join(logDir, 'client-diagnostics.log');

  return {
    name: 'cazka-local-diagnostic-log',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__cazka_dev_log', (req, res) => {
        if (req.method !== 'POST') {
          res.statusCode = 405;
          res.end();
          return;
        }
        let body = '';
        req.on('data', (chunk: Buffer) => {
          body += chunk.toString('utf-8');
          if (body.length > 8192) {
            body = body.slice(0, 8192);
          }
        });
        req.on('end', () => {
          try {
            fs.mkdirSync(logDir, { recursive: true });
            const line = `${body.trim()}\n`;
            fs.appendFileSync(logFile, line, 'utf-8');
          } catch {
            // Ignore local log write errors
          }
          res.statusCode = 204;
          res.end();
        });
      });
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const proxyTarget = env.VITE_API_PROXY_TARGET || 'http://localhost:8081';

  return {
    plugins: [react(), tailwindcss(), localDiagnosticLogPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: proxyTarget,
          changeOrigin: true,
        },
      },
    },
  };
});
