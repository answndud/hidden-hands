// 검사에 쓸 브라우저. 맥에서는 설치된 Chrome과 그래픽 장치로, 다른 곳(클라우드)에서는 Playwright의 Chromium과 CPU로 그린다
import { chromium } from 'playwright';

export const SOFT = process.platform !== 'darwin' || !!process.env.SOFT; // 그래픽 장치 없이 그린다. 이때의 빠르기는 믿을 것이 못 된다
export const launch = () =>
  chromium.launch(
    SOFT
      ? {
          channel: process.platform === 'darwin' ? 'chrome' : 'chromium',
          args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
        }
      : { channel: 'chrome', args: ['--enable-gpu', '--use-angle=metal'] },
  );
