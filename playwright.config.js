// Testes automáticos do Studio Remo Game — `npm test` (relatório: `npm run test:relatorio`)
// · unidade/banco: rodam no Node (o banco é um Postgres de teste, carregado com supabase/schema.sql)
// · uso: abrem o site de verdade no Google Chrome, em tamanho de celular, de computador e de TV
// Nada aqui encosta no banco do cliente: as chamadas ao Supabase são desviadas para o banco de teste.
import { defineConfig } from "@playwright/test";

const PORTA = 5199;
const celular = { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true, deviceScaleFactor: 3 };

export default defineConfig({
  testDir: "tests",
  timeout: 45_000,
  expect: { timeout: 8_000 },
  fullyParallel: true,
  workers: 4,
  retries: 0,
  reporter: [["line"]],
  outputDir: "tests/.resultados",
  use: {
    baseURL: `http://localhost:${PORTA}`,
    channel: "chrome", // usa o Chrome já instalado no Mac (não baixa navegador)
    serviceWorkers: "block", // o desvio do banco precisa ver todas as chamadas
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: {
    command: `python3 dev/devserver.py ${PORTA}`,
    url: `http://localhost:${PORTA}`,
    reuseExistingServer: true,
    stdout: "ignore",
  },
  projects: [
    { name: "unidade", testMatch: /(unidade|banco|banco-avisos)\.spec\.js/ },
    // o telão é só para TV (decisão de 07/10): não roda no celular
    { name: "celular", testMatch: /uso-(navegacao|ranking|progresso|professor|demo|app)\.spec\.js/, use: celular },
    { name: "computador", testMatch: /uso-(navegacao|ranking)\.spec\.js/, use: { viewport: { width: 1280, height: 800 } } },
    { name: "tv", testMatch: /uso-tv\.spec\.js/, use: { viewport: { width: 1920, height: 1080 } } },
  ],
});
